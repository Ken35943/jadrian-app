import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { SUBJECT_COLOR_PALETTE } from '../data/demoData'
import type { Subject } from '../types'

interface SubjectModalProps {
  isOpen: boolean
  subjects: Subject[]
  onClose: () => void
  onAddSubject: (subject: Subject) => void
}

const EMOJI_CHOICES = ['🎨', '🎵', '⚽', '🌐', '🧬', '📊', '🗣️', '🤖', '📚', '✏️']

export function SubjectModal({ isOpen, subjects, onClose, onAddSubject }: SubjectModalProps) {
  const [name, setName] = useState('')
  const [shortName, setShortName] = useState('')
  const [teacher, setTeacher] = useState('')
  const [emoji, setEmoji] = useState('🎨')
  const [paletteIdx, setPaletteIdx] = useState(0)

  if (!isOpen) return null

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const swatch = SUBJECT_COLOR_PALETTE[paletteIdx]
    const cleanName = name.trim()
    onAddSubject({
      id: `subj-${Date.now()}`,
      name: cleanName,
      shortName: shortName.trim() || cleanName.slice(0, 10),
      color: swatch.color,
      softBg: swatch.softBg,
      darkSoftBg: swatch.darkSoftBg,
      emoji,
      teacher: teacher.trim() || undefined,
    })
    setName('')
    setShortName('')
    setTeacher('')
    onClose()
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <h2 id="subject-modal-title" style={{ fontSize: '1.18rem' }}>
            จัดการวิชาเรียน ({subjects.length} วิชา)
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="ปิดหน้าต่าง">
            <X size={20} />
          </button>
        </div>

        <div className="pill-choice-row" style={{ marginBottom: 18 }}>
          {subjects.map((s) => (
            <span
              key={s.id}
              className="chip"
              style={{ background: s.softBg, color: s.color }}
            >
              {s.emoji} {s.name}
            </span>
          ))}
        </div>

        <form className="form-grid" onSubmit={handleAdd}>
          <h3 style={{ fontSize: '0.98rem' }}>เพิ่มวิชาใหม่</h3>

          <div className="form-row-2">
            <div>
              <label htmlFor="subject-name-input" className="field-label">
                ชื่อวิชา *
              </label>
              <input
                id="subject-name-input"
                type="text"
                className="text-input"
                placeholder="เช่น ศิลปะ หรือ ดาราศาสตร์"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="subject-short-input" className="field-label">
                ชื่อย่อ (แสดงบนป้ายสี)
              </label>
              <input
                id="subject-short-input"
                type="text"
                className="text-input"
                placeholder="เช่น ศิลปะ"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="subject-teacher-input" className="field-label">
              ครูผู้สอน (ไม่บังคับ)
            </label>
            <input
              id="subject-teacher-input"
              type="text"
              className="text-input"
              placeholder="เช่น อ.มานี"
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
            />
          </div>

          <div>
            <span className="field-label">สีไฮไลต์ประจำวิชา</span>
            <div className="pill-choice-row">
              {SUBJECT_COLOR_PALETTE.map((p, idx) => (
                <button
                  key={p.name}
                  type="button"
                  className="choice-chip"
                  style={{
                    borderColor: paletteIdx === idx ? p.color : 'transparent',
                    background: p.softBg,
                    color: p.color,
                  }}
                  onClick={() => setPaletteIdx(idx)}
                >
                  <span
                    className="subject-dot"
                    style={{ display: 'inline-block', background: p.color, marginRight: 5 }}
                  />
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="field-label">ไอคอนประจำวิชา</span>
            <div className="pill-choice-row">
              {EMOJI_CHOICES.map((em) => (
                <button
                  key={em}
                  type="button"
                  className={`choice-chip ${emoji === em ? 'active' : ''}`}
                  onClick={() => setEmoji(em)}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              ปิด
            </button>
            <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
              <Plus size={16} />
              เพิ่มวิชา
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
