import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, type Exercise, type Template } from '../db'
import { EQUIPMENT, type Equipment } from '../catalog'
import { DemoSheet, DemoThumb } from '../components/Demo'
import {
  eligible,
  exerciseCount,
  GEN_MUSCLES,
  generate,
  loadPrefs,
  PRESETS,
  savePrefs,
  swapItem,
  type GenPrefs,
} from '../generator'
import { exerciseMap } from '../utils'
import { startWorkout } from '../workout'

const DURATIONS = [30, 45, 60, 75, 90]

export function GeneratorScreen({ onBack }: { onBack: () => void }) {
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const history = useLiveQuery(() => db.workouts.toArray(), [])
  const [prefs, setPrefsState] = useState<GenPrefs>(loadPrefs)
  const [result, setResult] = useState<Template | null>(null)
  const [demoFor, setDemoFor] = useState<Exercise | null>(null)
  const [saved, setSaved] = useState(false)
  const exById = useMemo(() => exerciseMap(exercises), [exercises])

  if (!exercises || !history) return null

  const setPrefs = (p: GenPrefs) => {
    setPrefsState(p)
    savePrefs(p)
  }
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const available = eligible(exercises, prefs).length
  const run = () => {
    setSaved(false)
    setResult(generate(exercises, history, prefs))
  }

  if (result) {
    return (
      <>
        <button className="btn ghost" style={{ paddingLeft: 0 }} onClick={() => setResult(null)}>
          ‹ Réglages
        </button>
        <input
          className="input"
          style={{ fontSize: 20, fontWeight: 700, background: 'transparent', border: 'none', padding: '4px 0' }}
          value={result.name}
          onChange={(e) => setResult({ ...result, name: e.target.value })}
          aria-label="Nom de la séance"
        />
        <div className="small muted" style={{ marginBottom: 12 }}>{result.note}</div>
        {result.items.map((it, i) => {
          const ex = exById.get(it.exerciseId)
          if (!ex) return null
          return (
            <div className="card row" key={`${it.exerciseId}-${i}`}>
              <button className="name-btn grow" onClick={() => setDemoFor(ex)}>
                {ex.demo ? <DemoThumb demo={ex.demo} /> : <span className="demo-thumb" />}
                <span>
                  <div style={{ fontWeight: 600 }}>{ex.name}</div>
                  <div className="small muted">
                    {it.rest !== undefined ? `${it.sets} tours × ${it.target}` : `${ex.muscle} · ${it.sets} × ${it.target}`}
                  </div>
                  {it.note && <div className="small" style={{ color: 'var(--accent)' }}>{it.note}</div>}
                </span>
              </button>
              <button
                className="icon-btn"
                aria-label="Changer d'exercice"
                onClick={() => setResult(swapItem(result, i, exercises, history, prefs))}
              >
                ↻
              </button>
              <button
                className="icon-btn"
                aria-label="Retirer"
                onClick={() => setResult({ ...result, items: result.items.filter((_, k) => k !== i) })}
              >
                ×
              </button>
            </div>
          )
        })}
        <div className="small muted" style={{ margin: '8px 2px' }}>
          Touche un exercice pour voir sa démo · ↻ pour en proposer un autre du même groupe.
        </div>
        <button
          className="btn primary block"
          style={{ marginTop: 8 }}
          disabled={result.items.length === 0}
          onClick={async () => {
            await startWorkout(result)
            onBack()
          }}
        >
          Démarrer cette séance
        </button>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn grow" onClick={run}>
            Régénérer
          </button>
          <button
            className="btn grow"
            disabled={saved || result.items.length === 0}
            onClick={async () => {
              await db.templates.add({ ...result, id: undefined })
              setSaved(true)
            }}
          >
            {saved ? '✓ Enregistrée' : 'Garder comme séance type'}
          </button>
        </div>
        {demoFor && <DemoSheet ex={demoFor} onClose={() => setDemoFor(null)} />}
      </>
    )
  }

  return (
    <>
      <button className="btn ghost" style={{ paddingLeft: 0 }} onClick={onBack}>
        ‹ Séance
      </button>
      <h1 className="page-title" style={{ marginTop: 0 }}>Générer une séance</h1>

      <div className="section-title">Muscles à travailler</div>
      <div className="chips" style={{ flexWrap: 'wrap', paddingTop: 0 }}>
        {PRESETS.map((p) => {
          const on = p.muscles.length === prefs.muscles.length && p.muscles.every((m) => prefs.muscles.includes(m))
          return (
            <button key={p.label} className={`chip ${on ? 'on' : ''}`} onClick={() => setPrefs({ ...prefs, muscles: p.muscles })}>
              {p.label}
            </button>
          )
        })}
      </div>
      <div className="chips" style={{ flexWrap: 'wrap' }}>
        {GEN_MUSCLES.map((m) => (
          <button
            key={m}
            className={`chip ${prefs.muscles.includes(m) ? 'on' : ''}`}
            onClick={() => setPrefs({ ...prefs, muscles: toggle(prefs.muscles, m) })}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="section-title">Matériel disponible</div>
      <div className="chips" style={{ flexWrap: 'wrap', paddingTop: 0 }}>
        {(Object.keys(EQUIPMENT) as Equipment[]).map((q) => (
          <button
            key={q}
            className={`chip ${prefs.equipment.includes(q) ? 'on' : ''}`}
            onClick={() => setPrefs({ ...prefs, equipment: toggle(prefs.equipment, q) })}
          >
            {EQUIPMENT[q]}
          </button>
        ))}
      </div>
      <div className="small muted" style={{ margin: '4px 2px' }}>Le poids du corps et le tapis sont toujours inclus.</div>

      <div className="section-title">Durée</div>
      <div className="chips" style={{ flexWrap: 'wrap', paddingTop: 0 }}>
        {DURATIONS.map((d) => (
          <button key={d} className={`chip ${prefs.duration === d ? 'on' : ''}`} onClick={() => setPrefs({ ...prefs, duration: d })}>
            {d} min
          </button>
        ))}
      </div>

      <div className="card stack" style={{ marginTop: 16 }}>
        <label className="row between">
          <span>Ménager les genoux (pas de sauts)</span>
          <input
            type="checkbox"
            checked={prefs.kneeFriendly}
            onChange={(e) => setPrefs({ ...prefs, kneeFriendly: e.target.checked })}
            style={{ width: 22, height: 22 }}
          />
        </label>
        <label className="row between">
          <span>Finir par un circuit HIIT (~12 min)</span>
          <input
            type="checkbox"
            checked={prefs.hiit}
            onChange={(e) => setPrefs({ ...prefs, hiit: e.target.checked })}
            style={{ width: 22, height: 22 }}
          />
        </label>
      </div>

      <button
        className="btn primary block"
        style={{ marginTop: 16 }}
        disabled={available === 0}
        onClick={run}
      >
        Générer ({exerciseCount(prefs)} exercices)
      </button>
      <div className="small muted" style={{ margin: '8px 2px' }}>
        {available === 0
          ? 'Aucun exercice ne correspond : ajoute des muscles ou du matériel.'
          : `${available} exercices possibles. Les exercices que tu n'as pas faits récemment sont privilégiés.`}
      </div>
    </>
  )
}
