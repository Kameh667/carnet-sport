import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, type Workout } from '../db'
import { WorkoutEditor } from './WorkoutEditor'
import { PastWorkoutButton } from './WorkoutScreen'
import {
  doneSets,
  exerciseMap,
  fmtDate,
  fmtMinutes,
  fmtNum,
  summarizeSets,
  workoutSetCount,
  workoutVolume,
} from '../utils'
import { bestScores, setScore } from '../workout'

export type HistoryView = { kind: 'list' } | { kind: 'detail'; id: number } | { kind: 'edit'; id: number }

export function HistoryScreen({
  view,
  setView,
}: {
  view: HistoryView
  setView: (v: HistoryView) => void
}) {
  const workouts = useLiveQuery(() => db.workouts.orderBy('start').reverse().toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const exById = useMemo(() => exerciseMap(exercises), [exercises])

  if (!workouts || !exercises) return null

  if (view.kind === 'edit') {
    const w = workouts.find((x) => x.id === view.id)
    if (!w) return null
    return (
      <WorkoutEditor
        key={w.id}
        initial={w}
        mode="edit"
        onDone={(id) => setView(id ? { kind: 'detail', id } : { kind: 'list' })}
      />
    )
  }

  if (view.kind === 'detail') {
    const w = workouts.find((x) => x.id === view.id)
    if (!w) return <button className="btn ghost" onClick={() => setView({ kind: 'list' })}>‹ Historique</button>
    return <Detail w={w} all={workouts} exById={exById} setView={setView} />
  }

  const finished = workouts.filter((w) => w.end)
  const byMonth = new Map<string, Workout[]>()
  for (const w of finished) {
    const k = fmtDate(w.start, { month: 'long', year: 'numeric' })
    byMonth.set(k, [...(byMonth.get(k) ?? []), w])
  }

  return (
    <>
      <h1 className="page-title">Historique</h1>
      {finished.length === 0 && (
        <div className="empty">
          Aucune séance terminée pour l'instant.
          <br />
          Lance ta première depuis l'onglet Séance.
        </div>
      )}
      {[...byMonth].map(([month, list]) => (
        <div key={month}>
          <div className="section-title">
            {month} · {list.length} séance{list.length > 1 ? 's' : ''}
          </div>
          {list.map((w) => (
            <button
              key={w.id}
              className="card list-item"
              style={{ display: 'flex', padding: 14, borderBottom: '1px solid var(--border)' }}
              onClick={() => setView({ kind: 'detail', id: w.id! })}
            >
              <span className="grow">
                <div className="small muted">{fmtDate(w.start)}</div>
                <div style={{ fontWeight: 600 }}>{w.name}</div>
                <div className="small muted" style={{ marginTop: 2 }}>
                  {fmtMinutes((w.end ?? w.start) - w.start)} · {workoutSetCount(w, exById)} séries
                  {workoutVolume(w, exById) > 0 && ` · ${fmtNum(workoutVolume(w, exById), 0)} kg soulevés`}
                </div>
              </span>
              <span className="muted">›</span>
            </button>
          ))}
        </div>
      ))}
      <div style={{ marginTop: 20 }}>
        <PastWorkoutButton onCreated={(id) => setView({ kind: 'edit', id })} />
      </div>
    </>
  )
}

function Detail({
  w,
  all,
  exById,
  setView,
}: {
  w: Workout
  all: Workout[]
  exById: ReturnType<typeof exerciseMap>
  setView: (v: HistoryView) => void
}) {
  // Records battus pendant cette séance (par rapport aux séances précédentes)
  const before = all.filter((x) => x.start < w.start)
  const prevBest = bestScores(before, exById)

  const remove = async () => {
    if (!confirm('Supprimer définitivement cette séance ?')) return
    await db.workouts.delete(w.id!)
    setView({ kind: 'list' })
  }

  return (
    <>
      <button className="btn ghost" style={{ paddingLeft: 0 }} onClick={() => setView({ kind: 'list' })}>
        ‹ Historique
      </button>
      <h1 className="page-title" style={{ marginTop: 0 }}>{w.name}</h1>
      <div className="muted" style={{ margin: '-8px 2px 12px' }}>
        {fmtDate(w.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} ·{' '}
        {fmtMinutes((w.end ?? w.start) - w.start)}
      </div>
      <div className="tiles">
        <div className="tile">
          <div className="v">{workoutSetCount(w, exById)}</div>
          <div className="l">séries</div>
        </div>
        <div className="tile">
          <div className="v">{fmtNum(workoutVolume(w, exById), 0)}</div>
          <div className="l">kg soulevés</div>
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        {w.entries.map((e, i) => {
          const ex = exById.get(e.exerciseId)
          if (!ex) return null
          const sets = doneSets(ex.kind, e.sets)
          const top = Math.max(0, ...sets.map((s) => setScore(ex.kind, s)))
          const pb = prevBest.get(e.exerciseId)
          const isRecord = pb !== undefined && top > pb
          return (
            <div className="card" key={i}>
              <div className="row between">
                <div className="entry-name">{ex.name}</div>
                {isRecord && <span className="badge">Record</span>}
              </div>
              <div className="prev">{summarizeSets(ex.kind, sets)}</div>
            </div>
          )
        })}
      </div>
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn grow" onClick={() => setView({ kind: 'edit', id: w.id! })}>
          Modifier
        </button>
        <button className="btn danger grow" onClick={remove}>
          Supprimer
        </button>
      </div>
    </>
  )
}
