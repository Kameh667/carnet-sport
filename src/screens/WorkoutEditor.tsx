import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { db, type Entry, type Exercise, type Workout, type WorkoutSet } from '../db'
import { ExercisePicker } from '../components/ExercisePicker'
import { DemoSheet, DemoThumb } from '../components/Demo'
import { DurationField, NumField } from '../components/fields'
import { useNow } from '../components/ui'
import { rest } from '../rest'
import {
  exerciseMap,
  fmtDate,
  fmtDuration,
  isSetFilled,
  lastSetsFor,
  PROGRESSION_STEPS,
  reachedTop,
  summarizeSets,
} from '../utils'
import { bestScores, buildEntry, setScore } from '../workout'

/**
 * Édite une séance.
 * - mode "live" : séance en cours (chrono, minuteur de repos, bouton Terminer)
 * - mode "edit" : séance passée (date et durée modifiables, séries validées d'office)
 */
export function WorkoutEditor({
  initial,
  mode,
  onDone,
}: {
  initial: Workout
  mode: 'live' | 'edit'
  onDone: (id: number | undefined) => void
}) {
  const [w, setW] = useState<Workout>(initial)
  const [picking, setPicking] = useState(false)
  const [menuFor, setMenuFor] = useState<number | null>(null)
  const [demoFor, setDemoFor] = useState<Exercise | null>(null)
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const history = useLiveQuery(() => db.workouts.toArray(), [])
  const exById = useMemo(() => exerciseMap(exercises), [exercises])
  const best = useMemo(
    () => bestScores(history ?? [], exById, w.id),
    [history, exById, w.id],
  )
  const plannedSets = useLiveQuery(async () => {
    if (!w.templateId) return new Map<number, number>()
    const t = await db.templates.get(w.templateId)
    return new Map((t?.items ?? []).map((i) => [i.exerciseId, i.sets]))
  }, [w.templateId])

  // Sauvegarde automatique à chaque modification
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (w.id !== undefined) void db.workouts.put(w)
  }, [w])

  const updateEntry = (i: number, fn: (e: Entry) => Entry) =>
    setW((prev) => ({ ...prev, entries: prev.entries.map((e, k) => (k === i ? fn(e) : e)) }))

  const updateSet = (i: number, j: number, patch: Partial<WorkoutSet>) =>
    updateEntry(i, (e) => {
      const old = e.sets[j]
      return {
        ...e,
        sets: e.sets.map((s, k) => {
          if (k === j) return { ...s, ...patch }
          // Nouvelle charge : recopiée sur les séries suivantes non validées qui avaient la même
          if (k > j && !s.done && 'weight' in patch && s.weight === old.weight) {
            return { ...s, weight: patch.weight }
          }
          return s
        }),
      }
    })

  const toggleDone = (i: number, j: number, ex: Exercise) => {
    const s = w.entries[i].sets[j]
    if (!s.done && !isSetFilled(ex.kind, s)) return
    updateSet(i, j, { done: !s.done })
    if (!s.done && mode === 'live') rest.start(w.entries[i].rest)
  }

  const addSet = (i: number) =>
    updateEntry(i, (e) => {
      const last = e.sets[e.sets.length - 1]
      const copy: WorkoutSet = last
        ? { weight: last.weight, reps: last.reps, duration: last.duration, distance: last.distance, done: mode === 'edit' }
        : { done: mode === 'edit' }
      return { ...e, sets: [...e.sets, copy] }
    })

  const removeSet = (i: number, j: number) =>
    updateEntry(i, (e) => ({ ...e, sets: e.sets.filter((_, k) => k !== j) }))

  const moveEntry = (i: number, d: -1 | 1) =>
    setW((prev) => {
      const entries = [...prev.entries]
      const k = i + d
      if (k < 0 || k >= entries.length) return prev
      ;[entries[i], entries[k]] = [entries[k], entries[i]]
      return { ...prev, entries }
    })

  const removeEntry = (i: number) => {
    if (!confirm('Retirer cet exercice de la séance ?')) return
    setW((prev) => ({ ...prev, entries: prev.entries.filter((_, k) => k !== i) }))
  }

  const addExercises = (ids: number[]) => {
    setPicking(false)
    const entries = ids.map((id) => buildEntry(id, history ?? [], undefined, mode === 'edit'))
    setW((prev) => ({ ...prev, entries: [...prev.entries, ...entries] }))
  }

  const finish = async () => {
    const pending = w.entries.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0)
    const doneCount = w.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)
    if (doneCount === 0) {
      if (confirm('Aucune série validée. Supprimer cette séance ?')) {
        await db.workouts.delete(w.id!)
        rest.stop()
        onDone(undefined)
      }
      return
    }
    if (pending > 0 && !confirm(`${pending} série(s) non validée(s) seront retirées. Terminer la séance ?`)) return
    const entries = w.entries
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
      .filter((e) => e.sets.length > 0)
    const final: Workout = { ...w, entries, end: w.end ?? Date.now() }
    await db.workouts.put(final)
    rest.stop()
    onDone(final.id)
  }

  const abandon = async () => {
    if (!confirm('Abandonner et supprimer cette séance ?')) return
    await db.workouts.delete(w.id!)
    rest.stop()
    onDone(undefined)
  }

  const now = useNow()

  return (
    <>
      <div className="row between" style={{ marginTop: 8 }}>
        <div className="grow">
          <input
            className="input"
            style={{ fontSize: 20, fontWeight: 700, background: 'transparent', border: 'none', padding: '4px 0' }}
            value={w.name}
            onChange={(e) => setW({ ...w, name: e.target.value })}
            aria-label="Nom de la séance"
          />
          {mode === 'live' ? (
            <div className="timer-big">{fmtDuration((now - w.start) / 1000)}</div>
          ) : (
            <div className="small muted">{fmtDate(w.start, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          )}
        </div>
        <button className="btn good" onClick={finish}>
          {mode === 'live' ? 'Terminer' : 'OK'}
        </button>
      </div>

      {mode === 'edit' && <PastWorkoutTimes w={w} onChange={setW} />}

      {w.note && <div className="small muted" style={{ margin: '8px 2px 0' }}>{w.note}</div>}

      <div style={{ marginTop: 14 }}>
        {w.entries.map((e, i) => {
          const ex = exById.get(e.exerciseId)
          if (!ex) return null
          const last = lastSetsFor(history ?? [], e.exerciseId, w.id)
          const planned = plannedSets?.get(e.exerciseId) ?? e.sets.length
          const topLastTime = last && reachedTop(ex.kind, e.target, planned, last.sets)
          const prevBest = best.get(e.exerciseId)
          return (
            <div className="card" key={`${e.exerciseId}-${i}`}>
              <div className="entry-head">
                <div className="grow">
                  <button className="name-btn" onClick={() => setDemoFor(ex)} aria-label={`Voir la démo : ${ex.name}`}>
                    {ex.demo && <DemoThumb demo={ex.demo} />}
                    <span>
                      <span className="entry-name">{ex.name}</span>{' '}
                      <span className="play">▶ démo</span>
                    </span>
                  </button>
                  {(e.target || e.note) && (
                    <div className="prev" style={{ color: 'var(--accent)' }}>
                      {e.target && `Objectif ${planned} × ${e.target}`}
                      {e.target && e.note && ' · '}
                      {e.note}
                    </div>
                  )}
                  {last && (
                    <div className="prev">
                      Dernière fois ({fmtDate(last.date, { day: 'numeric', month: 'short' })}) :{' '}
                      {summarizeSets(ex.kind, last.sets)}
                    </div>
                  )}
                  {topLastTime && (
                    <div className="prev" style={{ color: 'var(--good)' }}>
                      ✓ Haut de fourchette atteint la dernière fois : monte d'un cran ({PROGRESSION_STEPS}).
                    </div>
                  )}
                </div>
                <button
                  className="icon-btn"
                  aria-label="Options de l'exercice"
                  onClick={() => setMenuFor(menuFor === i ? null : i)}
                >
                  ⋯
                </button>
              </div>
              {menuFor === i && (
                <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                  <button className="btn sm" onClick={() => moveEntry(i, -1)} disabled={i === 0}>
                    Monter
                  </button>
                  <button
                    className="btn sm"
                    onClick={() => moveEntry(i, 1)}
                    disabled={i === w.entries.length - 1}
                  >
                    Descendre
                  </button>
                  <button className="btn sm danger" onClick={() => removeEntry(i)}>
                    Retirer
                  </button>
                </div>
              )}
              <SetTable
                ex={ex}
                sets={e.sets}
                prevBest={prevBest}
                onChange={(j, patch) => updateSet(i, j, patch)}
                onToggle={(j) => toggleDone(i, j, ex)}
                onRemove={(j) => removeSet(i, j)}
              />
              <button className="btn ghost" style={{ marginTop: 6 }} onClick={() => addSet(i)}>
                + Ajouter une série
              </button>
            </div>
          )
        })}
      </div>

      <button className="btn primary block" style={{ marginTop: 14 }} onClick={() => setPicking(true)}>
        + Ajouter un exercice
      </button>
      {mode === 'live' && (
        <button className="btn danger block" style={{ marginTop: 10 }} onClick={abandon}>
          Abandonner la séance
        </button>
      )}

      {demoFor && <DemoSheet ex={demoFor} onClose={() => setDemoFor(null)} />}
      {picking && (
        <ExercisePicker
          multiple
          exclude={w.entries.map((e) => e.exerciseId)}
          onPick={addExercises}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  )
}

function SetTable({
  ex,
  sets,
  prevBest,
  onChange,
  onToggle,
  onRemove,
}: {
  ex: Exercise
  sets: WorkoutSet[]
  prevBest: number | undefined
  onChange: (j: number, patch: Partial<WorkoutSet>) => void
  onToggle: (j: number) => void
  onRemove: (j: number) => void
}) {
  const twoCols = ex.kind !== 'time'
  const heads: Record<string, [string, string?]> = {
    weight: ['kg', 'reps'],
    reps: ['reps', 'lest kg'],
    time: ['durée'],
    cardio: ['km', 'durée'],
  }
  const [h1, h2] = heads[ex.kind]
  // Record : meilleure série de la séance qui dépasse l'historique
  const scores = sets.map((s) => (s.done ? setScore(ex.kind, s) : 0))
  const top = Math.max(0, ...scores)
  const recordIdx = prevBest !== undefined && top > prevBest ? scores.indexOf(top) : -1

  return (
    <div className="sets">
      <div className={`set-row head ${twoCols ? '' : 'cols-1'}`}>
        <span className="num">#</span>
        <span style={{ textAlign: 'center' }}>{h1}</span>
        {twoCols && <span style={{ textAlign: 'center' }}>{h2}</span>}
        <span />
        <span />
      </div>
      {sets.map((s, j) => (
        <div key={j} className={`set-row ${twoCols ? '' : 'cols-1'} ${s.done ? 'done' : ''}`}>
          <span className="num">
            {j === recordIdx ? <span className="badge" title="Record">PR</span> : j + 1}
          </span>
          {ex.kind === 'weight' && (
            <>
              <NumField value={s.weight} onChange={(v) => onChange(j, { weight: v })} placeholder="0" ariaLabel="Charge en kg" />
              <NumField value={s.reps} onChange={(v) => onChange(j, { reps: v })} decimals={false} placeholder="0" ariaLabel="Répétitions" />
            </>
          )}
          {ex.kind === 'reps' && (
            <>
              <NumField value={s.reps} onChange={(v) => onChange(j, { reps: v })} decimals={false} placeholder="0" ariaLabel="Répétitions" />
              <NumField value={s.weight} onChange={(v) => onChange(j, { weight: v })} placeholder="—" ariaLabel="Lest en kg" />
            </>
          )}
          {ex.kind === 'time' && (
            <DurationField value={s.duration} onChange={(v) => onChange(j, { duration: v })} ariaLabel="Durée" />
          )}
          {ex.kind === 'cardio' && (
            <>
              <NumField value={s.distance} onChange={(v) => onChange(j, { distance: v })} placeholder="0" ariaLabel="Distance en km" />
              <DurationField value={s.duration} onChange={(v) => onChange(j, { duration: v })} ariaLabel="Durée" />
            </>
          )}
          <button
            className={`check ${s.done ? 'on' : ''}`}
            onClick={() => onToggle(j)}
            aria-label={s.done ? 'Série validée' : 'Valider la série'}
          >
            ✓
          </button>
          <button className="icon-btn" onClick={() => onRemove(j)} aria-label="Supprimer la série">
            ×
          </button>
        </div>
      ))}
    </div>
  )
}

function toLocalInput(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function PastWorkoutTimes({ w, onChange }: { w: Workout; onChange: (w: Workout) => void }) {
  const minutes = Math.round(((w.end ?? w.start) - w.start) / 60000)
  return (
    <div className="row" style={{ marginTop: 10 }}>
      <div className="grow">
        <label className="label">Début</label>
        <input
          className="input"
          type="datetime-local"
          value={toLocalInput(w.start)}
          onChange={(e) => {
            const start = new Date(e.target.value).getTime()
            if (Number.isFinite(start)) onChange({ ...w, start, end: start + minutes * 60000 })
          }}
        />
      </div>
      <div style={{ width: 110 }}>
        <label className="label">Durée (min)</label>
        <NumField
          value={minutes}
          decimals={false}
          onChange={(v) => onChange({ ...w, end: w.start + (v ?? 0) * 60000 })}
        />
      </div>
    </div>
  )
}
