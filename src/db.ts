import Dexie, { type EntityTable, type Transaction } from 'dexie'
import { CATALOG, type Equipment } from './catalog'

/**
 * Types d'exercice :
 * - weight : charge (kg) × répétitions
 * - reps   : répétitions au poids du corps (lest optionnel, ex. tractions +2 kg)
 * - time   : durée (gainage, wall sit, HIIT…)
 * - cardio : distance (km) + durée
 */
export type ExerciseKind = 'weight' | 'reps' | 'time' | 'cardio'

export const KIND_LABELS: Record<ExerciseKind, string> = {
  weight: 'Charge × reps',
  reps: 'Poids du corps (lest optionnel)',
  time: 'Durée',
  cardio: 'Cardio (distance + durée)',
}

export const MUSCLES = [
  'Pectoraux',
  'Dos',
  'Épaules',
  'Bras',
  'Jambes',
  'Fessiers',
  'Abdos',
  'Cardio',
  'Autre',
] as const

export interface Exercise {
  id?: number
  name: string
  muscle: string
  kind: ExerciseKind
  archived?: boolean
  /** Matériel indispensable (vide = poids du corps) */
  equipment?: Equipment[]
  /** Démo (photos) dans public/demos/<demo>/ */
  demo?: string
  /** Proposé par le générateur de séances */
  gen?: boolean
  impact?: boolean
  compound?: boolean
  plan?: [number, string]
  hiit?: boolean
}

export interface WorkoutSet {
  weight?: number
  reps?: number
  /** secondes */
  duration?: number
  /** kilomètres */
  distance?: number
  done: boolean
}

export interface Entry {
  exerciseId: number
  sets: WorkoutSet[]
  /** Objectif affiché, ex. "12-15", "max", "45 s" */
  target?: string
  note?: string
  /** Repos spécifique en secondes (ex. 30 s en HIIT) */
  rest?: number
}

export interface Workout {
  id?: number
  name: string
  /** timestamp ms */
  start: number
  /** absent tant que la séance est en cours */
  end?: number
  entries: Entry[]
  templateId?: number
  note?: string
}

export interface TemplateItem {
  exerciseId: number
  sets: number
  target?: string
  note?: string
  rest?: number
}

export interface Template {
  id?: number
  name: string
  /** Jour de la semaine conseillé (0 = dimanche … 6 = samedi) */
  day?: number
  note?: string
  items: TemplateItem[]
}

export interface BodyWeight {
  id?: number
  /** timestamp ms */
  date: number
  kg: number
  note?: string
}

export const db = new Dexie('carnet-sport') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  workouts: EntityTable<Workout, 'id'>
  templates: EntityTable<Template, 'id'>
  weights: EntityTable<BodyWeight, 'id'>
}

db.version(1).stores({
  exercises: '++id, name, muscle',
  workouts: '++id, start, end',
  templates: '++id, name, day',
  weights: '++id, date',
})

// ——— Programme de départ (programme-muscu-flo.pdf) ———

const it = (exerciseId: number, sets: number, target?: string, note?: string, rest?: number): TemplateItem => ({
  exerciseId,
  sets,
  target,
  note,
  rest,
})

/** Circuits HIIT du programme (noms des exercices du catalogue) */
const HIIT_MONDAY: [string, string?][] = [
  ['High knees (montées de genoux)', 'HIIT — 30 s effort / 30 s repos, enchaîne les 4 exos, 3 tours'],
  ['Mountain climbers'],
  ['Burpees sans saut'],
  ['Squats rapides (poids du corps)'],
]
const HIIT_WEDNESDAY: [string, string?][] = [
  ['Squats rapides (poids du corps)', 'HIIT — 40 s effort / 20 s repos, enchaîne les 4 exos, 3 tours'],
  ['Pompes explosives', 'Genoux au sol si besoin'],
  ['Fentes sautées', 'Légères, seulement si les genoux ne tirent pas'],
  ['Planche jacks (gainage sauté)'],
]
const HIIT_SPECS: Record<number, { moves: [string, string?][]; target: string; rest: number }> = {
  1: { moves: HIIT_MONDAY, target: '30 s', rest: 30 },
  3: { moves: HIIT_WEDNESDAY, target: '40 s', rest: 20 },
}

function hiitItems(day: number, idByName: (name: string) => number | undefined): TemplateItem[] {
  const spec = HIIT_SPECS[day]
  if (!spec) return []
  return spec.moves.flatMap(([name, note]) => {
    const id = idByName(name)
    return id === undefined ? [] : [it(id, 3, spec.target, note, spec.rest)]
  })
}

const catalogId = (name: string) => CATALOG.find((c) => c.name === name)?.id

const TEMPLATES: Template[] = [
  {
    id: 1,
    day: 0,
    name: 'Push — pecs / épaules / triceps',
    note: 'Tempo 3 s descente – 1 s pause – 1 s montée · repos 60–90 s',
    items: [
      it(1, 4, 'max', 'Garde 1–2 reps en réserve'),
      it(2, 4, '12-15'),
      it(3, 3, '12-15', 'Assis'),
      it(4, 3, '15-20', 'Léger, reps hautes'),
      it(5, 3, '15'),
      it(6, 3, '15'),
      it(7, 3, 'max'),
      it(8, 3, '45 s'),
      it(9, 2, '30 s/côté'),
      it(10, 3, '30 s'),
    ],
  },
  {
    id: 2,
    day: 1,
    name: 'Jambes quadriceps + genoux + HIIT',
    note: 'Genou aligné sur la pointe du pied, jamais dans une amplitude douloureuse',
    items: [
      it(11, 4, '15', 'Tempo 4 s descente'),
      it(12, 3, '12/jambe'),
      it(13, 3, '12/jambe', 'Contrôlé'),
      it(14, 3, '45-60 s'),
      it(15, 4, '20'),
      ...hiitItems(1, catalogId),
    ],
  },
  {
    id: 3,
    day: 2,
    name: 'Pull — dos / biceps + core',
    note: 'Ne pars pas sur la prise écartée à froid',
    items: [
      it(17, 4, '6-10', '+ poids si tu tiens 8+ reps'),
      it(18, 3, '8-10'),
      it(19, 4, '12/bras'),
      it(20, 3, '15'),
      it(21, 3, '15'),
      it(22, 3, '15'),
      it(23, 3, '15'),
      it(24, 3, '12'),
      it(25, 3, '20'),
      it(26, 3, '40 s'),
    ],
  },
  {
    id: 4,
    day: 3,
    name: 'Jambes fessiers / ischios + full body + HIIT',
    note: 'Chaîne postérieure : 2ᵉ dose de renforcement genoux',
    items: [
      it(27, 4, '15'),
      it(28, 3, '15-20'),
      it(29, 3, '12/jambe'),
      it(30, 3, '10/jambe', 'Équilibre + ischios'),
      it(14, 2, 'max'),
      it(31, 3, 'max'),
      it(19, 3, '12/bras'),
      ...hiitItems(3, catalogId),
    ],
  },
  {
    id: 5,
    day: 4,
    name: 'Haut du corps mixte (super-sets)',
    note: 'Enchaîne les 2 exos d’un bloc sans repos, puis 60–90 s de repos',
    items: [
      it(31, 3, 'max', 'Bloc 1 — enchaîne avec les tractions'),
      it(32, 3, 'max', 'Bloc 1 — alterne écartée / normale'),
      it(3, 3, '15', 'Bloc 2 — enchaîne avec le rowing'),
      it(20, 3, '15', 'Bloc 2'),
      it(21, 3, '15', 'Bloc 3 — enchaîne avec les triceps'),
      it(6, 3, '15', 'Bloc 3'),
      it(4, 3, '20', 'Finisher'),
      it(33, 1, '10 min', 'Planche · latérale · hollow hold · relevés de bassin'),
    ],
  },
]

/**
 * Synchronise le catalogue intégré avec la base, sans toucher aux exercices créés à la main
 * ni à l'historique. Les exercices sont reconnus par leur nom.
 */
async function syncCatalog(tx: Transaction) {
  const table = tx.table<Exercise, number>('exercises')
  const all = await table.toArray()
  const byName = new Map(all.map((x) => [x.name, x]))
  const usedIds = new Set(all.map((x) => x.id))
  for (const c of CATALOG) {
    const { id, ...data } = c
    const existing = byName.get(c.name)
    if (existing) {
      await table.update(existing.id!, {
        equipment: c.equipment,
        demo: c.demo,
        gen: c.gen,
        impact: c.impact,
        compound: c.compound,
        plan: c.plan,
        hiit: c.hiit,
      })
    } else if (!usedIds.has(id)) {
      await table.add({ ...data, id })
      usedIds.add(id)
    } else {
      await table.add(data)
    }
  }
}

// v2 : matériel, démos et exercices du générateur · v3 : exercices de HIIT
db.version(2).stores({}).upgrade(syncCatalog)
db.version(3)
  .stores({})
  .upgrade(async (tx) => {
    await syncCatalog(tx)
    // Le bloc « HIIT » des séances du lundi et du mercredi devient un vrai circuit d'exercices
    const exercises = await tx.table<Exercise, number>('exercises').toArray()
    const idByName = (name: string) => exercises.find((x) => x.name === name)?.id
    const hiit = exercises.find((x) => x.name === 'HIIT')
    if (!hiit) return
    await tx
      .table<Template, number>('templates')
      .toCollection()
      .modify((t) => {
        const i = t.items.findIndex((x) => x.exerciseId === hiit.id)
        if (i < 0 || t.day === undefined || !HIIT_SPECS[t.day]) return
        t.items.splice(i, 1, ...hiitItems(t.day, idByName))
      })
  })

db.on('populate', (tx) => {
  tx.table('exercises').bulkAdd(CATALOG.map((c) => ({ ...c })))
  tx.table('templates').bulkAdd(TEMPLATES)
})

/** Demande au navigateur de ne pas effacer les données (utile sur iOS). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true
      return await navigator.storage.persist()
    }
  } catch {
    /* non supporté */
  }
  return false
}

export interface Backup {
  app: 'carnet-sport'
  version: 1
  exportedAt: string
  exercises: Exercise[]
  workouts: Workout[]
  templates: Template[]
  weights: BodyWeight[]
}

export async function exportBackup(): Promise<Backup> {
  const [exercises, workouts, templates, weights] = await Promise.all([
    db.exercises.toArray(),
    db.workouts.toArray(),
    db.templates.toArray(),
    db.weights.toArray(),
  ])
  return {
    app: 'carnet-sport',
    version: 1,
    exportedAt: new Date().toISOString(),
    exercises,
    workouts,
    templates,
    weights,
  }
}

/** Remplace toutes les données par celles de la sauvegarde. */
export async function importBackup(data: unknown): Promise<void> {
  const b = data as Partial<Backup>
  if (
    !b ||
    b.app !== 'carnet-sport' ||
    !Array.isArray(b.exercises) ||
    !Array.isArray(b.workouts) ||
    !Array.isArray(b.templates)
  ) {
    throw new Error("Ce fichier n'est pas une sauvegarde Carnet Sport valide.")
  }
  await db.transaction('rw', [db.exercises, db.workouts, db.templates, db.weights], async () => {
    await Promise.all([
      db.exercises.clear(),
      db.workouts.clear(),
      db.templates.clear(),
      db.weights.clear(),
    ])
    await db.exercises.bulkAdd(b.exercises!)
    await db.workouts.bulkAdd(b.workouts!)
    await db.templates.bulkAdd(b.templates!)
    await db.weights.bulkAdd(b.weights ?? [])
  })
}

/** Historique importé d'un tableur : exercices désignés par leur nom. */
export interface HistoryFile {
  app: 'carnet-sport-history'
  version: 1
  workouts: {
    name: string
    day?: number
    start: number
    end: number
    note?: string
    entries: { exercise: string; sets: WorkoutSet[] }[]
  }[]
}

export function isHistoryFile(data: unknown): data is HistoryFile {
  const h = data as Partial<HistoryFile>
  return !!h && h.app === 'carnet-sport-history' && Array.isArray(h.workouts)
}

/**
 * Ajoute les séances d'un historique sans rien effacer.
 * Une séance déjà présente le même jour (même séance type ou même nom) est ignorée.
 */
export async function importHistory(h: HistoryFile): Promise<{ added: number; skipped: number }> {
  let added = 0
  let skipped = 0
  await db.transaction('rw', [db.exercises, db.workouts, db.templates], async () => {
    const exercises = await db.exercises.toArray()
    const templates = await db.templates.toArray()
    const existing = await db.workouts.toArray()
    const dayKey = (ts: number) => new Date(ts).toDateString()
    const idByName = new Map(exercises.map((e) => [e.name, e.id!]))
    for (const w of h.workouts) {
      const templateId = templates.find((t) => t.day === w.day && t.name === w.name)?.id
        ?? templates.find((t) => t.day === w.day)?.id
      const dup = existing.some(
        (x) =>
          dayKey(x.start) === dayKey(w.start) &&
          ((templateId !== undefined && x.templateId === templateId) || x.name === w.name),
      )
      if (dup) {
        skipped++
        continue
      }
      const entries: Entry[] = []
      for (const e of w.entries) {
        let id = idByName.get(e.exercise)
        if (id === undefined) {
          // Exercice inconnu : créé pour ne rien perdre
          const kind: ExerciseKind = e.sets.some((s) => s.duration) ? 'time' : e.sets.some((s) => s.weight) ? 'weight' : 'reps'
          id = (await db.exercises.add({ name: e.exercise, muscle: 'Autre', kind })) as number
          idByName.set(e.exercise, id)
        }
        entries.push({ exerciseId: id, sets: e.sets.map((s) => ({ ...s, done: true })) })
      }
      await db.workouts.add({ name: w.name, start: w.start, end: w.end, note: w.note, entries, templateId })
      added++
    }
  })
  return { added, skipped }
}
