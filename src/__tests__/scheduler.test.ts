import { describe, expect, it } from 'vitest'
import { DEFAULT_HOURS_BY_DAY_TYPE, DEFAULT_SUBJECTS } from '../data/demoData'
import { computeOptimalSchedule } from '../engine/scheduler'
import type { DayConfig, Task } from '../types'
import { addDays } from '../utils/date'

const START = '2026-11-30' // Monday

function makeTask(overrides: Partial<Task> & { id: string; title: string }): Task {
  return {
    subjectId: 'math',
    dueDate: addDays(START, 3),
    estimatedMinutes: 60,
    difficulty: 2,
    importance: 2,
    completed: false,
    source: 'manual',
    createdAt: '2026-11-30T08:00:00.000Z',
    ...overrides,
  }
}

describe('Optimal Scheduling Algorithm (computeOptimalSchedule)', () => {
  it('excludes completed tasks and schedules only incomplete tasks', () => {
    const tasks = [
      makeTask({ id: 't1', title: 'งานที่ยังไม่เสร็จ', completed: false, estimatedMinutes: 45 }),
      makeTask({ id: 't2', title: 'งานที่เสร็จแล้ว', completed: true, estimatedMinutes: 90 }),
    ]

    const result = computeOptimalSchedule({
      tasks,
      subjects: DEFAULT_SUBJECTS,
      dayConfigs: {},
      defaultHoursByDayType: DEFAULT_HOURS_BY_DAY_TYPE,
      strategy: 'balanced',
      startDate: START,
    })

    expect(result.metrics.totalIncompleteTasks).toBe(1)
    expect(result.allBlocks.every((b) => b.taskId === 't1')).toBe(true)
    expect(result.metrics.totalScheduledMinutes).toBe(45)
    expect(result.metrics.onTimeRate).toBe(100)
  })

  it('respects zero-capacity busy days and moves tasks to other available days', () => {
    const tasks = [
      makeTask({
        id: 't-urgent',
        title: 'แบบฝึกหัดฟิสิกส์',
        subjectId: 'physics',
        dueDate: addDays(START, 2),
        estimatedMinutes: 60,
      }),
    ]

    const dayConfigs: Record<string, DayConfig> = {
      [START]: { date: START, dayType: 'busy', availableHours: 0, note: 'ไปทัศนศึกษาทั้งวัน' },
    }

    const result = computeOptimalSchedule({
      tasks,
      subjects: DEFAULT_SUBJECTS,
      dayConfigs,
      defaultHoursByDayType: DEFAULT_HOURS_BY_DAY_TYPE,
      strategy: 'balanced',
      startDate: START,
    })

    expect(result.dayMap[START].blocks).toHaveLength(0)
    expect(result.dayMap[START].loadStatus).toBe('off')
    expect(result.allBlocks).toHaveLength(1)
    expect(result.allBlocks[0].date).not.toBe(START)
    expect(result.metrics.onTimeRate).toBe(100)
  })

  it('chunks large multi-hour tasks across multiple days in chronological order', () => {
    const tasks = [
      makeTask({
        id: 't-big',
        title: 'โครงงานวิทยาการคำนวณ',
        subjectId: 'computer',
        dueDate: addDays(START, 5),
        estimatedMinutes: 180,
        difficulty: 3,
        importance: 3,
      }),
    ]

    const result = computeOptimalSchedule({
      tasks,
      subjects: DEFAULT_SUBJECTS,
      dayConfigs: {},
      defaultHoursByDayType: DEFAULT_HOURS_BY_DAY_TYPE,
      strategy: 'balanced',
      startDate: START,
    })

    const taskBlocks = result.allBlocks.filter((b) => b.taskId === 't-big')
    expect(taskBlocks.length).toBeGreaterThanOrEqual(2)
    expect(taskBlocks.reduce((s, b) => s + b.durationMinutes, 0)).toBe(180)

    // Verify chunk indices are 1..N in strictly chronological date order
    for (let i = 0; i < taskBlocks.length; i++) {
      expect(taskBlocks[i].chunkIndex).toBe(i + 1)
      expect(taskBlocks[i].totalChunks).toBe(taskBlocks.length)
      if (i > 0) {
        expect(taskBlocks[i].date >= taskBlocks[i - 1].date).toBe(true)
      }
    }
  })

  it('produces genuinely different prioritization for quick-wins vs eat-the-frog strategies', () => {
    const tasks = [
      makeTask({
        id: 't-quick',
        title: 'อ่านวรรณคดีสั้นๆ',
        subjectId: 'thai',
        dueDate: addDays(START, 4),
        estimatedMinutes: 25,
        difficulty: 1,
        importance: 1,
      }),
      makeTask({
        id: 't-frog',
        title: 'รายงานแล็บฟิสิกส์สุดโหด',
        subjectId: 'physics',
        dueDate: addDays(START, 4),
        estimatedMinutes: 150,
        difficulty: 3,
        importance: 3,
      }),
    ]

    // Tight capacity on day 0 (60 min) so strategy decides which task starts on Today!
    const dayConfigs: Record<string, DayConfig> = {
      [START]: { date: START, dayType: 'school', availableHours: 1.0 },
    }

    const quickWinsRes = computeOptimalSchedule({
      tasks,
      subjects: DEFAULT_SUBJECTS,
      dayConfigs,
      defaultHoursByDayType: DEFAULT_HOURS_BY_DAY_TYPE,
      strategy: 'quick-wins',
      startDate: START,
    })

    const frogRes = computeOptimalSchedule({
      tasks,
      subjects: DEFAULT_SUBJECTS,
      dayConfigs,
      defaultHoursByDayType: DEFAULT_HOURS_BY_DAY_TYPE,
      strategy: 'eat-the-frog',
      startDate: START,
    })

    const todayQuickIds = quickWinsRes.dayMap[START].blocks.map((b) => b.taskId)
    const todayFrogIds = frogRes.dayMap[START].blocks.map((b) => b.taskId)

    expect(todayQuickIds[0]).toBe('t-quick')
    expect(todayFrogIds[0]).toBe('t-frog')
  })

  it('detects overload and raises actionable Thai alerts when workload exceeds capacity before due date', () => {
    const tasks = [
      makeTask({
        id: 't-huge',
        title: 'โครงงานคณิตศาสตร์ระดับประเทศ',
        subjectId: 'math',
        dueDate: addDays(START, 1),
        estimatedMinutes: 360, // 6 hours needed in 2 days
        difficulty: 3,
        importance: 3,
      }),
    ]

    const dayConfigs: Record<string, DayConfig> = {
      [START]: { date: START, dayType: 'busy', availableHours: 1.0 },
      [addDays(START, 1)]: { date: addDays(START, 1), dayType: 'busy', availableHours: 1.0 },
    }

    const result = computeOptimalSchedule({
      tasks,
      subjects: DEFAULT_SUBJECTS,
      dayConfigs,
      defaultHoursByDayType: DEFAULT_HOURS_BY_DAY_TYPE,
      strategy: 'balanced',
      startDate: START,
    })

    expect(result.unscheduledTaskIds).toContain('t-huge')
    expect(result.alerts.some((a) => a.taskId === 't-huge')).toBe(true)
    expect(result.metrics.onTimeRate).toBeLessThan(100)
  })

  it('prioritizes overdue tasks immediately for recovery and attaches explainability metadata', () => {
    const tasks = [
      makeTask({
        id: 't-late',
        title: 'ใบงานเคมีค้างส่ง',
        subjectId: 'chemistry',
        dueDate: addDays(START, -1),
        estimatedMinutes: 40,
      }),
      makeTask({
        id: 't-future',
        title: 'งานอนาคต',
        subjectId: 'social',
        dueDate: addDays(START, 5),
        estimatedMinutes: 40,
      }),
    ]

    const result = computeOptimalSchedule({
      tasks,
      subjects: DEFAULT_SUBJECTS,
      dayConfigs: {},
      defaultHoursByDayType: DEFAULT_HOURS_BY_DAY_TYPE,
      strategy: 'balanced',
      startDate: START,
    })

    const todayFirst = result.dayMap[START].blocks[0]
    expect(todayFirst.taskId).toBe('t-late')
    expect(todayFirst.isOverdueRecovery).toBe(true)
    expect(todayFirst.reasonTitle).toContain('เลยกำหนด')
    expect(todayFirst.scoreBreakdown.urgency).toBe(100)
    expect(result.alerts.some((a) => a.id === 'alert-overdue')).toBe(true)
  })
})
