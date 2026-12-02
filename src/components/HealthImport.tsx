import { useState } from 'react'
import { importWeights, parseWeights } from '../health'

/** Import des pesées d'Apple Santé via un raccourci iOS qui copie les données. */
export function HealthImport() {
  const [msg, setMsg] = useState<string | null>(null)
  const [manual, setManual] = useState(false)
  const [text, setText] = useState('')

  const run = async (raw: string) => {
    const samples = parseWeights(raw)
    if (samples.length === 0) {
      setMsg("Aucune pesée reconnue. Lance d'abord le raccourci « Poids vers Carnet Sport », puis reviens ici.")
      return
    }
    const n = await importWeights(samples)
    setMsg(
      n === 0
        ? `${samples.length} pesée(s) lue(s), déjà à jour.`
        : `${n} pesée(s) importée(s) depuis Apple Santé.`,
    )
    setManual(false)
    setText('')
  }

  const fromClipboard = async () => {
    setMsg(null)
    try {
      await run(await navigator.clipboard.readText())
    } catch {
      // Presse-papiers refusé : on propose de coller à la main
      setManual(true)
    }
  }

  return (
    <div className="card stack" style={{ marginTop: 12 }}>
      <div className="row between">
        <div>
          <div style={{ fontWeight: 600 }}>Apple Santé</div>
          <div className="small muted">Récupère tes pesées (balance connectée, saisie dans Santé…)</div>
        </div>
      </div>
      <button className="btn block" onClick={fromClipboard}>
        Importer depuis Apple Santé
      </button>
      {manual && (
        <>
          <textarea
            className="input"
            rows={4}
            placeholder="Colle ici le texte copié par le raccourci"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="btn primary block" disabled={!text.trim()} onClick={() => run(text)}>
            Importer
          </button>
        </>
      )}
      {msg && <div className="small" style={{ color: 'var(--accent)' }}>{msg}</div>}
      <details className="table-toggle">
        <summary>Créer le raccourci (une seule fois, 2 min)</summary>
        <ol className="small muted" style={{ paddingLeft: 18, lineHeight: 1.6, marginBottom: 0 }}>
          <li>
            Ouvre l'appli <b>Raccourcis</b> → <b>+</b> → nomme-le <b>Poids vers Carnet Sport</b>.
          </li>
          <li>
            Ajoute l'action <b>Rechercher des échantillons de santé</b> : type <b>Poids</b>, date de début{' '}
            <b>dans les 90 derniers jours</b>, trier par <b>Date de début</b>, <b>le plus récent en premier</b>, limite{' '}
            <b>100</b>.
          </li>
          <li>
            Ajoute <b>Répéter avec chaque élément</b>, et dedans l'action <b>Texte</b> contenant :{' '}
            <b>Élément répété</b> (touche-le → <b>Date de début</b>, format <b>ISO 8601</b>), puis <b>;</b>, puis{' '}
            <b>Élément répété</b> (→ <b>Valeur</b>).
          </li>
          <li>
            Après la répétition : <b>Combiner le texte</b> (avec <b>Nouvelles lignes</b>), puis{' '}
            <b>Copier dans le presse-papiers</b>.
          </li>
          <li>
            Lance le raccourci une fois et autorise l'accès au <b>Poids</b>. Ensuite : raccourci → ouvre Carnet Sport →{' '}
            <b>Importer depuis Apple Santé</b>.
          </li>
        </ol>
        <div className="small" style={{ color: 'var(--text-3)', marginTop: 6 }}>
          Astuce : ajoute le raccourci en widget ou lance-le depuis ta montre. Les données ne passent par aucun serveur.
        </div>
      </details>
    </div>
  )
}
