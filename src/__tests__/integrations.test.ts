import { describe, expect, it } from 'vitest'
import { createDemoState, DEFAULT_HOURS_BY_DAY_TYPE, DEFAULT_SUBJECTS } from '../data/demoData'
import { generateScheduleIcs } from '../engine/icsExport'
import {
  createSimulatedIncomingAssignment,
  parseThaiAssignmentText,
  syncClassroomAssignments,
} from '../engine/integrations'
import { computeOptimalSchedule } from '../engine/scheduler'
import { addDays } from '../utils/date'

const START = '2026-11-30'

describe('Mock Integrations & Thai Assignment Parser', () => {
  it('syncs new Google Classroom assignments without creating duplicates', () => {
    const demo = createDemoState(START)
    const enabledCourses = demo.integrations.classroom.courses.map((c) => c.id)

    const firstPull = syncClassroomAssignments(demo.tasks, enabledCourses, START)
    expect(firstPull.length).toBeGreaterThan(0)
    expect(firstPull.every((t) => t.source === 'classroom')).toBe(true)

    // Second sync with already imported tasks must return 0 duplicates
    const secondPull = syncClassroomAssignments([...demo.tasks, ...firstPull], enabledCourses, START)
    expect(secondPull).toHaveLength(0)
  })

  it('creates realistic simulated incoming Classroom assignment with unique externalId', () => {
    const demo = createDemoState(START)
    const incoming = createSimulatedIncomingAssignment(demo.tasks, START)

    expect(incoming.source).toBe('classroom')
    expect(incoming.completed).toBe(false)
    expect(incoming.title.length).toBeGreaterThan(5)
    expect(incoming.externalId).toBeTruthy()
  })

  it('parses Thai teacher email/announcement into structured subject, dueDate, duration, and difficulty', () => {
    const parsed = parseThaiAssignmentText(
      'แจ้งนักเรียนส่งรายงานแล็บฟิสิกส์เรื่องคลื่น อีก 3 วัน ใช้เวลา 2 ชม. ยากมาก คะแนนเยอะ',
      DEFAULT_SUBJECTS,
      START,
    )

    expect(parsed.subjectId).toBe('physics')
    expect(parsed.dueDate).toBe(addDays(START, 3))
    expect(parsed.estimatedMinutes).toBe(120)
    expect(parsed.difficulty).toBe(3)
    expect(parsed.importance).toBe(3)
    expect(parsed.confidence).toBe('high')
  })

  it('parses relative Thai due dates like พรุ่งนี้ and minutes cleanly', () => {
    const parsed = parseThaiAssignmentText(
      'ใบงานดุลสมการเคมี พรุ่งนี้ 45 นาที ง่ายๆ',
      DEFAULT_SUBJECTS,
      START,
    )

    expect(parsed.subjectId).toBe('chemistry')
    expect(parsed.dueDate).toBe(addDays(START, 1))
    expect(parsed.estimatedMinutes).toBe(45)
    expect(parsed.difficulty).toBe(1)
  })

  it('exports a valid RFC 5545 .ics calendar containing scheduled study blocks', () => {
    const demo = createDemoState(START)
    const schedule = computeOptimalSchedule({
      tasks: demo.tasks,
      subjects: demo.subjects,
      dayConfigs: demo.dayConfigs,
      defaultHoursByDayType: DEFAULT_HOURS_BY_DAY_TYPE,
      strategy: 'balanced',
      startDate: START,
    })

    const ics = generateScheduleIcs(schedule, demo.tasks, demo.subjects)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('END:VCALENDAR')
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('SUMMARY:')
    expect(ics).toContain('DTSTART:')
    expect(ics).toContain('DTEND:')
  })
})
