import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type { DifficultyLevel, ImportanceLevel, Subject, Task } from '../types'
import { addDays, getTodayKey } from '../utils/date'

export interface TaskFormValues {
  title: string
  subjectId: string
  dueDate: string
  estimatedMinutes: number
  difficulty: DifficultyLevel
  importance: ImportanceLevel
  notes: string
}

interface TaskModalProps {
  isOpen: boolean
  editingTask: Task | null
  subjects: Subject[]
  defaultDueDate?: string
  onClose: () => void
  onSubmit: (values: TaskFormValues, existingTaskId?: string) => void
}

const DURATION_PRESETS = [20, 30, 45, 60, 90, 120, 180]

function TaskModalInner({
  editingTask,
  subjects,
  defaultDueDate,
  onClose,
  onSubmit,
}: Omit<TaskModalProps, 'isOpen'>) {
  const todayKey = getTodayKey()
  const [title, setTitle] = useState(editingTask?.title ?? '')
  const [subjectId, setSubjectId] = useState(editingTask?.subjectId ?? subjects[0]?.id ?? 'math')
  const [dueDate, setDueDate] = useState(
    editingTask?.dueDate ?? defaultDueDate ?? addDays(todayKey, 2),
  )
  const [estimatedMinutes, setEstimatedMinutes] = useState(editingTask?.estimatedMinutes ?? 60)
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(editingTask?.difficulty ?? 2)
  const [importance, setImportance] = useState<ImportanceLevel>(editingTask?.importance ?? 2)
  const [notes, setNotes] = useState(editingTask?.notes ?? '')
  const [error, setError] = useState('')

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setError('กรุณากรอกชื่องานก่อนบันทึก')
      return
    }
    if (!dueDate) {
      setError('กรุณาเลือกวันกำหนดส่ง')
      return
    }
    onSubmit(
      {
        title: trimmed,
        subjectId,
        dueDate,
        estimatedMinutes: Math.max(15, Math.min(480, Number(estimatedMinutes) || 30)),
        difficulty,
        importance,
        notes: notes.trim(),
      },
      editingTask?.id,
    )
    onClose()
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <h2 id="task-modal-title" style={{ fontSize: '1.22rem' }}>
            {editingTask ? 'แก้ไขรายละเอียดงาน' : 'เพิ่มงานใหม่ลงตาราง'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="ปิดหน้าต่าง">
            <X size={20} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleFormSubmit}>
          <div>
            <label htmlFor="task-title-input" className="field-label">
              ชื่องาน / การบ้าน *
            </label>
            <input
              id="task-title-input"
              data-testid="task-title-input"
              type="text"
              className="text-input"
              placeholder="เช่น แบบฝึกหัดคณิต หน้า 45 หรือ รายงานชีวะเรื่องเซลล์"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setError('')
              }}
              autoFocus
            />
            {error && (
              <p style={{ color: 'var(--accent-danger)', fontSize: '0.8rem', marginTop: 5 }}>
                {error}
              </p>
            )}
          </div>

          <div>
            <span className="field-label">เลือกวิชา</span>
            <div className="pill-choice-row">
              {subjects.map((subj) => {
                const active = subjectId === subj.id
                return (
                  <button
                    key={subj.id}
                    type="button"
                    className={`choice-chip ${active ? 'active' : ''}`}
                    style={
                      active
                        ? { borderColor: subj.color, color: subj.color, background: subj.softBg }
                        : undefined
                    }
                    onClick={() => setSubjectId(subj.id)}
                  >
                    <span>{subj.emoji}</span> {subj.shortName}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <label htmlFor="task-due-input" className="field-label">
                วันกำหนดส่ง
              </label>
              <input
                id="task-due-input"
                data-testid="task-due-input"
                type="date"
                className="text-input mono"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
              <div className="pill-choice-row" style={{ marginTop: 6 }}>
                {[
                  { label: 'วันนี้', offset: 0 },
                  { label: 'พรุ่งนี้', offset: 1 },
                  { label: 'อีก 3 วัน', offset: 3 },
                  { label: 'สัปดาห์หน้า', offset: 7 },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    className="choice-chip"
                    style={{ padding: '3px 8px', fontSize: '0.74rem' }}
                    onClick={() => setDueDate(addDays(todayKey, q.offset))}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="task-duration-input" className="field-label">
                เวลาที่คาดว่าจะใช้ (นาที)
              </label>
              <input
                id="task-duration-input"
                data-testid="task-duration-input"
                type="number"
                min={15}
                max={480}
                step={5}
                className="text-input mono"
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              />
              <div className="pill-choice-row" style={{ marginTop: 6 }}>
                {DURATION_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className={`choice-chip mono ${estimatedMinutes === mins ? 'active' : ''}`}
                    style={{ padding: '3px 7px', fontSize: '0.74rem' }}
                    onClick={() => setEstimatedMinutes(mins)}
                  >
                    {mins >= 60 ? `${mins / 60}ชม.` : `${mins}น.`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="form-row-2">
            <div>
              <span className="field-label">ความยากของงาน</span>
              <div className="pill-choice-row">
                {(
                  [
                    { val: 1, label: 'ง่าย' },
                    { val: 2, label: 'ปานกลาง' },
                    { val: 3, label: 'ยากมาก' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.val}
                    type="button"
                    className={`choice-chip ${difficulty === d.val ? 'active' : ''}`}
                    onClick={() => setDifficulty(d.val)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="field-label">ความสำคัญ / น้ำหนักคะแนน</span>
              <div className="pill-choice-row">
                {(
                  [
                    { val: 1, label: 'ทั่วไป' },
                    { val: 2, label: 'สำคัญ' },
                    { val: 3, label: 'คะแนนสูง' },
                  ] as const
                ).map((imp) => (
                  <button
                    key={imp.val}
                    type="button"
                    className={`choice-chip ${importance === imp.val ? 'active' : ''}`}
                    onClick={() => setImportance(imp.val)}
                  >
                    {imp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="task-notes-input" className="field-label">
              โน้ตเพิ่มเติม (ไม่บังคับ)
            </label>
            <textarea
              id="task-notes-input"
              className="textarea-input"
              placeholder="เช่น ส่งใน Classroom ก่อน 16:00 น. หรือทำร่วมกับเพื่อนกลุ่ม 3"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button
              id="task-submit-btn"
              data-testid="task-submit-btn"
              type="submit"
              className="btn btn-primary"
            >
              {editingTask ? 'บันทึกการแก้ไข' : 'เพิ่มงานและจัดตารางใหม่'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function TaskModal({ isOpen, ...rest }: TaskModalProps) {
  if (!isOpen) return null
  const formKey = `${rest.editingTask?.id ?? 'new'}-${rest.defaultDueDate ?? 'default'}`
  return <TaskModalInner key={formKey} {...rest} />
}
