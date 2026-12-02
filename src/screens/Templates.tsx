import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, type Template } from '../db'
import { ExercisePicker } from '../components/ExercisePicker'
import { NumField } from '../components/fields'
import { exerciseMap } from '../utils'

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

export function TemplatesScreen({ onBack }: { onBack: () => void }) {
  const templates = useLiveQuery(() => db.templates.toArray(), [])
  const [editing, setEditing] = useState<Template | null>(null)

  if (editing) return <TemplateEditor initial={editing} onClose={() => setEditing(null)} />

  const sorted = [...(templates ?? [])].sort((a, b) => (a.day ?? 9) - (b.day ?? 9))
  return (
    <>
      <button className="btn ghost" style={{ paddingLeft: 0 }} onClick={onBack}>
        ‹ Plus
      </button>
      <h1 className="page-title" style={{ marginTop: 0 }}>
        Séances types
        <button className="btn primary sm" onClick={() => setEditing({ name: 'Nouvelle séance', items: [] })}>
          + Nouvelle
        </button>
      </h1>
      <div className="card" style={{ padding: '0 14px' }}>
        {sorted.map((t) => (
          <button key={t.id} className="list-item" onClick={() => setEditing(t)}>
            <span className="grow">
              <div className="small muted">{t.day !== undefined ? DAYS[t.day] : 'Sans jour'}</div>
              <div>{t.name}</div>
            </span>
            <span className="muted">›</span>
          </button>
        ))}
      </div>
    </>
  )
}

function TemplateEditor({ initial, onClose }: { initial: Template; onClose: () => void }) {
  const [t, setT] = useState<Template>(initial)
  const [picking, setPicking] = useState(false)
  const exercises = useLiveQuery(() => db.exercises.toArray(), [])
  const exById = exerciseMap(exercises)

  const save = async () => {
    await db.templates.put(t)
    onClose()
  }
  const remove = async () => {
    if (!confirm('Supprimer cette séance type ? Ton historique est conservé.')) return
    await db.templates.delete(t.id!)
    onClose()
  }
  const move = (i: number, d: -1 | 1) => {
    const items = [...t.items]
    const k = i + d
    if (k < 0 || k >= items.length) return
    ;[items[i], items[k]] = [items[k], items[i]]
    setT({ ...t, items })
  }
  const patch = (i: number, p: Partial<Template['items'][number]>) =>
    setT({ ...t, items: t.items.map((x, k) => (k === i ? { ...x, ...p } : x)) })

  return (
    <>
      <div className="row between" style={{ marginTop: 8 }}>
        <button className="btn ghost" style={{ paddingLeft: 0 }} onClick={onClose}>
          ‹ Annuler
        </button>
        <button className="btn primary" onClick={save} disabled={!t.name.trim()}>
          Enregistrer
        </button>
      </div>
      <div className="stack" style={{ marginTop: 8 }}>
        <div>
          <label className="label">Nom</label>
          <input className="input" value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} />
        </div>
        <div>
          <label className="label">Jour conseillé</label>
          <select
            className="input"
            value={t.day ?? ''}
            onChange={(e) => setT({ ...t, day: e.target.value === '' ? undefined : Number(e.target.value) })}
          >
            <option value="">Aucun</option>
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Consigne générale</label>
          <input className="input" value={t.note ?? ''} onChange={(e) => setT({ ...t, note: e.target.value || undefined })} />
        </div>
      </div>

      <div className="section-title">Exercices</div>
      {t.items.map((item, i) => (
        <div className="card" key={`${item.exerciseId}-${i}`}>
          <div className="row between">
            <div className="entry-name grow">{exById.get(item.exerciseId)?.name ?? '?'}</div>
            <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Monter">
              ↑
            </button>
            <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === t.items.length - 1} aria-label="Descendre">
              ↓
            </button>
            <button
              className="icon-btn"
              onClick={() => setT({ ...t, items: t.items.filter((_, k) => k !== i) })}
              aria-label="Retirer"
            >
              ×
            </button>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <div style={{ width: 80 }}>
              <label className="label">Séries</label>
              <NumField value={item.sets} decimals={false} onChange={(v) => patch(i, { sets: Math.max(1, v ?? 1) })} />
            </div>
            <div className="grow">
              <label className="label">Objectif (12-15, max, 45 s…)</label>
              <input className="input" value={item.target ?? ''} onChange={(e) => patch(i, { target: e.target.value || undefined })} />
            </div>
          </div>
          <div style={{ marginTop: 8 }}>
            <input
              className="input"
              placeholder="Note (tempo, variante…)"
              value={item.note ?? ''}
              onChange={(e) => patch(i, { note: e.target.value || undefined })}
            />
          </div>
        </div>
      ))}
      <button className="btn block" style={{ marginTop: 12 }} onClick={() => setPicking(true)}>
        + Ajouter des exercices
      </button>
      {t.id !== undefined && (
        <button className="btn danger block" style={{ marginTop: 10 }} onClick={remove}>
          Supprimer cette séance type
        </button>
      )}
      {picking && (
        <ExercisePicker
          multiple
          onClose={() => setPicking(false)}
          onPick={(ids) => {
            setPicking(false)
            setT({ ...t, items: [...t.items, ...ids.map((exerciseId) => ({ exerciseId, sets: 3 }))] })
          }}
        />
      )}
    </>
  )
}
