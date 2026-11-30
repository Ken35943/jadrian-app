import type { ScheduleResult, Subject, Task } from '../types'
import { formatDurationThai } from '../utils/date'

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

function formatIcsDateTimeLocal(dateKey: string, hour: number, minute: number): string {
  const compactDate = dateKey.replace(/-/g, '')
  const hh = String(hour).padStart(2, '0')
  const mm = String(minute).padStart(2, '0')
  return `${compactDate}T${hh}${mm}00`
}

/**
 * Generates a valid RFC 5545 .ics iCalendar file containing all scheduled JadRian study blocks.
 * School days start at 17:30 (after school); holidays/free days start at 10:00.
 */
export function generateScheduleIcs(
  schedule: ScheduleResult,
  tasks: Task[],
  subjects: Subject[],
): string {
  const taskMap = new Map(tasks.map((t) => [t.id, t]))
  const subjectMap = new Map(subjects.map((s) => [s.id, s]))
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JadRian//Smart Thai Student Planner//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:ตารางทำการบ้าน จัดเรียน (JadRian)',
  ]

  for (const day of schedule.days) {
    if (day.blocks.length === 0) continue

    // Pick natural study start hour based on Day Type
    let cursorMinutes =
      day.dayType === 'holiday' || day.dayType === 'free'
        ? 10 * 60 // 10:00
        : day.dayType === 'busy'
          ? 20 * 60 // 20:00 after activities
          : 17 * 60 + 30 // 17:30 after school

    for (const block of day.blocks) {
      const task = taskMap.get(block.taskId)
      if (!task) continue
      const subject = subjectMap.get(block.subjectId)

      const startHour = Math.floor(cursorMinutes / 60) % 24
      const startMin = cursorMinutes % 60
      const endTotal = cursorMinutes + block.durationMinutes
      const endHour = Math.floor(endTotal / 60) % 24
      const endMin = endTotal % 60

      const chunkSuffix =
        block.totalChunks > 1 ? ` (ตอนที่ ${block.chunkIndex}/${block.totalChunks})` : ''
      const summary = `[${subject?.shortName ?? 'งาน'}] ${task.title}${chunkSuffix}`
      const description = [
        `วิชา: ${subject?.name ?? '-'}`,
        `ระยะเวลา: ${formatDurationThai(block.durationMinutes)}`,
        `กำหนดส่ง: ${task.dueDate}`,
        `เหตุผลจากอัลกอริทึม: ${block.reasonTitle} — ${block.reasonDetail}`,
        task.notes ? `หมายเหตุ: ${task.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n')

      lines.push('BEGIN:VEVENT')
      lines.push(`UID:${block.id}@jadrian.app`)
      lines.push(`DTSTAMP:${nowStamp}`)
      lines.push(`DTSTART:${formatIcsDateTimeLocal(day.date, startHour, startMin)}`)
      lines.push(`DTEND:${formatIcsDateTimeLocal(day.date, endHour, endMin)}`)
      lines.push(`SUMMARY:${escapeIcsText(summary)}`)
      lines.push(`DESCRIPTION:${escapeIcsText(description)}`)
      lines.push('END:VEVENT')

      // 10-minute breather break between study blocks
      cursorMinutes = endTotal + 10
    }
  }

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

export function downloadIcsFile(content: string, filename = 'jadrian-study-plan.ics'): void {
  if (typeof window === 'undefined') return
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
