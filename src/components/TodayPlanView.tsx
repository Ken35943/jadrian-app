import { useState } from 'react'
import {
  AlertTriangle,
  Award,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Gauge,
  HelpCircle,
  Plus,
  Sparkles,
  Zap,
} from 'lucide-react'
import { DAY_TYPE_META } from '../data/demoData'
import { STRATEGY_META } from '../engine/scheduler'
import type {
  GamificationState,
  ScheduleResult,
  SchedulingStrategy,
  Subject,
  Task,
  ThemeMode,
} from '../types'
import {
  formatDurationThai,
  formatRelativeDue,
  formatThaiDateFull,
  formatThaiDateShort,
  getThaiWeekdayShort,
} from '../utils/date'

interface TodayPlanViewProps {
  todayKey: string
  tasks: Task[]
  subjects: Subject[]
  schedule: ScheduleResult
  strategy: SchedulingStrategy
  gamification: GamificationState
  theme: ThemeMode
  onChangeStrategy: (strategy: SchedulingStrategy) => void
  onToggleTaskComplete: (taskId: string) => void
  onCompleteChunk: (taskId: string, minutes: number) => void
  onOpenAddTask: () => void
  onJumpToCalendarDate: (dateKey: string) => void
  onJumpToTasks: () => void
}

const LOAD_LABELS: Record<string, string> = {
  off: 'วันพัก / ว่าง 0 ชม.',
  chill: 'สบายๆ ชิลมาก',
  optimal: 'กำลังดี สมดุลเป๊ะ',
  tight: 'ตึงมือเล็กน้อย',
  overload: 'แน่นเกินไป ระวังล้า!',
}

export function TodayPlanView({
  todayKey,
  tasks,
  subjects,
  schedule,
  strategy,
  gamification,
  theme,
  onChangeStrategy,
  onToggleTaskComplete,
  onCompleteChunk,
  onOpenAddTask,
  onJumpToCalendarDate,
  onJumpToTasks,
}: TodayPlanViewProps) {
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null)

  const taskMap = new Map(tasks.map((t) => [t.id, t]))
  const subjectMap = new Map(subjects.map((s) => [s.id, s]))

  const todaySummary = schedule.dayMap[todayKey] ?? schedule.days[0]
  const incompleteTasks = tasks.filter((t) => !t.completed)
  const completedCount = tasks.length - incompleteTasks.length
  const next7Days = schedule.days.slice(0, 7)

  const todayUtilPct = Math.min(100, Math.round((todaySummary?.utilization ?? 0) * 100))
  const todayDayMeta = DAY_TYPE_META[todaySummary?.dayType ?? 'school']

  return (
    <div className="animate-view">
      <header className="page-header">
        <div>
          <h1 className="page-title">แผนการบ้านวันนี้</h1>
          <p className="page-subtitle">
            {formatThaiDateFull(todayKey)} ·{' '}
            <span
              className="chip"
              style={{
                background: theme === 'dark' ? todayDayMeta.darkBadgeBg : todayDayMeta.badgeBg,
                color: todayDayMeta.badgeColor,
              }}
            >
              {todayDayMeta.label} ({formatDurationThai(todaySummary?.capacityMinutes ?? 0)})
            </span>
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onJumpToCalendarDate(todayKey)}
          >
            <CalendarClock size={16} />
            ปรับเวลาว่างวันนี้
          </button>
          <button type="button" className="btn btn-primary" onClick={onOpenAddTask}>
            <Plus size={17} />
            เพิ่มงานใหม่
          </button>
        </div>
      </header>

      {/* Hero Stats Row */}
      <section className="hero-stats-grid" aria-label="สรุปภาพรวมการเรียน">
        <div className="stat-card">
          <span className="stat-label">
            <CheckCircle2 size={15} color="var(--accent-primary)" />
            งานที่ยังไม่เสร็จ
          </span>
          <div className="stat-value-row">
            <span className="stat-value" data-testid="hero-incomplete-count">
              {incompleteTasks.length}
            </span>
            <span className="stat-unit">งาน (เสร็จแล้ว {completedCount})</span>
          </div>
          <span className="stat-hint">
            รวมเวลางานค้าง {formatDurationThai(schedule.metrics.totalRemainingMinutes)}
          </span>
        </div>

        <div className="stat-card">
          <span className="stat-label">
            <Gauge size={15} color="var(--accent-cobalt)" />
            หลอดพลังภาระงานวันนี้
          </span>
          <div className="stat-value-row">
            <span className="stat-value" data-testid="today-workload-pct">
              {todayUtilPct}%
            </span>
            <span className="stat-unit">
              {formatDurationThai(todaySummary?.scheduledMinutes ?? 0)} /{' '}
              {formatDurationThai(todaySummary?.capacityMinutes ?? 0)}
            </span>
          </div>
          <div className="workload-meter">
            <div className="meter-track">
              <div
                className={`meter-fill ${todaySummary?.loadStatus ?? 'chill'}`}
                style={{ width: `${Math.max(todayUtilPct > 0 ? 6 : 0, todayUtilPct)}%` }}
              />
            </div>
            <span className="stat-hint">
              {LOAD_LABELS[todaySummary?.loadStatus ?? 'chill']}
            </span>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-label">
            <Award size={15} color="var(--accent-teal)" />
            ความ Optimal ของตาราง
          </span>
          <div className="stat-value-row">
            <span className="stat-value" data-testid="balance-score-value">
              {schedule.metrics.balanceScore}
            </span>
            <span className="stat-unit">/ 100 คะแนน</span>
          </div>
          <span className="stat-hint">
            ทันกำหนดส่ง {schedule.metrics.onTimeRate}% · ตาราง {STRATEGY_META[strategy].shortLabel}
          </span>
        </div>

        <div className="stat-card">
          <span className="stat-label">
            <Flame size={15} color="var(--accent-amber)" />
            Study Streak
          </span>
          <div className="stat-value-row">
            <span className="stat-value" data-testid="hero-streak-value">
              {gamification.streakDays}
            </span>
            <span className="stat-unit">วันติดกัน</span>
          </div>
          <span className="stat-hint">
            วันนี้ปิดจบไปแล้ว {gamification.completedTodayCount} งาน 🔥
          </span>
        </div>
      </section>

      {/* Optimal Strategy Switcher */}
      <section className="strategy-bar" aria-label="เลือกกลยุทธ์อัลกอริทึมจัดตาราง">
        <div className="strategy-header">
          <div className="section-title">
            <Sparkles size={18} color="var(--accent-primary)" />
            กลยุทธ์อัลกอริทึมจัดตาราง (Optimal Engine)
          </div>
          <span className="chip chip-neutral">
            ปรับเปลี่ยนได้ทันที · ระบบคำนวณใหม่อัตโนมัติ
          </span>
        </div>

        <div className="strategy-pills" role="radiogroup" aria-label="โหมดจัดตารางงาน">
          {(['balanced', 'quick-wins', 'eat-the-frog'] as SchedulingStrategy[]).map((mode) => {
            const meta = STRATEGY_META[mode]
            const active = strategy === mode
            return (
              <button
                key={mode}
                id={`strategy-${mode}`}
                data-testid={`strategy-${mode}`}
                type="button"
                role="radio"
                aria-checked={active}
                className={`strategy-pill ${active ? 'active' : ''}`}
                onClick={() => onChangeStrategy(mode)}
              >
                <span className="strategy-pill-title">
                  {mode === 'balanced' && '⚖️'}
                  {mode === 'quick-wins' && '⚡'}
                  {mode === 'eat-the-frog' && '🔥'}
                  {meta.label}
                </span>
                <span className="strategy-pill-desc">{meta.tagline}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Burnout / Overload Alerts */}
      {schedule.alerts.length > 0 && (
        <section className="alerts-stack" aria-label="คำเตือนภาระงานและเดดไลน์">
          {schedule.alerts.map((alert) => (
            <div
              key={alert.id}
              className={`alert-banner ${alert.severity}`}
              data-testid="overload-alert"
            >
              <AlertTriangle
                size={20}
                color={
                  alert.severity === 'critical' ? 'var(--accent-danger)' : 'var(--accent-amber)'
                }
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <div style={{ flex: 1 }}>
                <div className="alert-title">{alert.title}</div>
                <div className="alert-msg">{alert.message}</div>
                <div className="alert-tip">💡 คำแนะนำ: {alert.suggestion}</div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onJumpToCalendarDate(todayKey)}
              >
                ปรับวันว่าง
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Main 2-Column Workspace */}
      <div className="today-grid">
        {/* Left: Today's Optimal Scheduled Study Blocks */}
        <section className="card" aria-label="รายการบล็อกงานที่จัดให้ทำวันนี้">
          <div className="section-heading">
            <h2 className="section-title">
              <Zap size={18} color="var(--accent-primary)" />
              คิวงานแนะนำสำหรับวันนี้ ({todaySummary?.blocks.length ?? 0} บล็อก)
            </h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onJumpToTasks}>
              ดูงานทั้งหมด ({tasks.length})
            </button>
          </div>

          {!todaySummary || todaySummary.blocks.length === 0 ? (
            <div className="empty-state" data-testid="today-empty-state">
              <span style={{ fontSize: '2.2rem' }} aria-hidden="true">
                {incompleteTasks.length === 0 ? '🎉' : '☕'}
              </span>
              <h3 style={{ fontSize: '1.05rem' }}>
                {incompleteTasks.length === 0
                  ? 'เย้! เคลียร์งานครบหมดทุกวิชาแล้ว!'
                  : todaySummary?.capacityMinutes === 0
                    ? 'วันนี้ตั้งเป็นวันพัก / วันธุระ (0 ชม.)'
                    : 'วันนี้ไม่มีบล็อกงานเร่งด่วนแล้ว'}
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', maxWidth: 380 }}>
                {incompleteTasks.length === 0
                  ? 'พักผ่อนให้เต็มที่ หรือกดเพิ่มงานใหม่ / ซิงก์จาก Classroom ได้ตลอดเวลา'
                  : 'อัลกอริทึมเกลี่ยงานที่เหลือไปไว้วันอื่นที่เหมาะสมให้เรียบร้อยแล้ว คุณตรวจสอบได้ในหน้าปฏิทิน'}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={
                  incompleteTasks.length === 0
                    ? onOpenAddTask
                    : () => onJumpToCalendarDate(todayKey)
                }
              >
                {incompleteTasks.length === 0 ? 'เพิ่มงานใหม่' : 'ดูแผนทั้งสัปดาห์ในปฏิทิน'}
              </button>
            </div>
          ) : (
            <div className="block-list" data-testid="today-block-list">
              {todaySummary.blocks.map((block) => {
                const task = taskMap.get(block.taskId)
                if (!task) return null
                const subject = subjectMap.get(task.subjectId)
                const relDue = formatRelativeDue(task.dueDate, todayKey)
                const isExpanded = expandedBlockId === block.id

                return (
                  <article
                    key={block.id}
                    className="study-block-card"
                    data-testid={`today-block-${task.id}`}
                  >
                    <div
                      className="subject-ribbon"
                      style={{ background: subject?.color ?? 'var(--accent-primary)' }}
                    />

                    <div className="block-top-row">
                      <button
                        type="button"
                        className={`check-btn ${task.completed ? 'checked' : ''}`}
                        onClick={() => onToggleTaskComplete(task.id)}
                        aria-label={`ทำเครื่องหมายว่าเสร็จ: ${task.title}`}
                        data-testid={`today-check-${task.id}`}
                      >
                        <Check size={15} strokeWidth={3} />
                      </button>

                      <div className="block-body">
                        <div className="block-meta-chips">
                          {subject && (
                            <span
                              className="chip"
                              style={{
                                background: theme === 'dark' ? subject.darkSoftBg : subject.softBg,
                                color: subject.color,
                              }}
                            >
                              {subject.emoji} {subject.shortName}
                            </span>
                          )}

                          {block.totalChunks > 1 && (
                            <span className="chip chip-neutral mono">
                              ตอนที่ {block.chunkIndex}/{block.totalChunks}
                            </span>
                          )}

                          <span
                            className={`chip ${
                              relDue.tone === 'overdue'
                                ? 'chip-overdue'
                                : relDue.tone === 'today'
                                  ? 'chip-today'
                                  : relDue.tone === 'soon'
                                    ? 'chip-soon'
                                    : 'chip-neutral'
                            }`}
                          >
                            {relDue.label}
                          </span>

                          {task.source !== 'manual' && (
                            <span className="chip chip-source">
                              {task.source === 'classroom' ? 'Classroom' : 'Gmail'}
                            </span>
                          )}
                        </div>

                        <h3 className={`block-title ${task.completed ? 'completed' : ''}`}>
                          {task.title}
                        </h3>

                        {task.notes && <p className="block-notes">{task.notes}</p>}

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            marginTop: 9,
                            flexWrap: 'wrap',
                          }}
                        >
                          <button
                            type="button"
                            className="explain-toggle"
                            data-testid={`explain-btn-${task.id}`}
                            onClick={() =>
                              setExpandedBlockId(isExpanded ? null : block.id)
                            }
                          >
                            <HelpCircle size={13} />
                            <span>ทำไมจัดแบบนี้?</span>
                            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>

                          {block.totalChunks > 1 && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                              onClick={() => onCompleteChunk(task.id, block.durationMinutes)}
                            >
                              ✓ เก็บตอนที่ {block.chunkIndex} ({formatDurationThai(block.durationMinutes)})
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="block-right-col">
                        <span className="duration-tag">
                          <Clock size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                          {formatDurationThai(block.durationMinutes)}
                        </span>
                        <span
                          className="chip chip-neutral mono"
                          title="คะแนนความสำคัญจากอัลกอริทึม"
                        >
                          คะแนน {block.priorityScore}
                        </span>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="explain-box" data-testid={`explain-box-${task.id}`}>
                        <div>
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {block.reasonTitle}
                          </strong>
                          <p style={{ marginTop: 2 }}>{block.reasonDetail}</p>
                        </div>
                        <div className="score-bars">
                          <div className="score-item">
                            <span>ความเร่งด่วน</span>
                            <strong className="mono">{block.scoreBreakdown.urgency}/100</strong>
                          </div>
                          <div className="score-item">
                            <span>ความยาก/คะแนน</span>
                            <strong className="mono">{block.scoreBreakdown.impact}/100</strong>
                          </div>
                          <div className="score-item">
                            <span>ความแน่นเวลา</span>
                            <strong className="mono">{block.scoreBreakdown.slack}/100</strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {/* Right: 7-Day Optimal Load Distribution */}
        <section className="card" aria-label="ภาพรวมภาระงาน 7 วันข้างหน้า">
          <div className="section-heading">
            <h2 className="section-title">ภาระงาน 7 วันข้างหน้า</h2>
            <span className="chip chip-neutral">คลิกวันเพื่อแก้ไข</span>
          </div>

          <div className="week-chart">
            {next7Days.map((day, idx) => {
              const meta = DAY_TYPE_META[day.dayType]
              const pct = Math.min(100, Math.round(day.utilization * 100))
              return (
                <button
                  key={day.date}
                  type="button"
                  className="week-day-row"
                  onClick={() => onJumpToCalendarDate(day.date)}
                >
                  <div className="week-day-label">
                    <span>
                      {idx === 0
                        ? 'วันนี้'
                        : `${getThaiWeekdayShort(day.date)} ${formatThaiDateShort(day.date)}`}
                    </span>
                    <span className="week-day-sub" style={{ color: meta.badgeColor }}>
                      {meta.shortLabel}
                    </span>
                  </div>

                  <div>
                    <div className="meter-track" style={{ height: 8 }}>
                      <div
                        className={`meter-fill ${day.loadStatus}`}
                        style={{ width: `${pct > 0 ? Math.max(7, pct) : 0}%` }}
                      />
                    </div>
                    {day.note && (
                      <div
                        style={{
                          fontSize: '0.7rem',
                          color: 'var(--text-muted)',
                          marginTop: 3,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {day.note}
                      </div>
                    )}
                  </div>

                  <div className="week-hours">
                    {day.scheduledMinutes > 0
                      ? `${(day.scheduledMinutes / 60).toFixed(1)}/${(day.capacityMinutes / 60).toFixed(1)} ชม.`
                      : `ว่าง ${(day.capacityMinutes / 60).toFixed(1)} ชม.`}
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
