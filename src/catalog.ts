import type { ExerciseKind } from './db'

/** Matériel disponible. Le poids du corps et le tapis sont toujours supposés disponibles. */
export const EQUIPMENT = {
  halteres: 'Haltères',
  banc: 'Banc',
  traction: 'Barre de traction',
  poignees: 'Poignées à pompes',
} as const
export type Equipment = keyof typeof EQUIPMENT

export interface CatalogEntry {
  id: number
  name: string
  muscle: string
  kind: ExerciseKind
  /** Matériel indispensable */
  equipment: Equipment[]
  /** Dossier de la démo dans public/demos (photos libres de droits, free-exercise-db) */
  demo?: string
  /** Proposé par le générateur de séances */
  gen?: boolean
  /** Exercice d'impact (sauts) : évité quand on ménage les genoux */
  impact?: boolean
  /** Exercice poly-articulaire : placé en début de séance */
  compound?: boolean
  /** Séries × objectif par défaut pour le générateur */
  plan?: [number, string]
  /** Utilisable dans un circuit HIIT */
  hiit?: boolean
}

const e = (
  id: number,
  name: string,
  muscle: string,
  kind: ExerciseKind,
  equipment: Equipment[],
  demo: string | undefined,
  opts: Partial<Pick<CatalogEntry, 'gen' | 'impact' | 'compound' | 'plan' | 'hiit'>> = {},
): CatalogEntry => ({ id, name, muscle, kind, equipment, demo, gen: true, ...opts })

export const CATALOG: CatalogEntry[] = [
  // ——— Programme ———
  e(1, 'Pompes sur poignées', 'Pectoraux', 'reps', ['poignees'], 'Pushups', { compound: true, plan: [4, 'max'] }),
  e(2, 'Développé couché haltères', 'Pectoraux', 'weight', ['halteres', 'banc'], 'Dumbbell_Bench_Press', { compound: true, plan: [4, '12-15'] }),
  e(3, 'Développé militaire haltères', 'Épaules', 'weight', ['halteres'], 'Seated_Dumbbell_Press', { compound: true, plan: [3, '12-15'] }),
  e(4, 'Élévations latérales', 'Épaules', 'weight', ['halteres'], 'Side_Lateral_Raise', { plan: [3, '15-20'] }),
  e(5, 'Écarté couché haltères', 'Pectoraux', 'weight', ['halteres', 'banc'], 'Dumbbell_Flyes', { plan: [3, '15'] }),
  e(6, 'Extensions triceps au-dessus de la tête', 'Bras', 'weight', ['halteres'], 'Standing_Dumbbell_Triceps_Extension', { plan: [3, '15'] }),
  e(7, 'Dips sur le bench', 'Bras', 'reps', ['banc'], 'Bench_Dips', { plan: [3, 'max'] }),
  e(8, 'Planche', 'Abdos', 'time', [], 'Plank', { plan: [3, '45 s'] }),
  e(9, 'Planche latérale', 'Abdos', 'time', [], 'Side_Bridge', { plan: [2, '30 s/côté'] }),
  e(10, 'Mountain climbers', 'Abdos', 'time', [], 'Mountain_Climbers', { plan: [3, '30 s'], hiit: true }),
  e(11, 'Squats gobelet', 'Jambes', 'weight', ['halteres'], 'Goblet_Squat', { compound: true, plan: [4, '15'] }),
  e(12, 'Fentes bulgares', 'Jambes', 'weight', ['halteres', 'banc'], 'Split_Squat_with_Dumbbells', { compound: true, plan: [3, '12/jambe'] }),
  e(13, 'Step-ups sur bench', 'Jambes', 'weight', ['halteres', 'banc'], 'Dumbbell_Step_Ups', { compound: true, plan: [3, '12/jambe'] }),
  e(14, 'Wall sit (chaise)', 'Jambes', 'time', [], undefined, { plan: [3, '45-60 s'] }),
  e(15, 'Mollets debout', 'Jambes', 'weight', ['halteres'], 'Standing_Dumbbell_Calf_Raise', { plan: [4, '20'] }),
  e(16, 'HIIT', 'Cardio', 'time', [], undefined, { gen: false }),
  e(17, 'Tractions prise écartée', 'Dos', 'reps', ['traction'], 'Pullups', { compound: true, plan: [4, '6-10'] }),
  e(18, 'Tractions prise normale', 'Dos', 'reps', ['traction'], 'Pullups', { compound: true, plan: [3, '8-10'] }),
  e(19, 'Rowing haltère un bras', 'Dos', 'weight', ['halteres', 'banc'], 'One-Arm_Dumbbell_Row', { compound: true, plan: [4, '12/bras'] }),
  e(20, 'Rowing haltères buste penché', 'Dos', 'weight', ['halteres'], 'Bent_Over_Two-Dumbbell_Row', { compound: true, plan: [3, '15'] }),
  e(21, 'Curl biceps haltères', 'Bras', 'weight', ['halteres'], 'Dumbbell_Bicep_Curl', { plan: [3, '15'] }),
  e(22, 'Curl marteau', 'Bras', 'weight', ['halteres'], 'Hammer_Curls', { plan: [3, '15'] }),
  e(23, 'Oiseau / rear delt', 'Épaules', 'weight', ['halteres'], 'Seated_Bent-Over_Rear_Delt_Raise', { plan: [3, '15'] }),
  e(24, 'Relevés de jambes à la barre', 'Abdos', 'reps', ['traction'], 'Hanging_Leg_Raise', { plan: [3, '12'] }),
  e(25, 'Crunch', 'Abdos', 'reps', [], 'Crunches', { plan: [3, '20'] }),
  e(26, 'Gainage dynamique (bras alternés)', 'Abdos', 'time', [], 'Plank', { plan: [3, '40 s'] }),
  e(27, 'Soulevé de terre roumain haltères', 'Jambes', 'weight', ['halteres'], 'Stiff-Legged_Dumbbell_Deadlift', { compound: true, plan: [4, '15'] }),
  e(28, 'Hip thrust / pont fessier 1 jambe', 'Fessiers', 'weight', [], 'Single_Leg_Glute_Bridge', { plan: [3, '15-20'] }),
  e(29, 'Fentes marchées haltères', 'Jambes', 'weight', ['halteres'], 'Dumbbell_Lunges', { compound: true, plan: [3, '12/jambe'] }),
  e(30, 'Soulevé de terre une jambe', 'Fessiers', 'weight', ['halteres'], undefined, { compound: true, plan: [3, '10/jambe'] }),
  e(31, 'Pompes', 'Pectoraux', 'reps', [], 'Pushups', { compound: true, plan: [3, 'max'] }),
  e(32, 'Tractions (prises alternées)', 'Dos', 'reps', ['traction'], 'Pullups', { gen: false }),
  e(33, 'Gainage complet', 'Abdos', 'time', [], undefined, { gen: false }),
  e(34, 'Escalade', 'Autre', 'time', [], undefined, { gen: false }),
  e(35, 'Marche / rando', 'Cardio', 'cardio', [], undefined, { gen: false }),

  // ——— Variantes pour le générateur ———
  e(36, 'Développé incliné haltères', 'Pectoraux', 'weight', ['halteres', 'banc'], 'Incline_Dumbbell_Press', { compound: true, plan: [3, '12-15'] }),
  e(37, 'Pompes déclinées (pieds sur le banc)', 'Pectoraux', 'reps', ['banc'], 'Decline_Push-Up', { compound: true, plan: [3, 'max'] }),
  e(38, 'Pompes inclinées (mains sur le banc)', 'Pectoraux', 'reps', ['banc'], 'Incline_Push-Up', { compound: true, plan: [3, 'max'] }),
  e(39, 'Pompes larges', 'Pectoraux', 'reps', [], 'Push-Up_Wide', { compound: true, plan: [3, 'max'] }),
  e(40, 'Pompes serrées (triceps)', 'Bras', 'reps', [], 'Pushups_Close_and_Wide_Hand_Positions', { compound: true, plan: [3, 'max'] }),
  e(41, 'Floor press haltères (au sol)', 'Pectoraux', 'weight', ['halteres'], 'Dumbbell_Floor_Press', { compound: true, plan: [3, '15'] }),
  e(42, 'Pull-over haltère', 'Pectoraux', 'weight', ['halteres', 'banc'], 'Bent-Arm_Dumbbell_Pullover', { plan: [3, '15'] }),
  e(43, 'Développé Arnold', 'Épaules', 'weight', ['halteres'], 'Arnold_Dumbbell_Press', { compound: true, plan: [3, '12-15'] }),
  e(44, 'Élévations frontales', 'Épaules', 'weight', ['halteres'], 'Front_Dumbbell_Raise', { plan: [3, '15'] }),
  e(45, 'Rowing menton haltères', 'Épaules', 'weight', ['halteres'], 'Standing_Dumbbell_Upright_Row', { plan: [3, '15'] }),
  e(46, 'Shrugs haltères (trapèzes)', 'Dos', 'weight', ['halteres'], 'Dumbbell_Shrug', { plan: [3, '20'] }),
  e(47, 'Tractions supination (chin-up)', 'Dos', 'reps', ['traction'], 'Chin-Up', { compound: true, plan: [3, '6-10'] }),
  e(48, 'Superman (lombaires)', 'Dos', 'reps', [], 'Superman', { plan: [3, '15'] }),
  e(49, 'Curl concentré', 'Bras', 'weight', ['halteres'], 'Concentration_Curls', { plan: [3, '12/bras'] }),
  e(50, 'Curl incliné sur banc', 'Bras', 'weight', ['halteres', 'banc'], 'Alternate_Incline_Dumbbell_Curl', { plan: [3, '12-15'] }),
  e(51, 'Kickback triceps', 'Bras', 'weight', ['halteres'], 'Tricep_Dumbbell_Kickback', { plan: [3, '15/bras'] }),
  e(52, 'Extension triceps assis (2 mains)', 'Bras', 'weight', ['halteres'], 'Seated_Triceps_Press', { plan: [3, '15'] }),
  e(53, 'Squat haltères', 'Jambes', 'weight', ['halteres'], 'Dumbbell_Squat', { compound: true, plan: [4, '15'] }),
  e(54, 'Squat assis sur banc (box squat)', 'Jambes', 'weight', ['halteres', 'banc'], 'Dumbbell_Squat_To_A_Bench', { compound: true, plan: [3, '15'] }),
  e(55, 'Fentes arrière haltères', 'Jambes', 'weight', ['halteres'], 'Dumbbell_Rear_Lunge', { compound: true, plan: [3, '12/jambe'] }),
  e(56, 'Fentes latérales', 'Jambes', 'weight', ['halteres'], undefined, { compound: true, plan: [3, '10/côté'] }),
  e(57, 'Squat sumo haltère', 'Fessiers', 'weight', ['halteres'], 'Plie_Dumbbell_Squat', { compound: true, plan: [3, '15'] }),
  e(58, 'Pont fessier', 'Fessiers', 'weight', [], 'Butt_Lift_Bridge', { plan: [3, '20'] }),
  e(59, 'Kickback fessier (à quatre pattes)', 'Fessiers', 'reps', [], 'Glute_Kickback', { plan: [3, '15/jambe'] }),
  e(60, 'Mollets assis 1 jambe', 'Jambes', 'weight', ['halteres', 'banc'], 'Dumbbell_Seated_One-Leg_Calf_Raise', { plan: [3, '20/jambe'] }),
  e(61, 'Squat sauté', 'Jambes', 'reps', [], 'Freehand_Jump_Squat', { impact: true, plan: [3, '12'], hiit: true }),
  e(62, 'Relevés de jambes sur banc', 'Abdos', 'reps', ['banc'], 'Flat_Bench_Lying_Leg_Raise', { plan: [3, '15'] }),
  e(63, 'Crunch inversé', 'Abdos', 'reps', [], 'Reverse_Crunch', { plan: [3, '15'] }),
  e(64, 'Russian twist', 'Abdos', 'reps', [], 'Russian_Twist', { plan: [3, '20'] }),
  e(65, 'Crunch bicyclette', 'Abdos', 'reps', [], 'Air_Bike', { plan: [3, '20'] }),
  e(66, 'Dead bug', 'Abdos', 'reps', [], 'Dead_Bug', { plan: [3, '12/côté'] }),
  e(67, 'Ciseaux', 'Abdos', 'time', [], 'Scissor_Kick', { plan: [3, '30 s'] }),
  e(68, 'Hollow hold', 'Abdos', 'time', [], undefined, { plan: [3, '30 s'] }),
  e(69, 'Burpees sans saut', 'Cardio', 'time', [], undefined, { plan: [4, '30 s'], hiit: true }),
  e(70, 'Jumping jacks', 'Cardio', 'time', [], undefined, { impact: true, plan: [4, '30 s'], hiit: true }),
  e(71, 'High knees (montées de genoux)', 'Cardio', 'time', [], undefined, { impact: true, plan: [4, '30 s'], hiit: true }),

  // ——— Circuits HIIT ———
  e(72, 'Squats rapides (poids du corps)', 'Cardio', 'time', [], 'Bodyweight_Squat', { gen: false, hiit: true, plan: [3, '30 s'] }),
  e(73, 'Fentes sautées', 'Cardio', 'time', [], 'Scissors_Jump', { gen: false, hiit: true, impact: true, plan: [3, '30 s'] }),
  e(74, 'Pompes explosives', 'Cardio', 'time', [], 'Plyo_Push-up', { gen: false, hiit: true, plan: [3, '30 s'] }),
  e(75, 'Planche jacks (gainage sauté)', 'Cardio', 'time', [], undefined, { gen: false, hiit: true, plan: [3, '30 s'] }),
  e(76, 'Planche dynamique (fesses en l’air)', 'Abdos', 'time', [], 'Butt-Ups', { hiit: true, plan: [3, '30 s'] }),
]

export const CATALOG_BY_ID = new Map(CATALOG.map((c) => [c.id, c]))

/** Lien de recherche YouTube pour voir une vraie vidéo de l'exercice. */
export function videoSearchUrl(name: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercice démonstration`)}`
}
