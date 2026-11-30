const THAI_WEEKDAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'] as const
const THAI_WEEKDAYS_FULL = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
] as const

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
] as const

export function toDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getTodayKey(): string {
  return toDateKey(new Date())
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(key: string, offset: number): string {
  const dt = parseDateKey(key)
  dt.setDate(dt.getDate() + offset)
  return toDateKey(dt)
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey)
  const b = parseDateKey(toKey)
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((utcB - utcA) / 86_400_000)
}

export function isWeekendKey(key: string): boolean {
  const day = parseDateKey(key).getDay()
  return day === 0 || day === 6
}

export function formatThaiDateShort(key: string): string {
  const dt = parseDateKey(key)
  return `${dt.getDate()} ${THAI_MONTHS_SHORT[dt.getMonth()]}`
}

export function formatThaiDateFull(key: string): string {
  const dt = parseDateKey(key)
  const beYear = dt.getFullYear() + 543
  return `${THAI_WEEKDAYS_FULL[dt.getDay()]}ที่ ${dt.getDate()} ${THAI_MONTHS_FULL[dt.getMonth()]} ${beYear}`
}

export function formatThaiMonthYear(year: number, monthIndex: number): string {
  return `${THAI_MONTHS_FULL[monthIndex]} ${year + 543}`
}

export function getThaiWeekdayShort(key: string): string {
  return THAI_WEEKDAYS_SHORT[parseDateKey(key).getDay()]
}

export function formatRelativeDue(dueDate: string, todayKey: string): {
  label: string
  tone: 'overdue' | 'today' | 'soon' | 'normal'
} {
  const delta = diffDays(todayKey, dueDate)
  if (delta < 0) {
    return { label: `เลยกำหนด ${Math.abs(delta)} วัน`, tone: 'overdue' }
  }
  if (delta === 0) {
    return { label: 'ส่งวันนี้!', tone: 'today' }
  }
  if (delta === 1) {
    return { label: 'ส่งพรุ่งนี้', tone: 'soon' }
  }
  if (delta <= 3) {
    return { label: `อีก ${delta} วัน`, tone: 'soon' }
  }
  return { label: `อีก ${delta} วัน (${formatThaiDateShort(dueDate)})`, tone: 'normal' }
}

export function formatDurationThai(minutes: number): string {
  if (minutes <= 0) return '0 นาที'
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hrs === 0) return `${mins} นาที`
  if (mins === 0) return `${hrs} ชม.`
  return `${hrs} ชม. ${mins} นาที`
}

export function getMonthCalendarCells(year: number, monthIndex: number): Array<{
  dateKey: string
  dayNumber: number
  inCurrentMonth: boolean
}> {
  const firstDay = new Date(year, monthIndex, 1)
  const startWeekday = firstDay.getDay() // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()

  const cells: Array<{ dateKey: string; dayNumber: number; inCurrentMonth: boolean }> = []

  // Leading days from previous month
  for (let i = startWeekday - 1; i >= 0; i--) {
    const dt = new Date(year, monthIndex, -i)
    cells.push({
      dateKey: toDateKey(dt),
      dayNumber: dt.getDate(),
      inCurrentMonth: false,
    })
  }

  // Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(year, monthIndex, day)
    cells.push({
      dateKey: toDateKey(dt),
      dayNumber: day,
      inCurrentMonth: true,
    })
  }

  // Trailing days to fill full weeks (35 or 42 cells)
  const totalCells = cells.length <= 35 ? 35 : 42
  let nextDay = 1
  while (cells.length < totalCells) {
    const dt = new Date(year, monthIndex + 1, nextDay++)
    cells.push({
      dateKey: toDateKey(dt),
      dayNumber: dt.getDate(),
      inCurrentMonth: false,
    })
  }

  return cells
}

export { THAI_WEEKDAYS_SHORT, THAI_MONTHS_SHORT, THAI_MONTHS_FULL }
