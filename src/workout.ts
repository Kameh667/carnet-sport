import { db, type Entry, type Exercise, type ExerciseKind, type Template, type Workout, type WorkoutSet } from './db'
import { lastSetsFor, parseTarget } from './utils'

/** Prépare un exercice dans une séance : valeurs de la dernière fois, sinon l'objectif. */
export function buildEntry(
  exerciseId: number,
  history: Workout[],
  planned?: { sets: number; target?: string; note?: string; rest?: number },
  markDone = false,
): Entry {
  const last = lastSetsFor(history, exerciseId)
  const t = parseTarget(planned?.target)
  const n = planned?.sets ?? last?.sets.length ?? 1
  const sets: WorkoutSet[] = []
  for (let i = 0; i < n; i++) {
    const base = last?.sets[i] ?? last?.sets[last.sets.length - 1]
    if (base) {
      sets.push({
        weight: base.weight,
        reps: base.reps,
        duration: base.duration,
        distance: base.distance,
        done: markDone,
      })
    } else {
      sets.push({
        reps: t && !t.isMax && t.unit === 'reps' ? t.min : undefined,
        duration: t && !t.isMax && t.unit === 'sec' ? t.min : undefined,
        done: markDone,
      })
    }
  }
  return { exerciseId, sets, target: planned?.target, note: planned?.note, rest: planned?.rest }
}

export async function startWorkout(template?: Template): Promise<number> {
  const history = await db.workouts.toArray()
  const entries = (template?.items ?? []).map((i) => buildEntry(i.exerciseId, history, i))
  return (await db.workouts.add({
    name: template?.name ?? 'Séance libre',
    start: Date.now(),
    entries,
    templateId: template?.id,
    note: template?.note,
  })) as number
}

/** Valeur d'une série pour détecter un record (plus grand = mieux). */
export function setScore(kind: ExerciseKind, s: WorkoutSet): number {
  switch (kind) {
    case 'weight':
      return (s.weight ?? 0) > 0 ? (s.weight ?? 0) * (s.reps ?? 0) : (s.reps ?? 0)
    case 'reps':
      // Un lest bat toujours une série sans lest ; à lest égal, plus de reps
      return (s.weight ?? 0) * 1000 + (s.reps ?? 0)
    case 'time':
      return s.duration ?? 0
    case 'cardio':
      return s.distance ?? s.duration ?? 0
  }
}

/** Meilleure série historique par exercice (séances terminées, hors excludeId). */
export function bestScores(
  history: Workout[],
  exById: Map<number, Exercise>,
  excludeId?: number,
): Map<number, number> {
  const best = new Map<number, number>()
  for (const w of history) {
    if (w.id === excludeId || !w.end) continue
    for (const e of w.entries) {
      const ex = exById.get(e.exerciseId)
      if (!ex) continue
      for (const s of e.sets) {
        if (!s.done) continue
        const v = setScore(ex.kind, s)
        if (v > (best.get(e.exerciseId) ?? 0)) best.set(e.exerciseId, v)
      }
    }
  }
  return best
}
