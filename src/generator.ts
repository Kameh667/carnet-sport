import type { Equipment } from './catalog'
import type { Exercise, Template, TemplateItem, Workout } from './db'

export interface GenPrefs {
  muscles: string[]
  equipment: Equipment[]
  /** minutes */
  duration: number
  /** Évite les sauts et exercices d'impact */
  kneeFriendly: boolean
  /** Termine par un HIIT */
  hiit: boolean
}

export const GEN_MUSCLES = ['Pectoraux', 'Dos', 'Épaules', 'Bras', 'Jambes', 'Fessiers', 'Abdos', 'Cardio']

export const PRESETS: { label: string; muscles: string[] }[] = [
  { label: 'Full body', muscles: ['Pectoraux', 'Dos', 'Épaules', 'Jambes', 'Fessiers', 'Abdos'] },
  { label: 'Haut du corps', muscles: ['Pectoraux', 'Dos', 'Épaules', 'Bras'] },
  { label: 'Bas du corps', muscles: ['Jambes', 'Fessiers', 'Abdos'] },
  { label: 'Push', muscles: ['Pectoraux', 'Épaules', 'Bras'] },
  { label: 'Pull', muscles: ['Dos', 'Bras', 'Abdos'] },
]

const KEY = 'gen-prefs'

export function loadPrefs(): GenPrefs {
  const d: GenPrefs = {
    muscles: PRESETS[0].muscles,
    equipment: ['halteres', 'banc', 'traction', 'poignees'],
    duration: 60,
    kneeFriendly: true,
    hiit: false,
  }
  try {
    return { ...d, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<GenPrefs>) }
  } catch {
    return d
  }
}

export function savePrefs(p: GenPrefs) {
  localStorage.setItem(KEY, JSON.stringify(p))
}

const HIIT_MINUTES = 12
const HIIT_MOVES = 4
const HIIT_ROUNDS = 3
const DAY = 24 * 3600 * 1000

export function defaultPlan(ex: Exercise): [number, string] {
  if (ex.plan) return ex.plan
  if (ex.kind === 'reps') return [3, 'max']
  if (ex.kind === 'time') return [3, '30-45 s']
  if (ex.kind === 'cardio') return [1, '20 min']
  return [3, '12-15']
}

/** Exercices utilisables avec les réglages choisis. */
export function eligible(exercises: Exercise[], p: GenPrefs): Exercise[] {
  return exercises.filter(
    (e) =>
      e.gen !== false &&
      !e.archived &&
      p.muscles.includes(e.muscle) &&
      (e.equipment ?? []).every((q) => p.equipment.includes(q)) &&
      !(p.kneeFriendly && e.impact),
  )
}

/** Dernière date de réalisation de chaque exercice. */
export function lastDoneMap(history: Workout[]): Map<number, number> {
  const m = new Map<number, number>()
  for (const w of history) {
    if (!w.end) continue
    for (const e of w.entries) if (w.start > (m.get(e.exerciseId) ?? 0)) m.set(e.exerciseId, w.start)
  }
  return m
}

/** Score de choix : un peu de hasard + bonus aux exercices pas faits depuis longtemps. */
function score(e: Exercise, lastDone: Map<number, number>, now: number): number {
  const last = lastDone.get(e.id!)
  const freshness = last === undefined ? 0.8 : Math.min(1, (now - last) / (14 * DAY))
  return Math.random() + freshness
}

/** Des plus gros muscles aux plus petits */
const MUSCLE_RANK: Record<string, number> = {
  Jambes: 0,
  Fessiers: 1,
  Dos: 2,
  Pectoraux: 3,
  Épaules: 4,
  Bras: 5,
}

/**
 * Ordre d'une séance logique :
 * 1. poly-articulaires (les plus exigeants, quand tu es frais), gros muscles d'abord
 * 2. isolation, gros muscles d'abord
 * 3. abdos / gainage
 * 4. cardio
 */
function orderKey(e: Exercise): [number, number] {
  const tier = e.muscle === 'Cardio' ? 3 : e.muscle === 'Abdos' ? 2 : e.compound ? 0 : 1
  return [tier, MUSCLE_RANK[e.muscle] ?? 6]
}

/** Nombre d'exercices pour la durée voulue (~6,5 min par exercice, échauffement compris). */
export function exerciseCount(p: GenPrefs): number {
  const minutes = p.duration - 6 - (p.hiit ? HIIT_MINUTES : 0)
  return Math.max(3, Math.min(10, Math.round(minutes / 6.5)))
}

export function generate(exercises: Exercise[], history: Workout[], p: GenPrefs): Template {
  const now = Date.now()
  const lastDone = lastDoneMap(history)
  // Le circuit HIIT est choisi à part : ses exercices ne servent pas dans le corps de séance
  const hiitMoves = p.hiit ? pickHiit(exercises, lastDone, p, now) : []
  const hiitIds = new Set(hiitMoves.map((e) => e.id))
  const pool = eligible(exercises, p)
    .filter((e) => !hiitIds.has(e.id))
    .map((e) => ({ e, s: score(e, lastDone, now) }))
  const n = exerciseCount(p)

  // Répartition équilibrée : tour à tour sur chaque groupe, le poly-articulaire d'abord
  const byMuscle = new Map<string, { e: Exercise; s: number }[]>()
  for (const x of pool) byMuscle.set(x.e.muscle, [...(byMuscle.get(x.e.muscle) ?? []), x])
  for (const list of byMuscle.values()) list.sort((a, b) => b.s - a.s)
  // Les gros groupes passent avant les abdos et le cardio
  const muscles = [...byMuscle.keys()].sort(
    (a, b) => (a === 'Abdos' || a === 'Cardio' ? 1 : 0) - (b === 'Abdos' || b === 'Cardio' ? 1 : 0) || Math.random() - 0.5,
  )
  const picked: Exercise[] = []
  const usedDemo = new Set<string>()
  let round = 0
  while (picked.length < n && muscles.some((m) => (byMuscle.get(m) ?? []).length > 0)) {
    for (const m of muscles) {
      if (picked.length >= n) break
      const list = byMuscle.get(m)!
      if (list.length === 0) continue
      // 1er tour : on privilégie un exercice poly-articulaire
      let idx = round === 0 ? list.findIndex((x) => x.e.compound) : 0
      if (idx < 0) idx = 0
      // Évite deux variantes du même mouvement (ex. deux prises de tractions)
      const alt = list.findIndex((x, i) => i >= idx && !(x.e.demo && usedDemo.has(x.e.demo)))
      if (alt >= 0) idx = alt
      const [x] = list.splice(idx, 1)
      picked.push(x.e)
      if (x.e.demo) usedDemo.add(x.e.demo)
    }
    round++
  }

  picked.sort((a, b) => {
    const [ta, ma] = orderKey(a)
    const [tb, mb] = orderKey(b)
    return ta - tb || ma - mb
  })
  const items: TemplateItem[] = picked.map((e) => {
    const [sets, target] = defaultPlan(e)
    return { exerciseId: e.id!, sets, target }
  })
  hiitMoves.forEach((e, i) => {
    items.push({
      exerciseId: e.id!,
      sets: HIIT_ROUNDS,
      target: '30 s',
      rest: 30,
      note:
        i === 0
          ? `HIIT — enchaîne les ${hiitMoves.length} exos (30 s effort / 30 s repos), ${HIIT_ROUNDS} tours`
          : `HIIT ${i + 1}/${hiitMoves.length}`,
    })
  })

  const label = PRESETS.find(
    (x) => x.muscles.length === p.muscles.length && x.muscles.every((m) => p.muscles.includes(m)),
  )?.label
  return {
    name: `Séance générée — ${label ?? p.muscles.join(' · ')}`,
    note: `Générée pour ~${p.duration} min · repos 45–90 s · tempo lent en descente`,
    items,
  }
}

/** Choisit les exercices du circuit HIIT (sans sauts si on ménage les genoux). */
function pickHiit(exercises: Exercise[], lastDone: Map<number, number>, p: GenPrefs, now: number): Exercise[] {
  return exercises
    .filter(
      (e) =>
        e.hiit &&
        !e.archived &&
        !(p.kneeFriendly && e.impact) &&
        (e.equipment ?? []).every((q) => p.equipment.includes(q)),
    )
    .map((e) => ({ e, s: score(e, lastDone, now) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, HIIT_MOVES)
    .map((x) => x.e)
}

/** Remplace un exercice par un autre du même groupe, non présent dans la séance. */
export function swapItem(
  t: Template,
  index: number,
  exercises: Exercise[],
  history: Workout[],
  p: GenPrefs,
): Template {
  const current = exercises.find((e) => e.id === t.items[index].exerciseId)
  if (!current) return t
  const inUse = new Set(t.items.map((i) => i.exerciseId))
  const lastDone = lastDoneMap(history)
  const now = Date.now()
  const item = t.items[index]
  if (item.rest !== undefined && current.hiit) {
    // Exercice du circuit HIIT : on le remplace par un autre mouvement de HIIT
    const next = pickHiit(exercises, lastDone, p, now).find((e) => !inUse.has(e.id!))
      ?? exercises.find((e) => e.hiit && !inUse.has(e.id!) && !(p.kneeFriendly && e.impact))
    if (!next) return t
    return { ...t, items: t.items.map((it, i) => (i === index ? { ...it, exerciseId: next.id! } : it)) }
  }
  const options = eligible(exercises, { ...p, muscles: [current.muscle] })
    .filter((e) => !inUse.has(e.id!))
    .map((e) => ({ e, s: score(e, lastDone, now) }))
    .sort((a, b) => b.s - a.s)
  if (options.length === 0) return t
  const next = options[0].e
  const [sets, target] = defaultPlan(next)
  return {
    ...t,
    items: t.items.map((it, i) => (i === index ? { exerciseId: next.id!, sets, target } : it)),
  }
}
