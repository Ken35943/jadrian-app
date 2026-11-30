import type { DifficultyLevel, ImportanceLevel, Subject, Task } from '../types'
import { addDays, getTodayKey } from '../utils/date'

export interface SimulatedClassroomAssignment {
  externalId: string
  courseId: string
  subjectId: string
  title: string
  dueOffsetDays: number
  estimatedMinutes: number
  difficulty: DifficultyLevel
  importance: ImportanceLevel
  notes: string
}

export const CLASSROOM_ASSIGNMENT_FEED: SimulatedClassroomAssignment[] = [
  {
    externalId: 'gc-math-01',
    courseId: 'c-math',
    subjectId: 'math',
    title: 'แบบฝึกหัดแคลคูลัส เรื่องอนุพันธ์ (ข้อ 1–15)',
    dueOffsetDays: 1,
    estimatedMinutes: 60,
    difficulty: 2,
    importance: 3,
    notes: 'แสดงวิธีทำละเอียดลงสมุดแล้วถ่ายรูปส่งใน Classroom',
  },
  {
    externalId: 'gc-phys-01',
    courseId: 'c-phys',
    subjectId: 'physics',
    title: 'รายงานแล็บฟิสิกส์: การเคลื่อนที่แบบฮาร์มอนิกอย่างง่าย',
    dueOffsetDays: 3,
    estimatedMinutes: 150,
    difficulty: 3,
    importance: 3,
    notes: 'ต้องพล็อตกราฟ วิเคราะห์ความคลาดเคลื่อน และสรุปผล 5 หน้า (คะแนนเก็บ 15%)',
  },
  {
    externalId: 'gc-chem-01',
    courseId: 'c-chem',
    subjectId: 'chemistry',
    title: 'ใบงานดุลสมการเคมี ชุดที่ 4',
    dueOffsetDays: 1,
    estimatedMinutes: 30,
    difficulty: 1,
    importance: 2,
    notes: 'ทำในใบงาน PDF แนบส่งก่อน 16:00 น.',
  },
  {
    externalId: 'gc-comp-01',
    courseId: 'c-comp',
    subjectId: 'computer',
    title: 'โครงงาน Python วิเคราะห์ข้อมูลสถิตินักเรียน',
    dueOffsetDays: 6,
    estimatedMinutes: 180,
    difficulty: 3,
    importance: 3,
    notes: 'ทำโค้ด + สไลด์นำเสนอ 8 สไลด์ (งานกลุ่ม รับผิดชอบส่วนกราฟและสรุป)',
  },
  // Extra assignments ready to be pulled when user clicks "ซิงก์ทันที"
  {
    externalId: 'gc-math-02',
    courseId: 'c-math',
    subjectId: 'math',
    title: 'โจทย์ท้าทายเมทริกซ์และการแก้ระบบสมการเชิงเส้น',
    dueOffsetDays: 4,
    estimatedMinutes: 75,
    difficulty: 3,
    importance: 2,
    notes: 'ซิงก์จาก Google Classroom · อ.สมชาย (เก็บคะแนนพิเศษ +5)',
  },
  {
    externalId: 'gc-bio-02',
    courseId: 'c-bio',
    subjectId: 'biology',
    title: 'วาดแผนภาพระบบหมุนเวียนเลือดของสัตว์มีกระดูกสันหลัง',
    dueOffsetDays: 5,
    estimatedMinutes: 60,
    difficulty: 2,
    importance: 2,
    notes: 'ซิงก์จาก Google Classroom · อ.ปิยพร (ส่งไฟล์สแกน PDF)',
  },
]

const LIVE_INCOMING_POOL: Omit<SimulatedClassroomAssignment, 'externalId'>[] = [
  {
    courseId: 'c-phys',
    subjectId: 'physics',
    title: 'แบบฝึกหัดคลื่นกลและการแทรกสอด (ด่วน!)',
    dueOffsetDays: 2,
    estimatedMinutes: 90,
    difficulty: 3,
    importance: 3,
    notes: 'งานใหม่จาก Google Classroom · อ.ณัฐพล เพิ่งโพสต์เมื่อสักครู่',
  },
  {
    courseId: 'c-chem',
    subjectId: 'chemistry',
    title: 'สรุปอัตราการเกิดปฏิกิริยาเคมีและปัจจัยเร่ง',
    dueOffsetDays: 3,
    estimatedMinutes: 60,
    difficulty: 2,
    importance: 2,
    notes: 'งานใหม่จาก Google Classroom · อ.กนกวรรณ',
  },
  {
    courseId: 'c-math',
    subjectId: 'math',
    title: 'แบบฝึกหัดฟังก์ชันเอกซ์โพเนนเชียลและลอการิทึม',
    dueOffsetDays: 2,
    estimatedMinutes: 50,
    difficulty: 2,
    importance: 3,
    notes: 'งานใหม่จาก Google Classroom · อ.สมชาย',
  },
  {
    courseId: 'c-comp',
    subjectId: 'computer',
    title: 'เขียนอัลกอริทึมจัดเรียงข้อมูล (Bubble & Merge Sort)',
    dueOffsetDays: 4,
    estimatedMinutes: 90,
    difficulty: 3,
    importance: 2,
    notes: 'งานใหม่จาก Google Classroom · อ.ธีรภัทร',
  },
]

export function syncClassroomAssignments(
  existingTasks: Task[],
  enabledCourseIds: string[],
  baseDateKey: string = getTodayKey(),
): Task[] {
  const existingExternalIds = new Set(existingTasks.map((t) => t.externalId).filter(Boolean))
  const enabledSet = new Set(enabledCourseIds)
  const nowIso = new Date().toISOString()

  const newTasks: Task[] = []
  for (const item of CLASSROOM_ASSIGNMENT_FEED) {
    if (!enabledSet.has(item.courseId)) continue
    if (existingExternalIds.has(item.externalId)) continue

    newTasks.push({
      id: `task-gc-${Date.now()}-${item.externalId}`,
      title: item.title,
      subjectId: item.subjectId,
      dueDate: addDays(baseDateKey, item.dueOffsetDays),
      estimatedMinutes: item.estimatedMinutes,
      difficulty: item.difficulty,
      importance: item.importance,
      completed: false,
      source: 'classroom',
      externalId: item.externalId,
      notes: item.notes,
      createdAt: nowIso,
    })
  }
  return newTasks
}

export function createSimulatedIncomingAssignment(
  existingTasks: Task[],
  baseDateKey: string = getTodayKey(),
): Task {
  const index = existingTasks.filter((t) => t.source === 'classroom').length % LIVE_INCOMING_POOL.length
  const template = LIVE_INCOMING_POOL[index]
  const stamp = Date.now()

  return {
    id: `task-live-${stamp}`,
    title: template.title,
    subjectId: template.subjectId,
    dueDate: addDays(baseDateKey, template.dueOffsetDays),
    estimatedMinutes: template.estimatedMinutes,
    difficulty: template.difficulty,
    importance: template.importance,
    completed: false,
    source: 'classroom',
    externalId: `gc-live-${stamp}`,
    notes: template.notes,
    createdAt: new Date().toISOString(),
  }
}

export interface ParsedThaiAssignment {
  title: string
  subjectId: string
  dueDate: string
  estimatedMinutes: number
  difficulty: DifficultyLevel
  importance: ImportanceLevel
  confidence: 'high' | 'medium'
}

const SUBJECT_KEYWORDS: Array<{ subjectId: string; keywords: string[] }> = [
  { subjectId: 'math', keywords: ['คณิต', 'แคลคูลัส', 'เมทริกซ์', 'สถิติ', 'เลข', 'math', 'สมการ'] },
  { subjectId: 'physics', keywords: ['ฟิสิกส์', 'คลื่น', 'ไฟฟ้า', 'แรง', 'ฮาร์มอนิก', 'physics', 'แล็บฟิสิกส์'] },
  { subjectId: 'chemistry', keywords: ['เคมี', 'ปฏิกิริยา', 'โมล', 'กรด', 'เบส', 'chemistry', 'ดุลสมการ'] },
  { subjectId: 'biology', keywords: ['ชีวะ', 'ชีววิทยา', 'เซลล์', 'ระบบหายใจ', 'พันธุกรรม', 'biology', 'กล้องจุลทรรศน์'] },
  { subjectId: 'english', keywords: ['อังกฤษ', 'english', 'essay', 'vocab', 'reading', 'grammar', 'speaking'] },
  { subjectId: 'thai', keywords: ['ภาษาไทย', 'วรรณคดี', 'เรียงความ', 'บทวิเคราะห์', 'อิเหนา', 'กลอน'] },
  { subjectId: 'social', keywords: ['สังคม', 'ประวัติศาสตร์', 'กฎหมาย', 'เศรษฐศาสตร์', 'อาเซียน', 'ภูมิศาสตร์'] },
  { subjectId: 'computer', keywords: ['คอม', 'python', 'โค้ด', 'โปรแกรม', 'อัลกอริทึม', 'วิทยาการคำนวณ', 'เว็บ'] },
]

/**
 * Smart Thai Email / Teacher Announcement Parser:
 * Extracts structured assignment metadata (subject, due date, duration, difficulty)
 * from pasted Gmail messages, LINE announcements, or Classroom notices.
 */
export function parseThaiAssignmentText(
  rawText: string,
  subjects: Subject[],
  baseDateKey: string = getTodayKey(),
): ParsedThaiAssignment {
  const cleaned = rawText.trim().replace(/\s+/g, ' ')
  const lower = cleaned.toLowerCase()

  // 1. Detect subject via weighted specificity scoring (handles compound terms like "ดุลสมการเคมี")
  let matchedSubjectId = subjects[0]?.id ?? 'math'
  let bestSubjectScore = 0

  for (const s of subjects) {
    let score = 0
    if (lower.includes(s.name.toLowerCase())) score += 20
    if (lower.includes(s.shortName.toLowerCase())) score += 14

    const kwEntry = SUBJECT_KEYWORDS.find((k) => k.subjectId === s.id)
    if (kwEntry) {
      for (const kw of kwEntry.keywords) {
        if (lower.includes(kw)) {
          score += kw.length >= 6 ? 10 : 6
        }
      }
    }

    if (score > bestSubjectScore) {
      bestSubjectScore = score
      matchedSubjectId = s.id
    }
  }
  const subjectDetected = bestSubjectScore > 0

  // 2. Detect due date offset
  let dueOffset = 2 // sensible default
  let dueDetected = false

  if (lower.includes('วันนี้')) {
    dueOffset = 0
    dueDetected = true
  } else if (lower.includes('พรุ่งนี้')) {
    dueOffset = 1
    dueDetected = true
  } else if (lower.includes('มะรืน')) {
    dueOffset = 2
    dueDetected = true
  } else if (lower.includes('สัปดาห์หน้า') || lower.includes('อาทิตย์หน้า')) {
    dueOffset = 7
    dueDetected = true
  } else {
    const inDaysMatch = cleaned.match(/(?:อีก|ภายใน)\s*(\d+)\s*วัน/)
    if (inDaysMatch) {
      dueOffset = Math.max(0, Math.min(30, Number(inDaysMatch[1])))
      dueDetected = true
    } else {
      const weekdayMap: Array<{ words: string[]; dayIdx: number }> = [
        { words: ['อาทิตย์นี้', 'วันอาทิตย์'], dayIdx: 0 },
        { words: ['จันทร์นี้', 'วันจันทร์'], dayIdx: 1 },
        { words: ['อังคารนี้', 'วันอังคาร'], dayIdx: 2 },
        { words: ['พุธนี้', 'วันพุธ'], dayIdx: 3 },
        { words: ['พฤหัสนี้', 'วันพฤหัส', 'พฤหัสบดี'], dayIdx: 4 },
        { words: ['ศุกร์นี้', 'วันศุกร์'], dayIdx: 5 },
        { words: ['เสาร์นี้', 'วันเสาร์'], dayIdx: 6 },
      ]
      const baseDate = new Date(`${baseDateKey}T12:00:00`)
      const currentWeekday = baseDate.getDay()
      for (const wd of weekdayMap) {
        if (wd.words.some((w) => cleaned.includes(w))) {
          let delta = (wd.dayIdx - currentWeekday + 7) % 7
          if (delta === 0) delta = 7
          dueOffset = delta
          dueDetected = true
          break
        }
      }
    }
  }

  // 3. Detect estimated duration
  let estimatedMinutes = 60
  const hourMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:ชม\.?|ชั่วโมง|hr|hours?)/i)
  const minMatch = cleaned.match(/(\d+)\s*(?:นาที|min|mins?)/i)
  if (hourMatch && minMatch) {
    estimatedMinutes = Math.round(Number(hourMatch[1]) * 60 + Number(minMatch[1]))
  } else if (hourMatch) {
    estimatedMinutes = Math.round(Number(hourMatch[1]) * 60)
  } else if (minMatch) {
    estimatedMinutes = Math.round(Number(minMatch[1]))
  } else if (lower.includes('โครงงาน') || lower.includes('รายงาน') || lower.includes('โปรเจกต์')) {
    estimatedMinutes = 120
  } else if (lower.includes('ใบงาน') || lower.includes('แบบสอบถาม') || lower.includes('อ่าน')) {
    estimatedMinutes = 40
  }
  estimatedMinutes = Math.max(15, Math.min(480, estimatedMinutes))

  // 4. Detect difficulty & importance
  let difficulty: DifficultyLevel = 2
  let importance: ImportanceLevel = 2

  if (lower.includes('ยาก') || lower.includes('โครงงาน') || lower.includes('แล็บ') || lower.includes('โปรเจกต์')) {
    difficulty = 3
  } else if (lower.includes('ง่าย') || lower.includes('เบาๆ') || lower.includes('ไม่ยาก') || estimatedMinutes <= 30) {
    difficulty = 1
  }

  if (lower.includes('ด่วน') || lower.includes('สอบ') || lower.includes('คะแนนเยอะ') || lower.includes('สำคัญมาก') || lower.includes('โครงงาน')) {
    importance = 3
  } else if (lower.includes('ชิล') || lower.includes('ทั่วไป')) {
    importance = 1
  }

  // 5. Build crisp title
  const stripped = cleaned
    .replace(/^(?:Subject|เรื่อง|แจ้ง|ฝากทำ|ขอให้นักเรียน)[:\s]*/i, '')
    .trim()
  const title = stripped.length > 72 ? `${stripped.slice(0, 70).trim()}...` : stripped || 'งานใหม่จากข้อความ'

  return {
    title,
    subjectId: matchedSubjectId,
    dueDate: addDays(baseDateKey, dueOffset),
    estimatedMinutes,
    difficulty,
    importance,
    confidence: subjectDetected && dueDetected ? 'high' : 'medium',
  }
}
