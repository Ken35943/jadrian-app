import { useMemo, useRef, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  Download,
  GraduationCap,
  Mail,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react'
import { DAY_TYPE_META } from '../data/demoData'
import { parseThaiAssignmentText } from '../engine/integrations'
import type {
  DayType,
  IntegrationsState,
  Subject,
} from '../types'
import { formatDurationThai, formatThaiDateShort } from '../utils/date'

interface IntegrationsViewProps {
  todayKey: string
  subjects: Subject[]
  integrations: IntegrationsState
  defaultHoursByDayType: Record<DayType, number>
  onToggleServiceConnect: (service: 'classroom' | 'gmail' | 'calendar') => void
  onSyncClassroom: () => void
  onSimulateNewClassroomTask: () => void
  onToggleClassroomCourse: (courseId: string) => void
  onImportGmailMessage: (messageId: string) => void
  onSyncAllGmail: () => void
  onImportCalendarEvent: (eventId: string) => void
  onPushToCalendar: () => void
  onExportIcs: () => void
  onAddParsedTask: (parsed: {
    title: string
    subjectId: string
    dueDate: string
    estimatedMinutes: number
    difficulty: 1 | 2 | 3
    importance: 1 | 2 | 3
    notes: string
  }) => void
  onUpdateDefaultHours: (dayType: DayType, hours: number) => void
  onExportJson: () => void
  onImportJson: (jsonText: string) => void
  onResetDemo: () => void
  onClearAllTasks: () => void
}

const SAMPLE_ANNOUNCEMENTS = [
  'แจ้งนักเรียน ม.5/2 ส่งรายงานแล็บฟิสิกส์เรื่องคลื่น อีก 3 วัน ใช้เวลา 2 ชม. ยากมาก คะแนนเยอะ',
  'ฝากทำใบงานดุลสมการเคมี พรุ่งนี้ 45 นาที ง่ายๆ ส่งใน Classroom',
  'Teacher Sarah: Essay ภาษาอังกฤษเรื่อง Climate Change วันศุกร์นี้ 1.5 ชม.',
]

export function IntegrationsView({
  todayKey,
  subjects,
  integrations,
  defaultHoursByDayType,
  onToggleServiceConnect,
  onSyncClassroom,
  onSimulateNewClassroomTask,
  onToggleClassroomCourse,
  onImportGmailMessage,
  onSyncAllGmail,
  onImportCalendarEvent,
  onPushToCalendar,
  onExportIcs,
  onAddParsedTask,
  onUpdateDefaultHours,
  onExportJson,
  onImportJson,
  onResetDemo,
  onClearAllTasks,
}: IntegrationsViewProps) {
  const [syncingService, setSyncingService] = useState<string | null>(null)
  const [rawEmailText, setRawEmailText] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects])

  const parsedPreview = useMemo(() => {
    if (!rawEmailText.trim()) return null
    return parseThaiAssignmentText(rawEmailText, subjects, todayKey)
  }, [rawEmailText, subjects, todayKey])

  const runWithPulse = (service: string, fn: () => void) => {
    setSyncingService(service)
    fn()
    window.setTimeout(() => setSyncingService(null), 450)
  }

  const handleImportParsed = () => {
    if (!parsedPreview) return
    onAddParsedTask({
      ...parsedPreview,
      notes: `สแกนอัตโนมัติจากข้อความ: "${rawEmailText.trim().slice(0, 120)}"`,
    })
    setRawEmailText('')
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const unimportedGmailCount = integrations.gmail.messages.filter((m) => !m.imported).length

  return (
    <div className="animate-view">
      <header className="page-header">
        <div>
          <h1 className="page-title">เชื่อมต่อแอป & ตั้งค่า</h1>
          <p className="page-subtitle">
            ดึงการบ้านจาก Google Classroom, สแกนประกาศจาก Gmail และเชื่อมตารางวันหยุด/วันธุระจาก Google Calendar (โหมดซิงก์จำลองเสมือนจริง)
          </p>
        </div>
      </header>

      {/* Top 3 Connector Cards (Inspired by PDF Mobile Sketch) */}
      <section className="integrations-grid" aria-label="บริการที่เชื่อมต่อ">
        {/* Google Classroom Card */}
        <article className="service-card" data-testid="integration-card-classroom">
          <div className="service-head">
            <div
              className="service-icon-box"
              style={{ background: '#E6F4EA', color: '#137333' }}
              aria-hidden="true"
            >
              <GraduationCap size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <h2 style={{ fontSize: '1.02rem' }}>Google Classroom</h2>
              <span
                className={`status-pill ${
                  integrations.classroom.connected ? 'connected' : 'disconnected'
                }`}
                data-testid="classroom-status"
              >
                {integrations.classroom.connected ? '● เชื่อมต่อแล้ว' : '○ ยังไม่เชื่อมต่อ'}
              </span>
            </div>
          </div>

          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            บัญชี: <strong className="mono">{integrations.classroom.accountEmail}</strong> · ดึงแล้ว{' '}
            <strong className="mono">{integrations.classroom.syncedCount}</strong> งาน
          </p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <button
              type="button"
              data-testid="classroom-sync-btn"
              className="btn btn-teal btn-sm"
              disabled={!integrations.classroom.connected}
              onClick={() => runWithPulse('classroom', onSyncClassroom)}
            >
              <RefreshCw size={14} className={syncingService === 'classroom' ? 'spin' : ''} />
              ดึงงานใหม่
            </button>
            <button
              type="button"
              data-testid="classroom-toggle-btn"
              className="btn btn-secondary btn-sm"
              onClick={() => onToggleServiceConnect('classroom')}
            >
              {integrations.classroom.connected ? 'ตัดการเชื่อมต่อ' : 'เชื่อมต่อ Classroom'}
            </button>
          </div>
        </article>

        {/* Gmail Card */}
        <article className="service-card" data-testid="integration-card-gmail">
          <div className="service-head">
            <div
              className="service-icon-box"
              style={{ background: '#FCE8E6', color: '#C5221F' }}
              aria-hidden="true"
            >
              <Mail size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <h2 style={{ fontSize: '1.02rem' }}>Gmail</h2>
              <span
                className={`status-pill ${
                  integrations.gmail.connected ? 'connected' : 'disconnected'
                }`}
                data-testid="gmail-status"
              >
                {integrations.gmail.connected ? '● เชื่อมต่อแล้ว' : '○ ยังไม่เชื่อมต่อ'}
              </span>
            </div>
          </div>

          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            ตรวจพบอีเมลการบ้านรอเข้าตาราง{' '}
            <strong className="mono" style={{ color: 'var(--accent-primary)' }}>
              {unimportedGmailCount}
            </strong>{' '}
            ฉบับ
          </p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <button
              type="button"
              data-testid="gmail-sync-btn"
              className="btn btn-primary btn-sm"
              disabled={!integrations.gmail.connected || unimportedGmailCount === 0}
              onClick={() => runWithPulse('gmail', onSyncAllGmail)}
            >
              <RefreshCw size={14} className={syncingService === 'gmail' ? 'spin' : ''} />
              ดึงอีเมลทั้งหมด ({unimportedGmailCount})
            </button>
            <button
              type="button"
              data-testid="gmail-toggle-btn"
              className="btn btn-secondary btn-sm"
              onClick={() => onToggleServiceConnect('gmail')}
            >
              {integrations.gmail.connected ? 'ตัดการเชื่อมต่อ' : 'เชื่อมต่อ Gmail'}
            </button>
          </div>
        </article>

        {/* Google Calendar Card */}
        <article className="service-card" data-testid="integration-card-calendar">
          <div className="service-head">
            <div
              className="service-icon-box"
              style={{ background: '#E8F0FE', color: '#1A73E8' }}
              aria-hidden="true"
            >
              <Calendar size={24} />
            </div>
            <div style={{ flex: 1 }}>
              <h2 style={{ fontSize: '1.02rem' }}>Google Calendar</h2>
              <span
                className={`status-pill ${
                  integrations.calendar.connected ? 'connected' : 'disconnected'
                }`}
                data-testid="calendar-status"
              >
                {integrations.calendar.connected ? '● เชื่อมต่อแล้ว' : '○ ยังไม่เชื่อมต่อ'}
              </span>
            </div>
          </div>

          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            ซิงก์วันหยุด/วันธุระเข้าปฏิทิน และส่งแผนอ่านหนังสือออกเป็นไฟล์ .ics
          </p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <button
              type="button"
              data-testid="calendar-push-btn"
              className="btn btn-secondary btn-sm"
              disabled={!integrations.calendar.connected}
              onClick={() => runWithPulse('calendar', onPushToCalendar)}
            >
              <RefreshCw size={14} className={syncingService === 'calendar' ? 'spin' : ''} />
              ส่งแผนขึ้น Calendar
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onExportIcs}>
              <Download size={14} />
              .ics
            </button>
          </div>
        </article>
      </section>

      {/* Interactive Live Feeds & Thai Smart Parser */}
      <div className="integration-detail-grid">
        {/* Classroom Course Selector + Live Incoming Simulator */}
        <section className="card">
          <div className="section-heading">
            <h2 className="section-title">
              <GraduationCap size={18} color="#137333" />
              ห้องเรียนใน Google Classroom
            </h2>
            <button
              type="button"
              data-testid="simulate-classroom-btn"
              className="btn btn-primary btn-sm"
              disabled={!integrations.classroom.connected}
              onClick={onSimulateNewClassroomTask}
            >
              <Sparkles size={14} />
              จำลองอาจารย์สั่งงานใหม่
            </button>
          </div>

          <div className="mini-feed-list">
            {integrations.classroom.courses.map((course) => {
              const subj = subjectMap.get(course.subjectId)
              return (
                <label
                  key={course.id}
                  className="mini-feed-item"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <input
                      type="checkbox"
                      checked={course.enabled}
                      onChange={() => onToggleClassroomCourse(course.id)}
                      style={{ width: 17, height: 17, accentColor: 'var(--accent-teal)' }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                        {subj?.emoji} {course.name}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        ผู้สอน: {course.teacher}
                      </div>
                    </div>
                  </div>
                  <span className="chip chip-neutral mono">{course.assignmentCount} งาน</span>
                </label>
              )
            })}
          </div>
        </section>

        {/* Gmail Detected Assignment Emails */}
        <section className="card">
          <div className="section-heading">
            <h2 className="section-title">
              <Mail size={18} color="#C5221F" />
              อีเมลงานที่สแกนพบใน Gmail
            </h2>
          </div>

          <div className="mini-feed-list">
            {integrations.gmail.messages.map((msg) => {
              const subj = subjectMap.get(msg.detectedSubjectId)
              return (
                <div key={msg.id} className="mini-feed-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: '0.84rem' }}>{msg.senderName}</strong>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {msg.receivedLabel}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{msg.subject}</div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{msg.snippet}</p>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginTop: 4,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      className="chip"
                      style={{ background: subj?.softBg, color: subj?.color }}
                    >
                      {subj?.emoji} {subj?.shortName} · {formatDurationThai(msg.detectedMinutes)}
                    </span>

                    {msg.imported ? (
                      <span className="status-pill connected">
                        <CheckCircle2 size={13} />
                        นำเข้าแล้ว
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid={`import-gmail-${msg.id}`}
                        className="btn btn-primary btn-sm"
                        disabled={!integrations.gmail.connected}
                        onClick={() => onImportGmailMessage(msg.id)}
                      >
                        ดึงเข้า To-Do
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Smart Thai Email / LINE Announcement Parser */}
        <section className="card">
          <div className="section-heading">
            <h2 className="section-title">
              <Wand2 size={18} color="var(--accent-primary)" />
              สแกนข้อความประกาศจากอีเมล / แชทครู
            </h2>
          </div>

          <div className="parser-box">
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              วางข้อความสั่งงานภาษาไทยจากครู ระบบจะแกะชื่อวิชา วันส่ง ระยะเวลา และความยากให้ทันที!
            </p>

            <div className="pill-choice-row">
              {SAMPLE_ANNOUNCEMENTS.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="choice-chip"
                  style={{ fontSize: '0.74rem' }}
                  onClick={() => setRawEmailText(sample)}
                >
                  ลองตัวอย่าง #{idx + 1}
                </button>
              ))}
            </div>

            <textarea
              id="thai-parser-input"
              data-testid="thai-parser-input"
              className="textarea-input"
              placeholder="เช่น แจ้งนักเรียนส่งรายงานฟิสิกส์ อีก 3 วัน ใช้เวลา 2 ชม. ยากมาก"
              value={rawEmailText}
              onChange={(e) => setRawEmailText(e.target.value)}
            />

            {parsedPreview && (
              <div className="parsed-preview" data-testid="parsed-preview-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>ผลวิเคราะห์อัตโนมัติ:</strong>
                  <span className="chip chip-neutral">
                    ความมั่นใจ: {parsedPreview.confidence === 'high' ? 'สูง' : 'ปานกลาง'}
                  </span>
                </div>
                <div>
                  <strong>งาน:</strong> {parsedPreview.title}
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <span>
                    <strong>วิชา:</strong> {subjectMap.get(parsedPreview.subjectId)?.name}
                  </span>
                  <span>
                    <strong>ส่ง:</strong> {formatThaiDateShort(parsedPreview.dueDate)}
                  </span>
                  <span>
                    <strong>เวลา:</strong> {formatDurationThai(parsedPreview.estimatedMinutes)}
                  </span>
                </div>
                <div>
                  <button
                    type="button"
                    data-testid="add-parsed-task-btn"
                    className="btn btn-teal btn-sm"
                    onClick={handleImportParsed}
                  >
                    เพิ่มงานนี้และจัดตารางทันที
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Google Calendar Events -> Day Types */}
        <section className="card">
          <div className="section-heading">
            <h2 className="section-title">
              <Calendar size={18} color="#1A73E8" />
              กิจกรรมจาก Google Calendar (แปลงเป็นวันสำคัญ)
            </h2>
          </div>

          <div className="mini-feed-list">
            {integrations.calendar.events.map((ev) => {
              const meta = DAY_TYPE_META[ev.dayType]
              return (
                <div key={ev.id} className="mini-feed-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: '0.9rem' }}>{ev.title}</strong>
                    <span
                      className="chip"
                      style={{ background: meta.badgeBg, color: meta.badgeColor }}
                    >
                      {meta.shortLabel} ({ev.suggestedHours} ชม.)
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      อีก {ev.dateOffsetDays} วัน · {ev.location ?? 'ปฏิทินโรงเรียน'}
                    </span>
                    {ev.imported ? (
                      <span className="status-pill connected">✓ ใช้ในตารางแล้ว</span>
                    ) : (
                      <button
                        type="button"
                        data-testid={`import-cal-${ev.id}`}
                        className="btn btn-secondary btn-sm"
                        disabled={!integrations.calendar.connected}
                        onClick={() => onImportCalendarEvent(ev.id)}
                      >
                        นำไปตั้งค่าวัน
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      {/* Settings & Data Management */}
      <section className="card" aria-label="ตั้งค่าเวลาว่างเริ่มต้นและจัดการข้อมูล">
        <div className="section-heading">
          <h2 className="section-title">ตั้งค่าชั่วโมงว่างเริ่มต้น & สำรองข้อมูล</h2>
        </div>

        <div className="settings-grid">
          <div className="form-grid">
            <h3 style={{ fontSize: '0.94rem' }}>ชั่วโมงว่างค่าเริ่มต้นตามประเภทวัน</h3>
            {(['school', 'holiday', 'busy', 'free'] as DayType[]).map((dt) => {
              const meta = DAY_TYPE_META[dt]
              return (
                <div
                  key={dt}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: 'var(--bg-surface-alt)',
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '0.88rem', color: meta.badgeColor }}>
                      {meta.label}
                    </strong>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {meta.description}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step={0.5}
                      aria-label={`ชั่วโมงว่างค่าเริ่มต้นของ${meta.label}`}
                      className="text-input mono"
                      style={{ width: 76, padding: '6px 8px', textAlign: 'center' }}
                      value={defaultHoursByDayType[dt]}
                      onChange={(e) =>
                        onUpdateDefaultHours(
                          dt,
                          Math.max(0, Math.min(10, Number(e.target.value) || 0)),
                        )
                      }
                    />
                    <span style={{ fontSize: '0.82rem' }}>ชม.</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="form-grid">
            <h3 style={{ fontSize: '0.94rem' }}>จัดการข้อมูลตัวอย่าง & สำรองไฟล์ (LocalStorage)</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              ข้อมูลทั้งหมดบันทึกอัตโนมัติในเบราว์เซอร์ของคุณ คุณสามารถสำรองเป็นไฟล์ JSON กู้คืน รีเซ็ตกลับเป็นชุดตัวอย่าง หรือล้างงานทั้งหมดเพื่อเริ่มใหม่ได้
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onExportJson}>
                <Download size={15} />
                สำรองข้อมูล (JSON)
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} />
                นำเข้าข้อมูล (JSON)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />

              <button
                type="button"
                data-testid="reset-demo-btn"
                className="btn btn-secondary btn-sm"
                onClick={onResetDemo}
              >
                <RotateCcw size={15} />
                รีเซ็ตข้อมูลตัวอย่าง
              </button>

              <button
                type="button"
                data-testid="clear-all-tasks-btn"
                className="btn btn-danger-ghost btn-sm"
                onClick={onClearAllTasks}
              >
                <Trash2 size={15} />
                ล้างงานทั้งหมด
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
