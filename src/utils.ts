import type { Exercise, ExerciseKind, Workout, WorkoutSet } from './db'

/** Lit un nombre saisi au clavier iOS (virgule ou point). */
export function parseNum(v: string): number | undefined {
  const s = v.replace(',', '.').trim()
  if (s === '') return undefined
  const n = Number(s)
  return Number.isFinite(n) ? n : undefined
}

export function fmtNum(n: number | undefined, digits = 1): string {
  if (n === undefined) return ''
  return n.toLocaleString('fr-FR', { maximumFractionDigits: digits })
}

/** 75 -> "1:15", 3725 -> "1:02:05" */
export function fmtDuration(sec: number | undefined): string {
  if (sec === undefined || !Number.isFinite(sec)) return ''
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  const pad = (x: number) => String(x).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`
}

/** Durée de séance : "45 min", "1 h 05" */
export function fmtMinutes(ms: number): string {
  const m = Math.round(ms / 60000)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}

/** "1:15" -> 75, "90" -> 90, "1:02:05" -> 3725 */
export function parseDuration(v: string): number | undefined {
  const s = v.trim()
  if (s === '') return undefined
  const parts = s.split(/[:h.,]/).map((p) => Number(p))
  if (parts.some((p) => !Number.isFinite(p))) return undefined
  return parts.reduce((acc, p) => acc * 60 + p, 0)
}

export function fmtDate(ts: number, opts?: Intl.DateTimeFormatOptions): string {
  return new Date(ts).toLocaleDateString(
    'fr-FR',
    opts ?? { weekday: 'short', day: 'numeric', month: 'short' },
  )
}

/** Estimation du 1RM (formule d'Epley). */
export function e1rm(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0
  if (reps === 1) return weight
  return weight * (1 + reps / 30)
}

export function isSetFilled(kind: ExerciseKind, s: WorkoutSet): boolean {
  switch (kind) {
    case 'weight':
      return (s.reps ?? 0) > 0
    case 'reps':
      return (s.reps ?? 0) > 0
    case 'time':
      return (s.duration ?? 0) > 0
    case 'cardio':
      return (s.distance ?? 0) > 0 || (s.duration ?? 0) > 0
  }
}

/** Séries validées et remplies. */
export function doneSets(kind: ExerciseKind, sets: WorkoutSet[]): WorkoutSet[] {
  return sets.filter((s) => s.done && isSetFilled(kind, s))
}

export function setVolume(s: WorkoutSet): number {
  return (s.weight ?? 0) * (s.reps ?? 0)
}

export function fmtSet(kind: ExerciseKind, s: WorkoutSet): string {
  switch (kind) {
    case 'weight':
      return s.weight ? `${fmtNum(s.weight)} kg × ${s.reps ?? 0}` : `${s.reps ?? 0} reps`
    case 'reps':
      return s.weight ? `${s.reps ?? 0} reps (+${fmtNum(s.weight)} kg)` : `${s.reps ?? 0} reps`
    case 'time':
      return fmtDuration(s.duration)
    case 'cardio': {
      const parts: string[] = []
      if (s.distance) parts.push(`${fmtNum(s.distance, 2)} km`)
      if (s.duration) parts.push(fmtDuration(s.duration))
      return parts.join(' en ')
    }
  }
}

/** Résumé compact d'une liste de séries : "3 × 8 à 80 kg" ou détail. */
export function summarizeSets(kind: ExerciseKind, sets: WorkoutSet[]): string {
  if (sets.length === 0) return '—'
  const labels = sets.map((s) => fmtSet(kind, s))
  if (labels.every((l) => l === labels[0])) {
    return sets.length > 1 ? `${sets.length} × ${labels[0]}` : labels[0]
  }
  return labels.join(' · ')
}

export function workoutVolume(w: Workout, exById: Map<number, Exercise>): number {
  let v = 0
  for (const e of w.entries) {
    const ex = exById.get(e.exerciseId)
    if (!ex) continue
    for (const s of doneSets(ex.kind, e.sets)) v += setVolume(s)
  }
  return v
}

export function workoutSetCount(w: Workout, exById: Map<number, Exercise>): number {
  let n = 0
  for (const e of w.entries) {
    const ex = exById.get(e.exerciseId)
    if (ex) n += doneSets(ex.kind, e.sets).length
  }
  return n
}

/** Dimanche 00:00 de la semaine contenant ts (ta semaine commence le dimanche). */
export function weekStart(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - d.getDay())
  return d.getTime()
}

export const WEEK_MS = 7 * 24 * 3600 * 1000

/**
 * Meilleure valeur "de référence" d'une séance pour un exercice,
 * utilisée pour la courbe de progression.
 */
export function sessionMetric(kind: ExerciseKind, sets: WorkoutSet[]): number | undefined {
  if (sets.length === 0) return undefined
  switch (kind) {
    case 'weight':
      // Charges légères : on suit le volume (kg × reps) plutôt qu'un 1RM
      return sets.reduce((a, s) => a + setVolume(s), 0) || sets.reduce((a, s) => a + (s.reps ?? 0), 0)
    case 'reps':
      return sets.reduce((a, s) => a + (s.reps ?? 0), 0)
    case 'time':
      return Math.max(...sets.map((s) => s.duration ?? 0))
    case 'cardio':
      return sets.reduce((a, s) => a + (s.distance ?? 0), 0) || undefined
  }
}

export const METRIC_LABEL: Record<ExerciseKind, string> = {
  weight: 'Volume de la séance (kg × reps)',
  reps: 'Total de reps sur la séance',
  time: 'Meilleure durée',
  cardio: 'Distance (km)',
}

export function exerciseMap(list: Exercise[] | undefined): Map<number, Exercise> {
  return new Map((list ?? []).map((e) => [e.id!, e]))
}

/** Dernière séance terminée contenant l'exercice (hors séance courante). */
export function lastSetsFor(
  workouts: Workout[],
  exerciseId: number,
  excludeId?: number,
): { date: number; sets: WorkoutSet[] } | undefined {
  let best: { date: number; sets: WorkoutSet[] } | undefined
  for (const w of workouts) {
    if (w.id === excludeId || !w.end) continue
    const e = w.entries.find((x) => x.exerciseId === exerciseId)
    if (!e) continue
    const sets = e.sets.filter((s) => s.done)
    if (sets.length === 0) continue
    if (!best || w.start > best.date) best = { date: w.start, sets }
  }
  return best
}

/** Objectif "12-15", "15", "12/jambe", "max", "45 s", "45-60 s", "10-12 min", "30 s/côté". */
export interface Target {
  min?: number
  max?: number
  isMax: boolean
  unit: 'reps' | 'sec'
}

export function parseTarget(t: string | undefined): Target | undefined {
  if (!t) return undefined
  const s = t.toLowerCase()
  if (s.includes('max')) return { isMax: true, unit: s.includes(' s') ? 'sec' : 'reps' }
  const m = /(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?/.exec(s)
  if (!m) return undefined
  const a = Number(m[1].replace(',', '.'))
  const b = m[2] ? Number(m[2].replace(',', '.')) : a
  const isMin = /\bmin\b/.test(s)
  const isSec = isMin || /\d\s*s\b/.test(s)
  const k = isMin ? 60 : 1
  return { min: a * k, max: b * k, isMax: false, unit: isSec ? 'sec' : 'reps' }
}

/**
 * Vrai quand toutes les séries prévues ont atteint le haut de la fourchette :
 * c'est le signal pour passer à l'étape suivante.
 */
export function reachedTop(
  kind: ExerciseKind,
  target: string | undefined,
  plannedSets: number,
  sets: WorkoutSet[],
): boolean {
  const t = parseTarget(target)
  if (!t || t.isMax || t.max === undefined) return false
  const done = doneSets(kind, sets)
  if (done.length < plannedSets) return false
  const val = (s: WorkoutSet) => (t.unit === 'sec' ? (s.duration ?? 0) : (s.reps ?? 0))
  return done.every((s) => val(s) >= t.max!)
}

export const PROGRESSION_STEPS =
  'reps → tempo → repos → poids → variante'

export function getWeeklyGoal(): number {
  const n = Number(localStorage.getItem('weekly-goal'))
  return Number.isFinite(n) && n > 0 ? n : 5
}
