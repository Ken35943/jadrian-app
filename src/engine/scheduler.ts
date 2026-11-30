import type {
  DayConfig,
  DayScheduleSummary,
  DayType,
  OverloadAlert,
  ScheduleBlock,
  ScheduleResult,
  SchedulingStrategy,
  ScoreBreakdown,
  Subject,
  Task,
} from '../types'
import { DAY_TYPE_META } from '../data/demoData'
import { addDays, diffDays, formatDurationThai, formatThaiDateShort, isWeekendKey } from '../utils/date'

export interface SchedulerInput {
  tasks: Task[]
  subjects: Subject[]
  dayConfigs: Record<string, DayConfig>
  defaultHoursByDayType: Record<DayType, number>
  strategy: SchedulingStrategy
  startDate: string
  horizonDays?: number
}

interface InternalDayBucket {
  date: string
  dayIndex: number
  dayType: DayType
  note?: string
  capacityMinutes: number
  usedMinutes: number
  subjectMinutes: Record<string, number>
  taskChunksCount: Record<string, number>
  hardBlockCount: number
  blocks: ScheduleBlock[]
}

export const STRATEGY_META: Record<
  SchedulingStrategy,
  {
    label: string
    shortLabel: string
    tagline: string
    description: string
  }
> = {
  balanced: {
    label: 'สมดุล (Balanced)',
    shortLabel: 'สมดุล',
    tagline: 'เกลี่ยงานลื่นไหล ไม่กองคืนสุดท้าย',
    description: 'กระจายงานหนักสลับวิชาเบา ตามชั่วโมงว่างของวันเรียน วันหยุด และวันว่าง เพื่อลดอาการล้า',
  },
  'quick-wins': {
    label: 'เก็บงานง่ายก่อน (Quick Wins)',
    shortLabel: 'เก็บงานง่ายก่อน',
    tagline: 'ลดจำนวนงานค้างไว ได้กำลังใจเร็ว',
    description: 'ดันงานชิ้นสั้นและง่ายขึ้นก่อนเพื่อรีบติ๊กออก เพิ่มแรงฮึด โดยยังกันเวลาให้งานด่วนไม่ส่งสาย',
  },
  'eat-the-frog': {
    label: 'ลุยงานใหญ่ก่อน (Eat the Frog)',
    shortLabel: 'ลุยงานใหญ่ก่อน',
    tagline: 'จัดการงานยากตอนสมองยังสด',
    description: 'ดึงโครงงานหรือวิชาที่ยากและคะแนนสูงมาทำก่อนตั้งแต่เนิ่นๆ เพื่อให้วันหลังๆ โล่งสบาย',
  },
}

export function resolveDayConfig(
  dateKey: string,
  dayConfigs: Record<string, DayConfig>,
  defaultHoursByDayType: Record<DayType, number>,
): { dayType: DayType; availableHours: number; note?: string } {
  const custom = dayConfigs[dateKey]
  if (custom) {
    return {
      dayType: custom.dayType,
      availableHours: Math.max(0, custom.availableHours),
      note: custom.note,
    }
  }
  const dayType: DayType = isWeekendKey(dateKey) ? 'holiday' : 'school'
  return {
    dayType,
    availableHours: Math.max(0, defaultHoursByDayType[dayType] ?? 2.5),
  }
}

function buildChunks(remainingMinutes: number, strategy: SchedulingStrategy, daysUntilDue: number): number[] {
  const safeMinutes = Math.max(15, Math.round(remainingMinutes))

  if (safeMinutes <= 60) {
    return [safeMinutes]
  }

  // If due today or overdue and <= 90 mins, keep in a single focused session
  if (safeMinutes <= 90 && daysUntilDue <= 0) {
    return [safeMinutes]
  }

  const targetChunk =
    strategy === 'quick-wins' ? 40 : strategy === 'eat-the-frog' ? 60 : 50

  let numChunks = Math.max(1, Math.round(safeMinutes / targetChunk))

  // Ensure multi-hour tasks always split nicely into manageable sessions
  if (safeMinutes > 75 && numChunks < 2) {
    numChunks = 2
  }

  const base = Math.floor(safeMinutes / numChunks)
  const remainder = safeMinutes - base * numChunks
  const chunks: number[] = []
  for (let i = 0; i < numChunks; i++) {
    chunks.push(base + (i < remainder ? 1 : 0))
  }

  // Merge any tiny trailing sliver (< 20 min) into previous chunk
  if (chunks.length > 1 && chunks[chunks.length - 1] < 20) {
    const tiny = chunks.pop()!
    chunks[chunks.length - 1] += tiny
  }

  return chunks
}

function computePriority(
  task: Task,
  remainingMinutes: number,
  daysUntilDue: number,
  capacityBeforeDue: number,
  strategy: SchedulingStrategy,
): ScoreBreakdown {
  const urgency =
    daysUntilDue < 0
      ? 100
      : daysUntilDue === 0
        ? 95
        : Math.round(92 / (1 + 0.35 * daysUntilDue))

  const impact = Math.round(((task.difficulty / 3) * 0.45 + (task.importance / 3) * 0.55) * 100)

  const slackRatio = remainingMinutes / Math.max(30, capacityBeforeDue)
  const slack = Math.min(100, Math.round(slackRatio * 100))

  let strategyBonus = 0
  let total = 0

  if (strategy === 'balanced') {
    strategyBonus = 0
    total = Math.round(0.46 * urgency + 0.28 * impact + 0.26 * slack)
  } else if (strategy === 'quick-wins') {
    const quickness = Math.max(0, Math.round(100 - (remainingMinutes / 180) * 100))
    const easyBoost = (4 - task.difficulty) * 12
    strategyBonus = Math.min(100, Math.round(quickness * 0.65 + easyBoost))
    // Protect truly urgent tasks from being starved by quick wins
    if (daysUntilDue <= 0 || slackRatio >= 0.85) {
      total = Math.round(0.62 * urgency + 0.2 * slack + 0.18 * strategyBonus)
    } else {
      total = Math.round(0.32 * urgency + 0.14 * impact + 0.14 * slack + 0.4 * strategyBonus)
    }
  } else {
    // eat-the-frog
    const frogStrength = Math.round((task.difficulty / 3) * 62 + Math.min(38, (remainingMinutes / 180) * 38))
    strategyBonus = Math.min(100, frogStrength)
    total = Math.round(0.34 * urgency + 0.26 * impact + 0.12 * slack + 0.28 * strategyBonus)
  }

  return {
    urgency,
    impact,
    slack,
    strategyBonus,
    total: Math.min(100, Math.max(1, total)),
  }
}

function buildReasonText(
  task: Task,
  bucket: InternalDayBucket,
  daysUntilDue: number,
  totalChunks: number,
  strategy: SchedulingStrategy,
  isLateRisk: boolean,
  isOverdueRecovery: boolean,
): { title: string; detail: string } {
  const dayLabel = DAY_TYPE_META[bucket.dayType].label
  const capText = formatDurationThai(bucket.capacityMinutes)

  if (isOverdueRecovery) {
    return {
      title: 'กู้คืนงานเลยกำหนดด่วนที่สุด',
      detail: `งานนี้เลยกำหนดส่งมาแล้ว ระบบจึงรีบแทรกไว้ใน${dayLabel} (ว่าง ${capText}) เพื่อรีบเคลียร์ให้จบเร็วที่สุด`,
    }
  }

  if (isLateRisk) {
    return {
      title: 'เวลาว่างก่อนกำหนดส่งไม่พอ (ล้นตาราง)',
      detail: `ช่วงก่อนวันส่ง (${formatThaiDateShort(task.dueDate)}) มีเวลาไม่พอ ระบบจึงสำรองบล็อกนี้ไว้ใกล้ที่สุด แนะนำเพิ่มชั่วโมงว่างหรือสลับวันธุระ`,
    }
  }

  const bufferDays = diffDays(bucket.date, task.dueDate)

  if (daysUntilDue <= 1) {
    return {
      title: daysUntilDue === 0 ? 'ส่งวันนี้ · ลำดับความสำคัญสูงสุด' : 'ใกล้เดดไลน์มาก · เหลือ 1 วัน',
      detail: `จัดลง${dayLabel}เพราะใกล้กำหนดส่ง (${formatThaiDateShort(task.dueDate)}) เพื่อป้องกันส่งไม่ทัน`,
    }
  }

  if (strategy === 'quick-wins' && task.estimatedMinutes <= 45) {
    return {
      title: 'โหมดเก็บงานง่ายก่อน · ปิดงานไว',
      detail: `ใช้เวลาสั้น (${formatDurationThai(task.estimatedMinutes)}) จึงดันมาทำใน${dayLabel}เพื่อลดจำนวนงานค้างและสร้างแรงฮึดทันที`,
    }
  }

  if (strategy === 'eat-the-frog' && task.difficulty === 3) {
    return {
      title: 'โหมดลุยงานใหญ่ก่อน · เคลียร์ตัวท็อป',
      detail: `งานนี้ความยากสูงและน้ำหนักสำคัญ จึงจับลง${dayLabel} (ว่าง ${capText}) ล่วงหน้า ${bufferDays} วันตอนสมองยังสด`,
    }
  }

  if (totalChunks > 1) {
    return {
      title: `หั่นงานใหญ่ ${totalChunks} ตอน · ไม่กองคืนสุดท้าย`,
      detail: `กระจายลง${dayLabel} (เหลืออีก ${bufferDays} วันก่อนส่ง) ช่วยลดอาการล้าและไม่ต้องปั่นข้ามคืน`,
    }
  }

  if (bucket.dayType === 'free' || bucket.dayType === 'holiday') {
    return {
      title: `ใช้ประโยชน์จาก${dayLabel}`,
      detail: `วันนี้มีเวลาว่าง ${capText} เหมาะกับการโฟกัสและเคลียร์ล่วงหน้าก่อนวันส่ง ${bufferDays} วัน`,
    }
  }

  return {
    title: `สมดุลภาระงาน · เหลือเวลา ${bufferDays} วัน`,
    detail: `ลงตัวกับโควตา${dayLabel} (${capText}) และช่วยสลับวิชาไม่ให้หนักเกินไปในวันเดียว`,
  }
}

export function computeOptimalSchedule(input: SchedulerInput): ScheduleResult {
  const {
    tasks,
    subjects,
    dayConfigs,
    defaultHoursByDayType,
    strategy,
    startDate,
    horizonDays = 21,
  } = input

  const subjectMap = new Map<string, Subject>()
  subjects.forEach((s) => subjectMap.set(s.id, s))

  const buckets: InternalDayBucket[] = []
  for (let i = 0; i < horizonDays; i++) {
    const date = addDays(startDate, i)
    const resolved = resolveDayConfig(date, dayConfigs, defaultHoursByDayType)
    buckets.push({
      date,
      dayIndex: i,
      dayType: resolved.dayType,
      note: resolved.note,
      capacityMinutes: Math.round(resolved.availableHours * 60),
      usedMinutes: 0,
      subjectMinutes: {},
      taskChunksCount: {},
      hardBlockCount: 0,
      blocks: [],
    })
  }

  const incompleteTasks = tasks.filter((t) => !t.completed)

  // Pre-score every incomplete task
  const scoredTasks = incompleteTasks.map((task) => {
    const remainingMinutes = Math.max(15, task.estimatedMinutes - (task.completedMinutes ?? 0))
    const daysUntilDue = diffDays(startDate, task.dueDate)
    const isOverdue = daysUntilDue < 0

    // Capacity available between startDate and dueDate (inclusive)
    const maxEligibleIndex = isOverdue
      ? Math.min(2, horizonDays - 1)
      : Math.min(Math.max(0, daysUntilDue), horizonDays - 1)

    let capacityBeforeDue = 0
    for (let i = 0; i <= maxEligibleIndex; i++) {
      capacityBeforeDue += buckets[i].capacityMinutes
    }

    const scoreBreakdown = computePriority(
      task,
      remainingMinutes,
      daysUntilDue,
      capacityBeforeDue,
      strategy,
    )

    return {
      task,
      remainingMinutes,
      daysUntilDue,
      isOverdue,
      maxEligibleIndex,
      scoreBreakdown,
    }
  })

  // Sort deterministically: overdue first, then priority score desc, then earliest due date, then title
  scoredTasks.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1
    if (b.scoreBreakdown.total !== a.scoreBreakdown.total) {
      return b.scoreBreakdown.total - a.scoreBreakdown.total
    }
    if (a.daysUntilDue !== b.daysUntilDue) return a.daysUntilDue - b.daysUntilDue
    if (a.remainingMinutes !== b.remainingMinutes) return a.remainingMinutes - b.remainingMinutes
    return a.task.id.localeCompare(b.task.id)
  })

  const unscheduledMinutesByTask: Record<string, number> = {}
  const blocksByTask: Record<string, ScheduleBlock[]> = {}

  for (const item of scoredTasks) {
    const { task, remainingMinutes, daysUntilDue, isOverdue, maxEligibleIndex, scoreBreakdown } = item
    const chunks = buildChunks(remainingMinutes, strategy, daysUntilDue)
    const eligibleEnd = isOverdue ? Math.min(2, horizonDays - 1) : maxEligibleIndex

    const placedForTask: Array<{
      bucket: InternalDayBucket
      durationMinutes: number
      isLateRisk: boolean
      isOverdueRecovery: boolean
    }> = []

    const computePlacementCost = (
      bucket: InternalDayBucket,
      chunkMins: number,
      isAfterDue: boolean,
    ): number => {
      const cap = Math.max(1, bucket.capacityMinutes)
      const projectedUtil = (bucket.usedMinutes + chunkMins) / cap

      // 1. Smooth utilization across days (key to balanced anti-burnout schedule)
      let cost = projectedUtil * (strategy === 'balanced' ? 52 : 34)

      // 2. Spread multi-chunk task across different days so student doesn't cram
      const sameTaskCount = bucket.taskChunksCount[task.id] ?? 0
      if (chunks.length > 1 && sameTaskCount > 0) {
        cost += 38 * sameTaskCount
      }

      // 3. Subject variety / cognitive diversity in Balanced mode
      const sameSubjectMins = bucket.subjectMinutes[task.subjectId] ?? 0
      if (sameSubjectMins > 0) {
        cost += strategy === 'balanced' ? 18 : 6
      }

      // 4. Cognitive fatigue: avoid stacking multiple difficulty-3 blocks on the same day
      if (task.difficulty === 3 && bucket.hardBlockCount > 0) {
        cost += 22 * bucket.hardBlockCount
      }

      // 5. Day-type affinity: put heavy tasks on free/holiday days, light tasks fit busy/school days
      if (task.difficulty === 3) {
        if (bucket.dayType === 'free') cost -= 12
        else if (bucket.dayType === 'holiday') cost -= 8
        else if (bucket.dayType === 'busy') cost += 14
      } else if (task.difficulty === 1 && bucket.dayType === 'school') {
        cost -= 4
      }

      // 6. Anti-cramming buffer: avoid putting chunk on exact due date if earlier days are open
      if (!isOverdue && !isAfterDue && bucket.date === task.dueDate && daysUntilDue >= 2) {
        cost += 16
      }

      // 7. Strategy timing preference
      if (strategy === 'eat-the-frog' && task.difficulty === 3) {
        cost += bucket.dayIndex * 22
      } else if (strategy === 'quick-wins' && task.estimatedMinutes <= 60 && task.difficulty <= 2) {
        cost += bucket.dayIndex * 22
      } else if (strategy === 'quick-wins' && task.difficulty === 3) {
        // Defer non-urgent heavy frogs slightly behind quick wins
        cost += bucket.dayIndex * 2 + (bucket.dayIndex === 0 && daysUntilDue >= 2 ? 18 : 0)
      } else {
        cost += bucket.dayIndex * 3.5
      }

      if (isAfterDue) {
        cost += 120 + bucket.dayIndex * 10
      }

      return cost
    }

    const placeChunkMinutes = (chunkMins: number) => {
      let minsLeft = chunkMins

      // Pass 1: Find best single eligible day before deadline with enough free capacity
      let bestDay: InternalDayBucket | null = null
      let bestCost = Number.POSITIVE_INFINITY

      for (let i = 0; i <= eligibleEnd; i++) {
        const b = buckets[i]
        const free = b.capacityMinutes - b.usedMinutes
        if (free >= minsLeft) {
          const cost = computePlacementCost(b, minsLeft, false)
          if (cost < bestCost) {
            bestCost = cost
            bestDay = b
          }
        }
      }

      if (bestDay) {
        bestDay.usedMinutes += minsLeft
        bestDay.subjectMinutes[task.subjectId] = (bestDay.subjectMinutes[task.subjectId] ?? 0) + minsLeft
        bestDay.taskChunksCount[task.id] = (bestDay.taskChunksCount[task.id] ?? 0) + 1
        if (task.difficulty === 3) bestDay.hardBlockCount += 1

        placedForTask.push({
          bucket: bestDay,
          durationMinutes: minsLeft,
          isLateRisk: false,
          isOverdueRecovery: isOverdue,
        })
        return
      }

      // Pass 2: Split across remaining small gaps before deadline (min slice 15m)
      const eligibleWithSpace = buckets
        .slice(0, eligibleEnd + 1)
        .filter((b) => b.capacityMinutes - b.usedMinutes >= 15)
        .sort((a, b) => computePlacementCost(a, 15, false) - computePlacementCost(b, 15, false))

      for (const b of eligibleWithSpace) {
        if (minsLeft <= 0) break
        const free = b.capacityMinutes - b.usedMinutes
        if (free < 15) continue
        const slice = Math.min(minsLeft, free)
        b.usedMinutes += slice
        b.subjectMinutes[task.subjectId] = (b.subjectMinutes[task.subjectId] ?? 0) + slice
        b.taskChunksCount[task.id] = (b.taskChunksCount[task.id] ?? 0) + 1
        if (task.difficulty === 3) b.hardBlockCount += 1

        placedForTask.push({
          bucket: b,
          durationMinutes: slice,
          isLateRisk: false,
          isOverdueRecovery: isOverdue,
        })
        minsLeft -= slice
      }

      // Pass 3: Overflow recovery after deadline (flagged as isLateRisk!)
      if (minsLeft > 0) {
        for (let i = eligibleEnd + 1; i < horizonDays && minsLeft > 0; i++) {
          const b = buckets[i]
          const free = b.capacityMinutes - b.usedMinutes
          if (free < 15) continue
          const slice = Math.min(minsLeft, free)
          b.usedMinutes += slice
          b.subjectMinutes[task.subjectId] = (b.subjectMinutes[task.subjectId] ?? 0) + slice
          b.taskChunksCount[task.id] = (b.taskChunksCount[task.id] ?? 0) + 1
          if (task.difficulty === 3) b.hardBlockCount += 1

          placedForTask.push({
            bucket: b,
            durationMinutes: slice,
            isLateRisk: true,
            isOverdueRecovery: isOverdue,
          })
          minsLeft -= slice
        }
      }

      if (minsLeft > 0) {
        unscheduledMinutesByTask[task.id] = (unscheduledMinutesByTask[task.id] ?? 0) + minsLeft
      }
    }

    for (const chunkMins of chunks) {
      placeChunkMinutes(chunkMins)
    }

    // Merge consecutive slices of the SAME task that landed on the SAME date (cleaner UX)
    const mergedByDate = new Map<
      string,
      {
        bucket: InternalDayBucket
        durationMinutes: number
        isLateRisk: boolean
        isOverdueRecovery: boolean
      }
    >()

    for (const p of placedForTask) {
      const existing = mergedByDate.get(p.bucket.date)
      if (existing) {
        existing.durationMinutes += p.durationMinutes
        existing.isLateRisk = existing.isLateRisk || p.isLateRisk
      } else {
        mergedByDate.set(p.bucket.date, { ...p })
      }
    }

    // Sort chronologically so chunk 1 is ALWAYS earliest
    const orderedPlacements = Array.from(mergedByDate.values()).sort((a, b) =>
      a.bucket.date.localeCompare(b.bucket.date),
    )

    const totalChunks = orderedPlacements.length
    const finalBlocks: ScheduleBlock[] = orderedPlacements.map((p, idx) => {
      const reason = buildReasonText(
        task,
        p.bucket,
        daysUntilDue,
        totalChunks,
        strategy,
        p.isLateRisk,
        p.isOverdueRecovery,
      )
      const block: ScheduleBlock = {
        id: `blk-${task.id}-${p.bucket.date}-${idx + 1}`,
        taskId: task.id,
        subjectId: task.subjectId,
        date: p.bucket.date,
        durationMinutes: p.durationMinutes,
        chunkIndex: idx + 1,
        totalChunks,
        priorityScore: scoreBreakdown.total,
        isLateRisk: p.isLateRisk,
        isOverdueRecovery: p.isOverdueRecovery,
        reasonTitle: reason.title,
        reasonDetail: reason.detail,
        scoreBreakdown,
      }
      p.bucket.blocks.push(block)
      return block
    })

    blocksByTask[task.id] = finalBlocks
  }

  // Sort blocks inside each day by priorityScore desc (or quick-wins duration asc)
  for (const b of buckets) {
    b.blocks.sort((a, bBlk) => {
      if (a.isOverdueRecovery !== bBlk.isOverdueRecovery) return a.isOverdueRecovery ? -1 : 1
      if (strategy === 'quick-wins' && a.durationMinutes !== bBlk.durationMinutes) {
        return a.durationMinutes - bBlk.durationMinutes
      }
      return bBlk.priorityScore - a.priorityScore
    })
  }

  // Build DayScheduleSummary & alerts
  const alerts: OverloadAlert[] = []
  const taskMap = new Map<string, Task>()
  tasks.forEach((t) => taskMap.set(t.id, t))

  // Check overdue tasks
  const overdueTasks = incompleteTasks.filter((t) => diffDays(startDate, t.dueDate) < 0)
  if (overdueTasks.length > 0) {
    alerts.push({
      id: 'alert-overdue',
      severity: 'critical',
      title: `มีงานเลยกำหนดส่ง ${overdueTasks.length} ชิ้น`,
      message: `ระบบจัดงาน "${overdueTasks[0].title}" ขึ้นมาไว้บนสุดของวันนี้ให้แล้ว`,
      suggestion: 'รีบเคลียร์งานเลยกำหนดก่อน หรืออัปเดตวันส่งใหม่หากครูเลื่อนกำหนด',
    })
  }

  // Check late-risk or unscheduled tasks
  const unscheduledTaskIds: string[] = []
  let lateRiskMinutes = 0
  let unscheduledMinutes = 0

  for (const task of incompleteTasks) {
    const tBlocks = blocksByTask[task.id] ?? []
    const lateMins = tBlocks.filter((b) => b.isLateRisk).reduce((sum, b) => sum + b.durationMinutes, 0)
    const missingMins = unscheduledMinutesByTask[task.id] ?? 0

    if (lateMins > 0 || missingMins > 0) {
      unscheduledTaskIds.push(task.id)
      lateRiskMinutes += lateMins
      unscheduledMinutes += missingMins

      const subj = subjectMap.get(task.subjectId)
      const deficit = lateMins + missingMins
      alerts.push({
        id: `alert-risk-${task.id}`,
        severity: missingMins > 0 ? 'critical' : 'warning',
        taskId: task.id,
        title: `เสี่ยงส่งไม่ทัน: ${task.title}`,
        message: `วิชา${subj?.shortName ?? ''} ขาดเวลาว่างอีก ${formatDurationThai(deficit)} ก่อนวันส่ง (${formatThaiDateShort(task.dueDate)})`,
        suggestion: 'ลองคลิกปฏิทินเพื่อเปลี่ยนวันเรียนหรือวันหยุดใกล้ๆ เป็น "วันว่างเต็มที่" เพิ่มชั่วโมงว่าง',
      })
    }
  }

  const days: DayScheduleSummary[] = buckets.map((b) => {
    const dueTasks = incompleteTasks.filter((t) => t.dueDate === b.date)
    const utilization = b.capacityMinutes > 0 ? b.usedMinutes / b.capacityMinutes : b.usedMinutes > 0 ? 1.5 : 0
    let loadStatus: DayScheduleSummary['loadStatus'] = 'chill'
    if (b.capacityMinutes === 0 && b.usedMinutes === 0) {
      loadStatus = 'off'
    } else if (utilization > 0.96) {
      loadStatus = 'overload'
    } else if (utilization > 0.75) {
      loadStatus = 'tight'
    } else if (utilization > 0.35) {
      loadStatus = 'optimal'
    }

    return {
      date: b.date,
      dayType: b.dayType,
      note: b.note,
      capacityMinutes: b.capacityMinutes,
      scheduledMinutes: b.usedMinutes,
      utilization,
      loadStatus,
      blocks: b.blocks,
      dueTasks,
    }
  })

  const dayMap: Record<string, DayScheduleSummary> = {}
  days.forEach((d) => {
    dayMap[d.date] = d
  })

  const overloadDays = days.slice(0, 7).filter((d) => d.loadStatus === 'overload')
  if (overloadDays.length >= 2 && alerts.length < 3) {
    alerts.push({
      id: 'alert-burnout',
      severity: 'warning',
      title: `ระวัง Burnout! มี ${overloadDays.length} วันที่ตารางแน่นเต็มความจุ`,
      message: `สัปดาห์นี้ภาระงานแตะเพดานเวลาว่างหลายวันติดกัน`,
      suggestion: 'ลองสลับโหมดเป็น "เก็บงานง่ายก่อน" เพื่อลดความกดดัน หรือเพิ่มเวลาว่างช่วงวันหยุด',
    })
  }

  const allBlocks = days.flatMap((d) => d.blocks)
  const totalRemainingMinutes = incompleteTasks.reduce(
    (sum, t) => sum + Math.max(15, t.estimatedMinutes - (t.completedMinutes ?? 0)),
    0,
  )
  const totalScheduledMinutes = allBlocks.reduce((sum, b) => sum + b.durationMinutes, 0)
  const onTimeMinutes = allBlocks
    .filter((b) => !b.isLateRisk && !b.isOverdueRecovery)
    .reduce((sum, b) => sum + b.durationMinutes, 0)

  const onTimeRate =
    totalRemainingMinutes === 0
      ? 100
      : Math.round((onTimeMinutes / totalRemainingMinutes) * 100)

  // Balance score (0..100): rewards smooth daily utilization, high on-time rate, zero overload
  const activeWeekDays = days.slice(0, 7).filter((d) => d.capacityMinutes > 0)
  let variancePenalty = 0
  if (activeWeekDays.length > 1) {
    const avgUtil =
      activeWeekDays.reduce((sum, d) => sum + Math.min(1.2, d.utilization), 0) / activeWeekDays.length
    const variance =
      activeWeekDays.reduce((sum, d) => sum + (Math.min(1.2, d.utilization) - avgUtil) ** 2, 0) /
      activeWeekDays.length
    variancePenalty = Math.min(24, Math.round(Math.sqrt(variance) * 32))
  }
  const latePenalty =
    totalRemainingMinutes > 0
      ? Math.min(45, Math.round(((lateRiskMinutes + unscheduledMinutes) / totalRemainingMinutes) * 55))
      : 0
  const overloadPenalty = Math.min(18, overloadDays.length * 6)
  const balanceScore =
    incompleteTasks.length === 0
      ? 100
      : Math.max(20, Math.min(100, 100 - variancePenalty - latePenalty - overloadPenalty))

  return {
    strategy,
    startDate,
    days,
    dayMap,
    allBlocks,
    unscheduledTaskIds,
    alerts,
    metrics: {
      balanceScore,
      onTimeRate,
      totalIncompleteTasks: incompleteTasks.length,
      totalRemainingMinutes,
      totalScheduledMinutes,
      unscheduledMinutes,
      overloadDaysCount: overloadDays.length,
    },
  }
}
