import { useEffect, useState } from 'react'
import type { Exercise } from '../db'
import { EQUIPMENT, videoSearchUrl } from '../catalog'
import { Sheet } from './ui'

const src = (demo: string, n: 0 | 1) => `${import.meta.env.BASE_URL}demos/${demo}/${n}.jpg`

/** Mini-démo : alterne position de départ et d'arrivée, comme une courte boucle. */
export function DemoLoop({ demo, height = 200 }: { demo: string; height?: number }) {
  const [frame, setFrame] = useState<0 | 1>(0)
  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f === 0 ? 1 : 0)), 900)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="demo" style={{ height }}>
      {/* Les deux images restent chargées pour un enchaînement sans clignotement */}
      <img src={src(demo, 0)} alt="Position de départ" style={{ opacity: frame === 0 ? 1 : 0 }} />
      <img src={src(demo, 1)} alt="Position d'arrivée" style={{ opacity: frame === 1 ? 1 : 0 }} />
    </div>
  )
}

export function DemoThumb({ demo }: { demo: string }) {
  return <img className="demo-thumb" src={src(demo, 1)} alt="" loading="lazy" />
}

export function DemoSheet({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  return (
    <Sheet title={ex.name} onClose={onClose}>
      <div className="stack" style={{ paddingTop: 8 }}>
        {ex.demo ? (
          <DemoLoop demo={ex.demo} height={230} />
        ) : (
          <div className="empty small">Pas de démo illustrée pour cet exercice.</div>
        )}
        <div className="small muted">
          {ex.muscle}
          {ex.equipment && ex.equipment.length > 0
            ? ` · ${ex.equipment.map((q) => EQUIPMENT[q]).join(', ')}`
            : ' · Poids du corps'}
        </div>
        <a className="btn block" href={videoSearchUrl(ex.name)} target="_blank" rel="noreferrer" style={{ textAlign: 'center', textDecoration: 'none' }}>
          ▶ Voir des vidéos sur YouTube
        </a>
        {ex.demo && (
          <div className="small" style={{ color: 'var(--text-3)' }}>
            Photos : free-exercise-db (domaine public).
          </div>
        )}
      </div>
    </Sheet>
  )
}
