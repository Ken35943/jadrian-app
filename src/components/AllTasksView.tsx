import { useMemo, useState } from 'react'
import {
  BookMarked,
  Calendar,
  Check,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import type { ScheduleResult, Subject, Task, TaskSource, ThemeMode } from '../types'
import { formatDurationThai, formatRelativeDue, formatThaiDateShort } from '../utils/date'

interface AllTasksViewProps {
  todayKey: string
  tasks: Task[]
  subjects: Subject[]
  schedule: ScheduleResult
  theme: ThemeMode
  onToggleTaskComplete: (taskId: string) => void
  onEditTask: (task: Task) => void
  onDeleteTask: (taskId: string) => void
  onOpenAddTask: () => void
  onOpenSubjectsModal: () => void
}

const DIFFICULTY_LABEL = { 1: 'ง่าย', 2: 'ปานกลาง', 3: 'ยากมาก' } as const
const IMPORTANCE_LABEL = { 1: 'ทั่วไป', 2: 'สำคัญ', 3: 'คะแนนสูง' } as const
const SOURCE_LABEL: Record<TaskSource, string> = {
  manual: 'สร้างเอง',
  classroom: 'Classroom',
  gmail: 'Gmail',
  calendar: 'Calendar',
}

export function AllTasksView({
  todayKey,
  tasks,
  subjects,
  schedule,
  theme,
  onToggleTaskComplete,
  onEditTask,
  onDeleteTask,
  onOpenAddTask,
  onOpenSubjectsModal,
}: AllTasksViewProps) {
  const [statusFilter, setStatusFilter] = useState<'incomplete' | 'completed' | 'all'>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [sourceFilter, setSourceFilter] = useState<'all' | TaskSource>('all')
  const [query, setQuery] = useState('')

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects])

  // Map each task to the first day scheduled by the Optimal Engine
  const scheduledDateByTask = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const b of schedule.allBlocks) {
      const arr = map.get(b.taskId) ?? []
      if (!arr.includes(b.date)) arr.push(b.date)
      map.set(b.taskId, arr)
    }
    return map
  }, [schedule.allBlocks])

  const incompleteCount = tasks.filter((t) => !t.completed).length
  const completedCount = tasks.length - incompleteCount

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tasks
      .filter((t) => {
        if (statusFilter === 'incomplete' && t.completed) return false
        if (statusFilter === 'completed' && !t.completed) return false
        if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false
        if (sourceFilter !== 'all' && t.source !== sourceFilter) return false
        if (q) {
          const subj = subjectMap.get(t.subjectId)
          const hay = `${t.title} ${t.notes ?? ''} ${subj?.name ?? ''} ${subj?.shortName ?? ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1
        return a.dueDate.localeCompare(b.dueDate)
      })
  }, [tasks, statusFilter, subjectFilter, sourceFilter, query, subjectMap])

  return (
    <div className="animate-view">
      <header className="page-header">
        <div>
          <h1 className="page-title">รายการงานทั้งหมด</h1>
          <p className="page-subtitle">
            ยังเหลือที่ต้องทำ{' '}
            <strong
              className="mono"
              style={{ color: 'var(--accent-primary)' }}
              data-testid="tasks-view-incomplete-count"
            >
              {incompleteCount}
            </strong>{' '}
            งาน · เสร็จแล้ว <strong className="mono">{completedCount}</strong> งาน (จากทั้งหมด{' '}
            {tasks.length} งาน)
          </p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={onOpenSubjectsModal}>
            <BookMarked size={16} />
            จัดการวิชา ({subjects.length})
          </button>
          <button type="button" className="btn btn-primary" onClick={onOpenAddTask}>
            <Plus size={17} />
            เพิ่มงานใหม่
          </button>
        </div>
      </header>

      {/* Filter Toolbar */}
      <section className="filter-toolbar" aria-label="ตัวกรองและค้นหางาน">
        <div className="filter-top-row">
          <div className="search-box">
            <Search size={17} color="var(--text-muted)" />
            <input
              id="tasks-search-input"
              data-testid="tasks-search-input"
              type="text"
              placeholder="ค้นหาชื่องาน วิชา หรือโน้ต..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="segmented" role="tablist" aria-label="กรองตามสถานะ">
            {(
              [
                { id: 'all', label: `ทั้งหมด (${tasks.length})` },
                { id: 'incomplete', label: `ยังไม่เสร็จ (${incompleteCount})` },
                { id: 'completed', label: `เสร็จแล้ว (${completedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.id}
                className={`segmented-btn ${statusFilter === tab.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="กรองตามแหล่งที่มา"
            className="select-input"
            style={{ width: 'auto', minWidth: 145 }}
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | TaskSource)}
          >
            <option value="all">ทุกแหล่งที่มา</option>
            <option value="manual">สร้างเอง</option>
            <option value="classroom">Google Classroom</option>
            <option value="gmail">Gmail</option>
          </select>
        </div>

        {/* Subject Pills */}
        <div className="subject-filter-strip" aria-label="กรองตามวิชา">
          <button
            type="button"
            className={`subject-pill-btn ${subjectFilter === 'all' ? 'active' : ''}`}
            onClick={() => setSubjectFilter('all')}
          >
            ทุกวิชา
          </button>

          {subjects.map((subj) => {
            const subjPending = tasks.filter(
              (t) => t.subjectId === subj.id && !t.completed,
            ).length
            return (
              <button
                key={subj.id}
                type="button"
                className={`subject-pill-btn ${subjectFilter === subj.id ? 'active' : ''}`}
                onClick={() => setSubjectFilter(subj.id)}
              >
                <span className="subject-dot" style={{ background: subj.color }} />
                <span>
                  {subj.emoji} {subj.shortName}
                </span>
                {subjPending > 0 && <span className="mono">({subjPending})</span>}
              </button>
            )
          })}
        </div>
      </section>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="empty-state">
          <span style={{ fontSize: '2rem' }} aria-hidden="true">
            📝
          </span>
          <h3>ไม่พบงานตามเงื่อนไขที่เลือก</h3>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            ลองล้างตัวกรอง หรือกดปุ่ม "เพิ่มงานใหม่" เพื่อบันทึกรายการได้เลย
          </p>
        </div>
      ) : (
        <div className="block-list" data-testid="all-tasks-list">
          {filteredTasks.map((task) => {
            const subject = subjectMap.get(task.subjectId)
            const relDue = formatRelativeDue(task.dueDate, todayKey)
            const scheduledDates = scheduledDateByTask.get(task.id) ?? []

            return (
              <article
                key={task.id}
                className="study-block-card"
                data-testid={`task-card-${task.id}`}
                style={{ opacity: task.completed ? 0.72 : 1 }}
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
                    aria-label={
                      task.completed
                        ? `ยกเลิกเครื่องหมายเสร็จ: ${task.title}`
                        : `ทำเครื่องหมายว่าเสร็จ: ${task.title}`
                    }
                    data-testid={`task-check-${task.id}`}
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
                          {subject.emoji} {subject.name}
                        </span>
                      )}

                      {!task.completed ? (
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
                          ส่ง: {relDue.label}
                        </span>
                      ) : (
                        <span
                          className="chip"
                          style={{
                            background: 'var(--accent-teal-soft)',
                            color: 'var(--accent-teal)',
                          }}
                        >
                          ✓ เสร็จแล้ว
                        </span>
                      )}

                      <span className="chip chip-source">{SOURCE_LABEL[task.source]}</span>
                      <span className="chip chip-neutral">
                        {DIFFICULTY_LABEL[task.difficulty]} · {IMPORTANCE_LABEL[task.importance]}
                      </span>
                    </div>

                    <h2 className={`block-title ${task.completed ? 'completed' : ''}`}>
                      {task.title}
                    </h2>

                    {task.notes && <p className="block-notes">{task.notes}</p>}

                    {!task.completed && scheduledDates.length > 0 && (
                      <div
                        style={{
                          marginTop: 7,
                          fontSize: '0.78rem',
                          color: 'var(--accent-cobalt)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <Calendar size={13} />
                        <span>
                          อัลกอริทึมจัดลงวัน:{' '}
                          {scheduledDates.map((d) => formatThaiDateShort(d)).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="block-right-col">
                    <span className="duration-tag">
                      <Clock size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                      {formatDurationThai(task.estimatedMinutes)}
                    </span>

                    <div className="task-row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onEditTask(task)}
                        aria-label={`แก้ไขงาน: ${task.title}`}
                        data-testid={`task-edit-${task.id}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`ลบงาน: ${task.title}`}
                        data-testid={`task-delete-${task.id}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
