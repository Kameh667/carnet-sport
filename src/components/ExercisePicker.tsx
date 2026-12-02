import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, MUSCLES, type Exercise } from '../db'
import { Sheet } from './ui'
import { ExerciseForm } from '../screens/Exercises'

/** Feuille de choix d'un ou plusieurs exercices. */
export function ExercisePicker({
  onPick,
  onClose,
  multiple = false,
  exclude = [],
}: {
  onPick: (ids: number[]) => void
  onClose: () => void
  multiple?: boolean
  exclude?: number[]
}) {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), [])
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<string | null>(null)
  const [selected, setSelected] = useState<number[]>([])
  const [creating, setCreating] = useState(false)

  const list = useMemo(() => {
    const needle = q
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
    return (exercises ?? []).filter(
      (e) =>
        !e.archived &&
        !exclude.includes(e.id!) &&
        (!muscle || e.muscle === muscle) &&
        e.name
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '')
          .toLowerCase()
          .includes(needle),
    )
  }, [exercises, q, muscle, exclude])

  const toggle = (e: Exercise) => {
    if (!multiple) {
      onPick([e.id!])
      return
    }
    setSelected((s) => (s.includes(e.id!) ? s.filter((x) => x !== e.id) : [...s, e.id!]))
  }

  if (creating) {
    return (
      <ExerciseForm
        initial={{ name: q, muscle: muscle ?? 'Pectoraux', kind: 'weight' }}
        onClose={() => setCreating(false)}
        onSaved={(id) => {
          setCreating(false)
          if (multiple) setSelected((s) => [...s, id])
          else onPick([id])
        }}
      />
    )
  }

  return (
    <Sheet
      title={multiple ? 'Choisir des exercices' : 'Ajouter un exercice'}
      onClose={onClose}
      right={
        multiple && (
          <button
            className="btn primary sm"
            disabled={selected.length === 0}
            onClick={() => onPick(selected)}
          >
            Ajouter {selected.length > 0 ? `(${selected.length})` : ''}
          </button>
        )
      }
    >
      <input
        className="input"
        placeholder="Rechercher…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="chips">
        <button className={`chip ${muscle === null ? 'on' : ''}`} onClick={() => setMuscle(null)}>
          Tous
        </button>
        {MUSCLES.map((m) => (
          <button
            key={m}
            className={`chip ${muscle === m ? 'on' : ''}`}
            onClick={() => setMuscle(muscle === m ? null : m)}
          >
            {m}
          </button>
        ))}
      </div>
      <div>
        {list.map((e) => {
          const on = selected.includes(e.id!)
          return (
            <button
              key={e.id}
              className={`list-item ${on ? 'selected' : ''}`}
              onClick={() => toggle(e)}
            >
              <span className="grow">
                <div>{e.name}</div>
                <div className="small muted">{e.muscle}</div>
              </span>
              {multiple && <span>{on ? '✓' : ''}</span>}
            </button>
          )
        })}
        {list.length === 0 && <div className="empty small">Aucun exercice trouvé.</div>}
      </div>
      <button className="btn block" style={{ marginTop: 12 }} onClick={() => setCreating(true)}>
        + Créer un exercice{q ? ` « ${q} »` : ''}
      </button>
    </Sheet>
  )
}
