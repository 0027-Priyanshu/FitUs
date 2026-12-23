export type UnitSystem = 'METRIC' | 'IMPERIAL'
export type ThemeMode = 'dark' | 'light'

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Arms'
  | 'Legs'
  | 'Core'
  | 'Full Body'

export type ExerciseCategory = 'Strength' | 'Cardio' | 'Mobility' | 'Calisthenics'
export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced'
export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Machine'
  | 'Cable'
  | 'Bodyweight'
  | 'Kettlebell'

export interface Exercise {
  id: string
  name: string
  category: ExerciseCategory
  primaryMuscle: MuscleGroup
  secondaryMuscles: MuscleGroup[]
  equipment: EquipmentType
  difficulty: DifficultyLevel
  movementPattern: string
  repRange: string
  estimatedCaloriesPerMin: number
  instructions: string[]
  tips: string
  personalBestKg?: number
}

export type SetType = 'WARMUP' | 'WORKING' | 'DROPSET' | 'FAILURE'

export interface WorkoutSetLog {
  id: string
  setOrder: number
  setType: SetType
  weightKg: number
  reps: number
  rpe?: number
  restSeconds: number
  completed: boolean
  previousHint?: string
}

export interface PlannedExercise {
  exerciseId: string
  targetSets: number
  targetReps: string
  targetWeightKg: number
  restSeconds: number
  notes?: string
}

export interface WorkoutPlan {
  id: string
  name: string
  description: string
  focus: string
  difficulty: DifficultyLevel
  durationMin: number
  estimatedCalories: number
  scheduledDays: string[] // ['Mon', 'Wed', 'Fri']
  exercises: PlannedExercise[]
  isActive?: boolean
}

export interface WorkoutHistoryItem {
  id: string
  title: string
  dateLabel: string
  durationMin: number
  totalVolumeKg: number
  estimatedCalories: number
  setsCompleted: number
  prsHit: number
  muscles: MuscleGroup[]
}

export type AchievementTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM'
export type AchievementCategory =
  | 'STREAK'
  | 'WORKOUTS'
  | 'CALORIES'
  | 'STRENGTH'
  | 'CONSISTENCY'
  | 'NUTRITION'

export interface Achievement {
  id: string
  code: string
  title: string
  description: string
  category: AchievementCategory
  tier: AchievementTier
  badgeShape: 'hexagon' | 'shield'
  accent: 'lime' | 'purple' | 'emerald' | 'amber' | 'dual'
  centerLabel: string
  progress: number
  target: number
  unit: string
  xpReward: number
  unlocked: boolean
  unlockedAt?: string
  featured?: boolean
}

export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK'

export interface FoodItem {
  id: string
  name: string
  region: 'INDIAN' | 'GLOBAL'
  isVegetarian: boolean
  servingLabel: string
  servingGrams: number
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  sourceNote: string
}

export interface MealEntry {
  id: string
  mealType: MealType
  foodId: string
  foodName: string
  servings: number
  grams: number
  calories: number
  protein: number
  carbs: number
  fat: number
  loggedTime: string
}

export interface UserProfile {
  name: string
  email: string
  handle: string
  age: number
  gender: 'Male' | 'Female' | 'Other' | 'Prefer not to say'
  heightCm: number
  currentWeightKg: number
  targetWeightKg: number
  experienceLevel: DifficultyLevel
  primaryGoal: string
  workoutEnvironment: 'Commercial Gym' | 'Home Gym' | 'Bodyweight / Outdoor'
  weeklyWorkoutTarget: number
  unitSystem: UnitSystem
  timezone: string
  theme: ThemeMode
  level: number
  totalXp: number
  nextLevelXp: number
  dailyStreakCurrent: number
  dailyStreakLongest: number
  weeklyStreakCurrent: number
  weeklyStreakLongest: number
  dailyCalorieTarget: number
  proteinTargetG: number
  carbsTargetG: number
  fatTargetG: number
  waterTargetMl: number
  joinDate: string
  notifications: {
    workoutReminders: boolean
    streakAlerts: boolean
    achievementUnlocks: boolean
    weeklySummary: boolean
  }
}

export interface NotificationItem {
  id: string
  title: string
  body: string
  timeLabel: string
  type: 'ACHIEVEMENT' | 'STREAK' | 'PR' | 'SYSTEM'
  read: boolean
}
