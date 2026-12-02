import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, KIND_LABELS, MUSCLES, type Exercise, type ExerciseKind } from '../db'
import { Sheet } from '../components/ui'

export function ExerciseForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: Exercise
  onClose: () => void
  onSaved?: (id: number) => void
}) {
  const [name, setName] = useState(initial.name)
  const [muscle, setMuscle] = useState(initial.muscle)
  const [kind, setKind] = useState<ExerciseKind>(initial.kind)
  const isNew = initial.id === undefined

  const used = useLiveQuery(async () => {
    if (isNew) return false
    const n = await db.workouts
      .filter((w) => w.entries.some((e) => e.exerciseId === initial.id))
      .count()
    return n > 0
  }, [initial.id])

  const save = async () => {
    const clean = name.trim()
    if (!clean) return
    let id = initial.id
    if (isNew) id = await db.exercises.add({ name: clean, muscle, kind })
    else await db.exercises.update(id!, { name: clean, muscle, kind })
    onSaved?.(id!)
    onClose()
  }

  const remove = async () => {
    if (used) {
      if (!confirm("Cet exercice apparaît dans ton historique. L'archiver (il restera dans les stats mais ne sera plus proposé) ?")) return
      await db.exercises.update(initial.id!, { archived: true })
    } else {
      if (!confirm('Supprimer cet exercice ?')) return
      await db.exercises.delete(initial.id!)
      await db.templates.toCollection().modify((t) => {
        t.items = t.items.filter((x) => x.exerciseId !== initial.id)
      })
    }
    onClose()
  }

  return (
    <Sheet title={isNew ? 'Nouvel exercice' : "Modifier l'exercice"} onClose={onClose}>
      <div className="stack" style={{ paddingTop: 8 }}>
        <div>
          <label className="label">Nom</label>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus={isNew}
          />
        </div>
        <div>
          <label className="label">Groupe musculaire</label>
          <select className="input" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
            {MUSCLES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Type de mesure</label>
          <select
            className="input"
            value={kind}
            onChange={(e) => setKind(e.target.value as ExerciseKind)}
            disabled={!!used}
          >
            {(Object.keys(KIND_LABELS) as ExerciseKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
          {used && (
            <div className="small muted" style={{ marginTop: 4 }}>
              Non modifiable : l'exercice a déjà des séances enregistrées.
            </div>
          )}
        </div>
        <button className="btn primary block" onClick={save} disabled={!name.trim()}>
          Enregistrer
        </button>
        {!isNew && initial.archived && (
          <button
            className="btn block"
            onClick={async () => {
              await db.exercises.update(initial.id!, { archived: false })
              onClose()
            }}
          >
            Désarchiver
          </button>
        )}
        {!isNew && !initial.archived && (
          <button className="btn danger block" onClick={remove}>
            {used ? 'Archiver' : 'Supprimer'}
          </button>
        )}
      </div>
    </Sheet>
  )
}

export function ExercisesScreen() {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), [])
  const [editing, setEditing] = useState<Exercise | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const groups = new Map<string, Exercise[]>()
  for (const e of exercises ?? []) {
    if (!!e.archived !== showArchived) continue
    const g = groups.get(e.muscle) ?? []
    g.push(e)
    groups.set(e.muscle, g)
  }
  const order = [...MUSCLES, ...[...groups.keys()].filter((k) => !MUSCLES.includes(k as never))]

  return (
    <>
      <h1 className="page-title">
        Exercices
        <button
          className="btn primary sm"
          onClick={() => setEditing({ name: '', muscle: 'Pectoraux', kind: 'weight' })}
        >
          + Nouveau
        </button>
      </h1>
      {order
        .filter((m) => groups.has(m))
        .map((m) => (
          <div key={m}>
            <div className="section-title">{m}</div>
            <div className="card" style={{ padding: '0 14px' }}>
              {groups.get(m)!.map((e) => (
                <button key={e.id} className="list-item" onClick={() => setEditing(e)}>
                  <span className="grow">{e.name}</span>
                  <span className="small muted">{KIND_LABELS[e.kind]}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      {groups.size === 0 && (
        <div className="empty">{showArchived ? 'Aucun exercice archivé.' : 'Aucun exercice.'}</div>
      )}
      <button
        className="btn ghost block"
        style={{ marginTop: 16 }}
        onClick={() => setShowArchived(!showArchived)}
      >
        {showArchived ? 'Voir les exercices actifs' : 'Voir les exercices archivés'}
      </button>
      {editing && <ExerciseForm initial={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
