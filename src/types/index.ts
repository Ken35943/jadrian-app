export type TaskSource = 'manual' | 'classroom' | 'gmail' | 'calendar'

export type DifficultyLevel = 1 | 2 | 3 // 1 = ง่าย, 2 = ปานกลาง, 3 = ยาก

export type ImportanceLevel = 1 | 2 | 3 // 1 = ทั่วไป, 2 = สำคัญ, 3 = คะแนนสูงมาก

export type DayType = 'school' | 'holiday' | 'busy' | 'free'

export type SchedulingStrategy = 'balanced' | 'quick-wins' | 'eat-the-frog'

export type AppTab = 'today' | 'tasks' | 'calendar' | 'integrations'

export type ThemeMode = 'light' | 'dark'

export interface Subject {
  id: string
  name: string
  shortName: string
  color: string // Vibrant stationery ink color
  softBg: string // Light tint background
  darkSoftBg: string // Dark tint background
  emoji: string
  teacher?: string
}

export interface Task {
  id: string
  title: string
  subjectId: string
  dueDate: string // YYYY-MM-DD
  estimatedMinutes: number
  completedMinutes?: number
  difficulty: DifficultyLevel
  importance: ImportanceLevel
  completed: boolean
  completedAt?: string // ISO string
  source: TaskSource
  externalId?: string // Deduplication key for Classroom/Gmail sync
  notes?: string
  createdAt: string // ISO string
}

export interface DayConfig {
  date: string // YYYY-MM-DD
  dayType: DayType
  availableHours: number
  note?: string
  fromCalendarEvent?: boolean
}

export interface ScoreBreakdown {
  urgency: number
  impact: number
  slack: number
  strategyBonus: number
  total: number
}

export interface ScheduleBlock {
  id: string
  taskId: string
  subjectId: string
  date: string // YYYY-MM-DD
  durationMinutes: number
  chunkIndex: number // 1-based
  totalChunks: number
  priorityScore: number
  isLateRisk: boolean
  isOverdueRecovery: boolean
  reasonTitle: string
  reasonDetail: string
  scoreBreakdown: ScoreBreakdown
}

export interface DayScheduleSummary {
  date: string
  dayType: DayType
  note?: string
  capacityMinutes: number
  scheduledMinutes: number
  utilization: number // 0..1+
  loadStatus: 'chill' | 'optimal' | 'tight' | 'overload' | 'off'
  blocks: ScheduleBlock[]
  dueTasks: Task[]
}

export interface OverloadAlert {
  id: string
  severity: 'warning' | 'critical'
  taskId?: string
  title: string
  message: string
  suggestion: string
}

export interface ScheduleMetrics {
  balanceScore: number // 0..100
  onTimeRate: number // 0..100
  totalIncompleteTasks: number
  totalRemainingMinutes: number
  totalScheduledMinutes: number
  unscheduledMinutes: number
  overloadDaysCount: number
}

export interface ScheduleResult {
  strategy: SchedulingStrategy
  startDate: string
  days: DayScheduleSummary[]
  dayMap: Record<string, DayScheduleSummary>
  allBlocks: ScheduleBlock[]
  unscheduledTaskIds: string[]
  alerts: OverloadAlert[]
  metrics: ScheduleMetrics
}

export interface ClassroomCourse {
  id: string
  name: string
  subjectId: string
  teacher: string
  enabled: boolean
  assignmentCount: number
}

export interface MockGmailMessage {
  id: string
  from: string
  senderName: string
  subject: string
  snippet: string
  receivedLabel: string
  detectedSubjectId: string
  detectedTitle: string
  detectedDueOffsetDays: number
  detectedMinutes: number
  detectedDifficulty: DifficultyLevel
  detectedImportance: ImportanceLevel
  imported: boolean
}

export interface MockCalendarEvent {
  id: string
  title: string
  dateOffsetDays: number
  dayType: DayType
  suggestedHours: number
  location?: string
  imported: boolean
}

export interface IntegrationConnection {
  connected: boolean
  accountEmail: string
  lastSyncedAt: string | null
  syncedCount: number
}

export interface IntegrationsState {
  classroom: IntegrationConnection & {
    courses: ClassroomCourse[]
  }
  gmail: IntegrationConnection & {
    messages: MockGmailMessage[]
  }
  calendar: IntegrationConnection & {
    events: MockCalendarEvent[]
    pushedBlocksCount: number
  }
}

export interface GamificationState {
  streakDays: number
  lastActiveDate: string
  completedTodayCount: number
  completedDates: string[] // YYYY-MM-DD history for 7-day dots
  soundEnabled: boolean
}

export interface AppState {
  version: number
  theme: ThemeMode
  strategy: SchedulingStrategy
  subjects: Subject[]
  tasks: Task[]
  dayConfigs: Record<string, DayConfig>
  defaultHoursByDayType: Record<DayType, number>
  integrations: IntegrationsState
  gamification: GamificationState
}
