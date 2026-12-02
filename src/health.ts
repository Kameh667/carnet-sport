import { db } from './db'

export interface WeightSample {
  date: number
  kg: number
}

/**
 * Lit le texte produit par le raccourci iOS « Poids vers Carnet Sport ».
 * Une pesée par ligne : une date (ISO 8601 ou jj/mm/aaaa) et une valeur en kg,
 * dans n'importe quel ordre, séparées par ce que tu veux (« ; », espace…).
 */
export function parseWeights(text: string): WeightSample[] {
  const out: WeightSample[] = []
  for (const raw of text.split(/\r?\n|\|/)) {
    const line = raw.trim()
    if (!line) continue
    let date: number | undefined
    let rest = line
    const iso = /(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?/.exec(line)
    const fr = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ à,]+(\d{1,2})[:h](\d{2}))?/.exec(line)
    if (iso) {
      date = new Date(iso[4] ? iso[0].replace(' ', 'T') : `${iso[0]}T08:00`).getTime()
      rest = line.replace(iso[0], ' ')
    } else if (fr) {
      const [, d, m, y, hh, mm] = fr
      date = new Date(Number(y), Number(m) - 1, Number(d), Number(hh ?? 8), Number(mm ?? 0)).getTime()
      rest = line.replace(fr[0], ' ')
    }
    const num = /(\d{2,3}(?:[.,]\d+)?)/.exec(rest)
    if (!date || !Number.isFinite(date) || !num) continue
    let kg = Number(num[1].replace(',', '.'))
    if (/\blb|livre/i.test(rest)) kg *= 0.45359237
    if (kg < 20 || kg > 300) continue
    out.push({ date, kg: Math.round(kg * 10) / 10 })
  }
  return out
}

const dayKey = (ts: number) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/** Ajoute les pesées ; une seule par jour (la première, à jeun, l’emporte). Renvoie le nombre de jours mis à jour. */
export async function importWeights(samples: WeightSample[]): Promise<number> {
  const byDay = new Map<string, WeightSample>()
  for (const s of samples) {
    const k = dayKey(s.date)
    const prev = byDay.get(k)
    if (!prev || s.date < prev.date) byDay.set(k, s)
  }
  let changed = 0
  await db.transaction('rw', db.weights, async () => {
    const existing = await db.weights.toArray()
    for (const [k, s] of byDay) {
      const same = existing.find((w) => dayKey(w.date) === k)
      if (same) {
        if (same.kg !== s.kg) {
          await db.weights.update(same.id!, { kg: s.kg })
          changed++
        }
      } else {
        await db.weights.add({ date: s.date, kg: s.kg, note: 'Apple Santé' })
        changed++
      }
    }
  })
  return changed
}
