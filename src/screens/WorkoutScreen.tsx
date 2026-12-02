import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, type Template } from '../db'
import { WorkoutEditor } from './WorkoutEditor'
import { GeneratorScreen } from './Generator'
import { exerciseMap, fmtDate, weekStart } from '../utils'
import { startWorkout } from '../workout'

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

export function WorkoutScreen({ onFinished }: { onFinished: (id: number | undefined) => void }) {
  const active = useLiveQuery(
    async () => (await db.workouts.filter((w) => !w.end).first()) ?? null,
    [],
  )
  if (active === undefined) return null
  if (active) {
    return <WorkoutEditor key={active.id} initial={active} mode="live" onDone={onFinished} />
  }
  return <StartPage />
}

function StartPage() {
  const templates = useLiveQuery(() => db.templates.toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const thisWeek = useLiveQuery(
    () => db.workouts.where('start').aboveOrEqual(weekStart(Date.now())).toArray(),
    [],
  )
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)
  const exById = exerciseMap(exercises)
  const today = new Date().getDay()

  const sorted = [...(templates ?? [])].sort(
    (a, b) => ((a.day ?? 9) - today + 7) % 7 - (((b.day ?? 9) - today + 7) % 7),
  )
  const suggested = sorted.find((t) => t.day === today)
  const doneTemplateIds = new Set((thisWeek ?? []).filter((w) => w.end).map((w) => w.templateId))

  const start = async (t?: Template) => {
    if (busy) return
    setBusy(true)
    try {
      await startWorkout(t)
    } finally {
      setBusy(false)
    }
  }

  const describe = (t: Template) =>
    t.items
      .map((i) => exById.get(i.exerciseId)?.name)
      .filter(Boolean)
      .join(' · ')

  if (generating) return <GeneratorScreen onBack={() => setGenerating(false)} />

  return (
    <>
      <h1 className="page-title">Séance</h1>
      <div className="muted" style={{ margin: '-8px 2px 12px' }}>
        {fmtDate(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}
      </div>

      {suggested ? (
        <div className="card" style={{ borderColor: 'var(--accent)' }}>
          <div className="small" style={{ color: 'var(--accent)', fontWeight: 600 }}>
            AU PROGRAMME AUJOURD'HUI
          </div>
          <h2 style={{ margin: '4px 0 6px' }}>{suggested.name}</h2>
          <div className="small muted">{describe(suggested)}</div>
          {doneTemplateIds.has(suggested.id) && (
            <div className="small" style={{ color: 'var(--good)', marginTop: 6 }}>
              ✓ Déjà faite cette semaine
            </div>
          )}
          <button
            className="btn primary block"
            style={{ marginTop: 12 }}
            disabled={busy}
            onClick={() => start(suggested)}
          >
            Démarrer
          </button>
        </div>
      ) : (
        <div className="card">
          <h2 style={{ marginBottom: 4 }}>Jour de repos</h2>
          <div className="small muted">
            La récup fait partie du programme. Une marche ou des étirements font du bien aux genoux, mais rien
            d'obligatoire.
          </div>
        </div>
      )}

      <button className="card list-item" style={{ display: 'flex', padding: 14, marginTop: 10, borderBottom: '1px solid var(--border)' }} onClick={() => setGenerating(true)}>
        <span className="grow">
          <div style={{ fontWeight: 600 }}>Générer une séance différente</div>
          <div className="small muted" style={{ marginTop: 2 }}>Selon tes muscles du jour, ton matériel et le temps dispo</div>
        </span>
        <span className="muted">›</span>
      </button>

      <div className="section-title">Toutes les séances</div>
      {sorted
        .filter((t) => t !== suggested)
        .map((t) => (
          <button
            key={t.id}
            className="card list-item"
            style={{ display: 'flex', padding: 14, borderBottom: '1px solid var(--border)' }}
            disabled={busy}
            onClick={() => start(t)}
          >
            <span className="grow">
              <div className="row" style={{ gap: 6 }}>
                {t.day !== undefined && <span className="small muted">{DAYS[t.day]}</span>}
                {doneTemplateIds.has(t.id) && (
                  <span className="small" style={{ color: 'var(--good)' }}>✓ faite</span>
                )}
              </div>
              <div style={{ fontWeight: 600 }}>{t.name}</div>
              <div className="small muted" style={{ marginTop: 2 }}>
                {t.items.length} exercices
              </div>
            </span>
            <span className="muted">›</span>
          </button>
        ))}

      <div className="section-title">Autre</div>
      <button className="btn block" disabled={busy} onClick={() => start()}>
        Séance libre (escalade, rando…)
      </button>
    </>
  )
}

/** Saisie d'une séance passée oubliée. */
export function PastWorkoutButton({ onCreated }: { onCreated: (id: number) => void }) {
  return (
    <button
      className="btn block"
      onClick={async () => {
        const start = Date.now() - 3600_000
        const id = await db.workouts.add({
          name: 'Séance',
          start,
          end: start + 3600_000,
          entries: [],
        })
        onCreated(id as number)
      }}
    >
      + Saisir une séance passée
    </button>
  )
}
