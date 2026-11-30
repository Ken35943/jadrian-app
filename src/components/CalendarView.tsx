import { useMemo, useState } from 'react'
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  RotateCcw,
} from 'lucide-react'
import { DAY_TYPE_META } from '../data/demoData'
import { downloadIcsFile, generateScheduleIcs } from '../engine/icsExport'
import { resolveDayConfig } from '../engine/scheduler'
import type {
  DayConfig,
  DayType,
  ScheduleResult,
  Subject,
  Task,
  ThemeMode,
} from '../types'
import {
  formatDurationThai,
  formatThaiDateFull,
  formatThaiMonthYear,
  getMonthCalendarCells,
  parseDateKey,
  THAI_WEEKDAYS_SHORT,
} from '../utils/date'

interface CalendarViewProps {
  todayKey: string
  selectedDate: string
  onSelectDate: (dateKey: string) => void
  tasks: Task[]
  subjects: Subject[]
  dayConfigs: Record<string, DayConfig>
  defaultHoursByDayType: Record<DayType, number>
  schedule: ScheduleResult
  theme: ThemeMode
  onUpdateDayConfig: (dateKey: string, config: DayConfig | null) => void
  onToggleTaskComplete: (taskId: string) => void
  onOpenAddTaskForDate: (dateKey: string) => void
  onNotify: (msg: string) => void
}

const DAY_TYPES: DayType[] = ['school', 'holiday', 'busy', 'free']

export function CalendarView({
  todayKey,
  selectedDate,
  onSelectDate,
  tasks,
  subjects,
  dayConfigs,
  defaultHoursByDayType,
  schedule,
  theme,
  onUpdateDayConfig,
  onToggleTaskComplete,
  onOpenAddTaskForDate,
  onNotify,
}: CalendarViewProps) {
  const selectedDt = parseDateKey(selectedDate)
  const [viewYear, setViewYear] = useState(selectedDt.getFullYear())
  const [viewMonth, setViewMonth] = useState(selectedDt.getMonth())

  const cells = useMemo(() => getMonthCalendarCells(viewYear, viewMonth), [viewYear, viewMonth])
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks])
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects])

  const selectedResolved = resolveDayConfig(selectedDate, dayConfigs, defaultHoursByDayType)
  const selectedSummary = schedule.dayMap[selectedDate]
  const selectedDueTasks = tasks.filter((t) => t.dueDate === selectedDate)
  const hasCustomOverride = Boolean(dayConfigs[selectedDate])

  const goMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(dt.getFullYear())
    setViewMonth(dt.getMonth())
  }

  const goToday = () => {
    const dt = parseDateKey(todayKey)
    setViewYear(dt.getFullYear())
    setViewMonth(dt.getMonth())
    onSelectDate(todayKey)
  }

  const handleDayTypeClick = (dayType: DayType) => {
    const nextHours = defaultHoursByDayType[dayType]
    onUpdateDayConfig(selectedDate, {
      date: selectedDate,
      dayType,
      availableHours: nextHours,
      note: selectedResolved.note,
    })
  }

  const handleHoursChange = (hours: number) => {
    onUpdateDayConfig(selectedDate, {
      date: selectedDate,
      dayType: selectedResolved.dayType,
      availableHours: hours,
      note: selectedResolved.note,
    })
  }

  const handleNoteChange = (note: string) => {
    onUpdateDayConfig(selectedDate, {
      date: selectedDate,
      dayType: selectedResolved.dayType,
      availableHours: selectedResolved.availableHours,
      note,
    })
  }

  const handleExportIcs = () => {
    const ics = generateScheduleIcs(schedule, tasks, subjects)
    downloadIcsFile(ics, `jadrian-plan-${todayKey}.ics`)
    onNotify('ส่งออกตารางเป็นไฟล์ปฏิทิน .ics เรียบร้อยแล้ว 📅')
  }

  return (
    <div className="animate-view">
      <header className="page-header">
        <div>
          <h1 className="page-title">ปฏิทิน & กำหนดวันสำคัญ</h1>
          <p className="page-subtitle">
            คลิกเลือกวันเพื่อตั้งค่าเป็น วันเรียน / วันหยุด / วันธุระ / วันว่าง — อัลกอริทึมจะเกลี่ยตารางใหม่ให้ทันที
          </p>
        </div>

        <div className="header-actions">
          <button
            id="export-ics-btn"
            data-testid="export-ics-btn"
            type="button"
            className="btn btn-secondary"
            onClick={handleExportIcs}
          >
            <Download size={16} />
            ส่งออกปฏิทิน (.ics)
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOpenAddTaskForDate(selectedDate)}
          >
            <CalendarPlus size={16} />
            เพิ่มงานส่งวันนี้
          </button>
        </div>
      </header>

      <div className="calendar-layout">
        {/* Month Grid Card */}
        <section className="card" aria-label="ปฏิทินรายเดือน">
          <div className="calendar-nav-bar">
            <h2 className="calendar-month-title">{formatThaiMonthYear(viewYear, viewMonth)}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={goToday}>
                วันนี้
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => goMonth(-1)}
                aria-label="เดือนก่อนหน้า"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => goMonth(1)}
                aria-label="เดือนถัดไป"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div className="calendar-legend" aria-label="คำอธิบายสีประเภทวัน">
            {DAY_TYPES.map((dt) => {
              const meta = DAY_TYPE_META[dt]
              return (
                <span key={dt} className="legend-item">
                  <span className="subject-dot" style={{ background: meta.badgeColor }} />
                  {meta.shortLabel}
                </span>
              )
            })}
          </div>

          <div className="calendar-weekdays">
            {THAI_WEEKDAYS_SHORT.map((wd) => (
              <div key={wd} className="calendar-weekday">
                {wd}
              </div>
            ))}
          </div>

          <div className="calendar-grid" data-testid="calendar-grid">
            {cells.map((cell) => {
              const resolved = resolveDayConfig(cell.dateKey, dayConfigs, defaultHoursByDayType)
              const meta = DAY_TYPE_META[resolved.dayType]
              const summary = schedule.dayMap[cell.dateKey]
              const blocks = summary?.blocks ?? []
              const isToday = cell.dateKey === todayKey
              const isSelected = cell.dateKey === selectedDate

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  data-testid={`calendar-cell-${cell.dateKey}`}
                  className={`calendar-cell ${!cell.inCurrentMonth ? 'outside' : ''} ${
                    isToday ? 'today' : ''
                  } ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectDate(cell.dateKey)}
                >
                  <div className="cell-top">
                    <span className="cell-day-num">{cell.dayNumber}</span>
                    <span
                      className="cell-daytype-dot"
                      style={{
                        background: theme === 'dark' ? meta.darkBadgeBg : meta.badgeBg,
                        color: meta.badgeColor,
                      }}
                    >
                      {meta.shortLabel}
                    </span>
                  </div>

                  <div className="cell-blocks">
                    {blocks.slice(0, 2).map((b) => {
                      const subj = subjectMap.get(b.subjectId)
                      const t = taskMap.get(b.taskId)
                      return (
                        <span
                          key={b.id}
                          className="cell-block-pill"
                          style={{ background: subj?.color ?? 'var(--accent-primary)' }}
                          title={t?.title}
                        >
                          {subj?.shortName ?? ''} {b.durationMinutes}น.
                        </span>
                      )
                    })}
                    {blocks.length > 2 && (
                      <span className="cell-more">+{blocks.length - 2} บล็อก</span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Day Inspector Panel */}
        <aside className="card day-inspector" aria-label="ตั้งค่าและรายละเอียดวันที่เลือก">
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <h2 style={{ fontSize: '1.08rem' }} data-testid="inspector-date-title">
                {formatThaiDateFull(selectedDate)}
              </h2>
              {hasCustomOverride && (
                <button
                  type="button"
                  className="icon-btn"
                  title="รีเซ็ตวันเป็นค่าเริ่มต้น"
                  onClick={() => onUpdateDayConfig(selectedDate, null)}
                >
                  <RotateCcw size={15} />
                </button>
              )}
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 3 }}>
              กำหนดประเภทวันและเวลาว่างเพื่อให้ระบบจัดตารางรอบๆ ใหม่อัตโนมัติ
            </p>
          </div>

          {/* 4 Day Type Buttons */}
          <div>
            <span className="field-label">ประเภทวัน</span>
            <div className="daytype-grid">
              {DAY_TYPES.map((dt) => {
                const meta = DAY_TYPE_META[dt]
                const active = selectedResolved.dayType === dt
                return (
                  <button
                    key={dt}
                    type="button"
                    data-testid={`daytype-btn-${dt}`}
                    className={`daytype-btn ${active ? 'active' : ''}`}
                    style={
                      active
                        ? {
                            borderColor: meta.badgeColor,
                            background: theme === 'dark' ? meta.darkBadgeBg : meta.badgeBg,
                          }
                        : undefined
                    }
                    onClick={() => handleDayTypeClick(dt)}
                  >
                    <strong style={{ fontSize: '0.86rem', color: meta.badgeColor }}>
                      {meta.label}
                    </strong>
                    <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                      ค่าเริ่มต้น {defaultHoursByDayType[dt]} ชม.
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Available Hours Slider */}
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 6,
              }}
            >
              <label htmlFor="day-hours-slider" className="field-label" style={{ marginBottom: 0 }}>
                เวลาว่างทำการบ้านวันนี้
              </label>
              <strong className="mono" style={{ color: 'var(--accent-primary)' }} data-testid="inspector-hours-value">
                {selectedResolved.availableHours.toFixed(1)} ชม.
              </strong>
            </div>
            <div className="hours-slider-row">
              <input
                id="day-hours-slider"
                data-testid="day-hours-slider"
                type="range"
                min={0}
                max={8}
                step={0.5}
                value={selectedResolved.availableHours}
                onChange={(e) => handleHoursChange(Number(e.target.value))}
              />
            </div>
            <div className="pill-choice-row" style={{ marginTop: 7 }}>
              {[0, 0.5, 1.5, 2.5, 4.5, 6].map((hr) => (
                <button
                  key={hr}
                  type="button"
                  data-testid={`quick-hours-${hr}`}
                  className={`choice-chip mono ${selectedResolved.availableHours === hr ? 'active' : ''}`}
                  style={{ padding: '3px 8px', fontSize: '0.74rem' }}
                  onClick={() => handleHoursChange(hr)}
                >
                  {hr} ชม.
                </button>
              ))}
            </div>
          </div>

          {/* Day Custom Note */}
          <div>
            <label htmlFor="day-note-input" className="field-label">
              โน้ตวันสำคัญ (เช่น เรียนพิเศษ / วันหยุด / ไปต่างจังหวัด)
            </label>
            <input
              id="day-note-input"
              data-testid="day-note-input"
              type="text"
              className="text-input"
              placeholder="เพิ่มหมายเหตุสำหรับวันนี้..."
              value={selectedResolved.note ?? ''}
              onChange={(e) => handleNoteChange(e.target.value)}
            />
          </div>

          {/* Scheduled Study Blocks for Selected Day */}
          <div>
            <div className="section-heading" style={{ marginBottom: 8 }}>
              <h3 style={{ fontSize: '0.94rem' }}>
                บล็อกงานที่จัดลงวันนี้ ({selectedSummary?.blocks.length ?? 0})
              </h3>
              <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {formatDurationThai(selectedSummary?.scheduledMinutes ?? 0)} /{' '}
                {formatDurationThai(Math.round(selectedResolved.availableHours * 60))}
              </span>
            </div>

            {!selectedSummary || selectedSummary.blocks.length === 0 ? (
              <p
                style={{
                  fontSize: '0.84rem',
                  color: 'var(--text-muted)',
                  background: 'var(--bg-surface-alt)',
                  padding: '12px',
                  borderRadius: 10,
                }}
                data-testid="inspector-no-blocks"
              >
                ไม่มีบล็อกงานในวันนี้ (ว่างหรืออยู่นอกช่วงจัดตาราง 21 วัน)
              </p>
            ) : (
              <div className="mini-feed-list" data-testid="inspector-blocks-list">
                {selectedSummary.blocks.map((block) => {
                  const task = taskMap.get(block.taskId)
                  const subj = subjectMap.get(block.subjectId)
                  if (!task) return null
                  return (
                    <div key={block.id} className="mini-feed-item">
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
                        <button
                          type="button"
                          className={`check-btn ${task.completed ? 'checked' : ''}`}
                          onClick={() => onToggleTaskComplete(task.id)}
                          aria-label={`ติ๊กงานเสร็จ: ${task.title}`}
                        >
                          <Check size={14} strokeWidth={3} />
                        </button>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span
                              className="subject-dot"
                              style={{ background: subj?.color ?? 'var(--accent-primary)' }}
                            />
                            <strong style={{ fontSize: '0.84rem' }}>{subj?.shortName}</strong>
                            {block.totalChunks > 1 && (
                              <span className="chip chip-neutral mono" style={{ padding: '0 6px', fontSize: '0.68rem' }}>
                                ตอนที่ {block.chunkIndex}/{block.totalChunks}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.88rem', fontWeight: 600, marginTop: 2 }}>
                            {task.title}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                            <Clock size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                            {formatDurationThai(block.durationMinutes)} · {block.reasonTitle}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Assignments Due on Selected Date */}
          {selectedDueTasks.length > 0 && (
            <div>
              <h3 style={{ fontSize: '0.9rem', marginBottom: 8 }}>
                📌 เดดไลน์ครบกำหนดส่งวันนี้ ({selectedDueTasks.length})
              </h3>
              <div className="mini-feed-list">
                {selectedDueTasks.map((t) => {
                  const subj = subjectMap.get(t.subjectId)
                  return (
                    <div
                      key={t.id}
                      className="mini-feed-item"
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                        {subj?.emoji} {t.title}
                      </span>
                      <span className="chip chip-neutral">
                        {t.completed ? '✓ ส่งแล้ว' : 'ยังไม่เสร็จ'}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
