import { useEffect, useRef, useState } from 'react'
import { exportBackup, importBackup, importHistory, isHistoryFile, requestPersistence } from '../db'
import { NumField } from '../components/fields'
import { getDefaultRest, setDefaultRest, setSoundEnabled, soundEnabled } from '../rest'
import { fmtDate, getWeeklyGoal } from '../utils'
import { ExercisesScreen } from './Exercises'
import { TemplatesScreen } from './Templates'

type Sub = 'menu' | 'exercises' | 'templates'

export function lastExportAt(): number | undefined {
  const n = Number(localStorage.getItem('last-export'))
  return n > 0 ? n : undefined
}

export function MoreScreen() {
  const [sub, setSub] = useState<Sub>('menu')
  const [restSec, setRestSec] = useState(getDefaultRest())
  const [goal, setGoal] = useState(getWeeklyGoal())
  const [sound, setSound] = useState(soundEnabled())
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void requestPersistence().then(setPersisted)
  }, [])

  if (sub === 'exercises')
    return (
      <>
        <button className="btn ghost" style={{ paddingLeft: 0 }} onClick={() => setSub('menu')}>
          ‹ Plus
        </button>
        <ExercisesScreen />
      </>
    )
  if (sub === 'templates') return <TemplatesScreen onBack={() => setSub('menu')} />

  const doExport = async () => {
    const data = await exportBackup()
    const name = `carnet-sport-${new Date().toISOString().slice(0, 10)}.json`
    const file = new File([JSON.stringify(data)], name, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) {
        // Sur iPhone : feuille de partage → « Enregistrer dans Fichiers » (iCloud Drive)
        await navigator.share({ files: [file], title: 'Sauvegarde Carnet Sport' })
      } else {
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url
        a.download = name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      localStorage.setItem('last-export', String(Date.now()))
      setMsg('Sauvegarde exportée.')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setMsg(`Échec de l'export : ${(e as Error).message}`)
    }
  }

  const doImport = async (f: File) => {
    try {
      const data = JSON.parse(await f.text())
      if (isHistoryFile(data)) {
        // Historique de tableur : ajouté aux séances existantes, rien n'est effacé
        if (!confirm(`Ajouter ${data.workouts.length} séances de ton historique ? Tes données actuelles sont conservées.`)) return
        const r = await importHistory(data)
        setMsg(`${r.added} séance(s) ajoutée(s)${r.skipped ? `, ${r.skipped} déjà présente(s) ignorée(s)` : ''}.`)
        return
      }
      if (!confirm('Remplacer TOUTES les données de l’appli par celles de ce fichier ?')) return
      await importBackup(data)
      setMsg('Sauvegarde restaurée.')
    } catch (e) {
      setMsg(`Import impossible : ${(e as Error).message}`)
    }
  }

  const last = lastExportAt()

  return (
    <>
      <h1 className="page-title">Plus</h1>

      <div className="card" style={{ padding: '0 14px' }}>
        <button className="list-item" onClick={() => setSub('templates')}>
          <span className="grow">Séances types</span>
          <span className="muted">›</span>
        </button>
        <button className="list-item" onClick={() => setSub('exercises')}>
          <span className="grow">Exercices</span>
          <span className="muted">›</span>
        </button>
      </div>

      <div className="section-title">Réglages</div>
      <div className="card stack">
        <div className="row between">
          <span>Repos par défaut (s)</span>
          <div style={{ width: 90 }}>
            <NumField
              value={restSec}
              decimals={false}
              onChange={(v) => {
                if (v && v > 0) {
                  setRestSec(v)
                  setDefaultRest(v)
                }
              }}
            />
          </div>
        </div>
        <div className="row between">
          <span>Objectif de séances / semaine</span>
          <div style={{ width: 90 }}>
            <NumField
              value={goal}
              decimals={false}
              onChange={(v) => {
                if (v && v > 0 && v < 15) {
                  setGoal(v)
                  localStorage.setItem('weekly-goal', String(v))
                }
              }}
            />
          </div>
        </div>
        <label className="row between">
          <span>Bip à la fin du repos</span>
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => {
              setSound(e.target.checked)
              setSoundEnabled(e.target.checked)
            }}
            style={{ width: 22, height: 22 }}
          />
        </label>
      </div>

      <div className="section-title">Sauvegarde</div>
      <div className="card stack">
        <div className="small muted">
          Tes données restent uniquement sur ce téléphone. Exporte régulièrement une sauvegarde dans iCloud Drive
          pour ne rien perdre.
          {last ? ` Dernier export : ${fmtDate(last, { day: 'numeric', month: 'long' })}.` : ' Aucun export pour l’instant.'}
        </div>
        <button className="btn primary block" onClick={doExport}>
          Exporter une sauvegarde
        </button>
        <button className="btn block" onClick={() => fileRef.current?.click()}>
          Restaurer une sauvegarde ou importer un historique
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void doImport(f)
            e.target.value = ''
          }}
        />
        {msg && <div className="small" style={{ color: 'var(--accent)' }}>{msg}</div>}
        {persisted === false && (
          <div className="small muted">
            Astuce : ajoute l'appli à l'écran d'accueil (Partager → Sur l'écran d'accueil) pour que Safari conserve
            tes données durablement.
          </div>
        )}
      </div>
    </>
  )
}
