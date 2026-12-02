import Dexie, { type EntityTable } from 'dexie'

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

const EX: [number, string, string, ExerciseKind][] = [
  [1, 'Pompes sur poignées', 'Pectoraux', 'reps'],
  [2, 'Développé couché haltères', 'Pectoraux', 'weight'],
  [3, 'Développé militaire haltères', 'Épaules', 'weight'],
  [4, 'Élévations latérales', 'Épaules', 'weight'],
  [5, 'Écarté couché haltères', 'Pectoraux', 'weight'],
  [6, 'Extensions triceps au-dessus de la tête', 'Bras', 'weight'],
  [7, 'Dips sur le bench', 'Bras', 'reps'],
  [8, 'Planche', 'Abdos', 'time'],
  [9, 'Planche latérale', 'Abdos', 'time'],
  [10, 'Mountain climbers', 'Abdos', 'time'],
  [11, 'Squats gobelet', 'Jambes', 'weight'],
  [12, 'Fentes bulgares', 'Jambes', 'weight'],
  [13, 'Step-ups sur bench', 'Jambes', 'weight'],
  [14, 'Wall sit (chaise)', 'Jambes', 'time'],
  [15, 'Mollets debout', 'Jambes', 'weight'],
  [16, 'HIIT', 'Cardio', 'time'],
  [17, 'Tractions prise écartée', 'Dos', 'reps'],
  [18, 'Tractions prise normale', 'Dos', 'reps'],
  [19, 'Rowing haltère un bras', 'Dos', 'weight'],
  [20, 'Rowing haltères buste penché', 'Dos', 'weight'],
  [21, 'Curl biceps haltères', 'Bras', 'weight'],
  [22, 'Curl marteau', 'Bras', 'weight'],
  [23, 'Oiseau / rear delt', 'Épaules', 'weight'],
  [24, 'Relevés de jambes à la barre', 'Abdos', 'reps'],
  [25, 'Crunch', 'Abdos', 'reps'],
  [26, 'Gainage dynamique (bras alternés)', 'Abdos', 'time'],
  [27, 'Soulevé de terre roumain haltères', 'Jambes', 'weight'],
  [28, 'Hip thrust / pont fessier 1 jambe', 'Fessiers', 'weight'],
  [29, 'Fentes marchées haltères', 'Jambes', 'weight'],
  [30, 'Soulevé de terre une jambe', 'Fessiers', 'weight'],
  [31, 'Pompes', 'Pectoraux', 'reps'],
  [32, 'Tractions (prises alternées)', 'Dos', 'reps'],
  [33, 'Gainage complet', 'Abdos', 'time'],
  [34, 'Escalade', 'Autre', 'time'],
  [35, 'Marche / rando', 'Cardio', 'cardio'],
]

const it = (exerciseId: number, sets: number, target?: string, note?: string): TemplateItem => ({
  exerciseId,
  sets,
  target,
  note,
})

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
      it(16, 1, '10-12 min', '30 s effort / 30 s repos × 8–10 tours'),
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
      it(16, 1, '12-15 min', 'Circuit 40 s / 20 s × 3–4 tours'),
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

db.on('populate', (tx) => {
  tx.table('exercises').bulkAdd(EX.map(([id, name, muscle, kind]) => ({ id, name, muscle, kind })))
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
