import {
  BookOpenCheck,
  CalendarDays,
  Check,
  Flame,
  Link2,
  ListTodo,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { AppTab, GamificationState, ThemeMode } from '../types'
import { addDays, getThaiWeekdayShort, getTodayKey } from '../utils/date'

interface SidebarProps {
  activeTab: AppTab
  onSelectTab: (tab: AppTab) => void
  incompleteCount: number
  todayBlocksCount: number
  connectedIntegrationsCount: number
  gamification: GamificationState
  theme: ThemeMode
  onToggleTheme: () => void
  onToggleSound: () => void
  onOpenAddTask: () => void
}

export function Sidebar({
  activeTab,
  onSelectTab,
  incompleteCount,
  todayBlocksCount,
  connectedIntegrationsCount,
  gamification,
  theme,
  onToggleTheme,
  onToggleSound,
  onOpenAddTask,
}: SidebarProps) {
  const todayKey = getTodayKey()
  const completedSet = new Set(gamification.completedDates)
  const last7Days = Array.from({ length: 7 }, (_, i) => addDays(todayKey, i - 6))

  return (
    <aside className="sidebar" aria-label="เมนูหลัก">
      <div className="brand-block">
        <div className="brand-mark" aria-hidden="true">
          <BookOpenCheck size={22} strokeWidth={2.3} />
        </div>
        <div>
          <div className="brand-title">จัดเรียน</div>
          <div className="brand-subtitle">JadRian · เพื่อนซี้จัดตารางการบ้าน</div>
        </div>
      </div>

      <button
        id="sidebar-add-task-btn"
        data-testid="add-task-btn"
        type="button"
        className="sidebar-cta"
        onClick={onOpenAddTask}
      >
        <Plus size={18} strokeWidth={2.5} />
        เพิ่มงานใหม่
      </button>

      <nav className="nav-list" aria-label="หน้าต่างๆ ของแอป">
        <button
          id="nav-today"
          type="button"
          className={`nav-item ${activeTab === 'today' ? 'active' : ''}`}
          onClick={() => onSelectTab('today')}
        >
          <Sparkles size={18} />
          <span>แผนวันนี้ (Optimal)</span>
          <span className="nav-badge" data-testid="sidebar-today-blocks-badge">
            {todayBlocksCount}
          </span>
        </button>

        <button
          id="nav-tasks"
          type="button"
          className={`nav-item ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => onSelectTab('tasks')}
        >
          <ListTodo size={18} />
          <span>งานทั้งหมด</span>
          <span
            className="nav-badge"
            data-testid="sidebar-incomplete-count"
            title="จำนวนงานที่ยังไม่เสร็จ"
          >
            {incompleteCount}
          </span>
        </button>

        <button
          id="nav-calendar"
          type="button"
          className={`nav-item ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => onSelectTab('calendar')}
        >
          <CalendarDays size={18} />
          <span>ปฏิทิน & วันสำคัญ</span>
        </button>

        <button
          id="nav-integrations"
          type="button"
          className={`nav-item ${activeTab === 'integrations' ? 'active' : ''}`}
          onClick={() => onSelectTab('integrations')}
        >
          <Link2 size={18} />
          <span>เชื่อมต่อแอป</span>
          <span className="nav-badge">{connectedIntegrationsCount}/3</span>
        </button>
      </nav>

      {/* Gamification: Study Streak Card */}
      <section className="sidebar-streak-card" aria-label="สถิติความต่อเนื่องในการทำงาน">
        <div className="streak-row">
          <span className="streak-flame" data-testid="sidebar-streak-value">
            <Flame size={18} fill="currentColor" />
            ต่อเนื่อง {gamification.streakDays} วัน
          </span>
          <span className="chip chip-neutral mono">วันนี้ {gamification.completedTodayCount} งาน</span>
        </div>

        <div className="streak-dots" aria-label="เช็กอิน 7 วันล่าสุด">
          {last7Days.map((dateKey) => {
            const done = completedSet.has(dateKey)
            return (
              <div key={dateKey} className="streak-dot-col">
                <span className={`streak-dot ${done ? 'filled' : ''}`} aria-hidden="true">
                  {done && <Check size={12} strokeWidth={3} />}
                </span>
                <span>{getThaiWeekdayShort(dateKey)}</span>
              </div>
            )
          })}
        </div>
      </section>

      <div className="sidebar-footer">
        <button
          id="theme-toggle-btn"
          data-testid="theme-toggle-btn"
          type="button"
          className="icon-pill-btn"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? 'สลับเป็นโหมดมืดถนอมสายตา' : 'สลับเป็นโหมดสว่าง'}
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          <span>{theme === 'light' ? 'โหมดมืด' : 'โหมดสว่าง'}</span>
        </button>

        <button
          id="sound-toggle-btn"
          type="button"
          className="icon-pill-btn"
          onClick={onToggleSound}
          aria-label={gamification.soundEnabled ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}
          title={gamification.soundEnabled ? 'เสียงฉลอง: เปิด' : 'เสียงฉลอง: ปิด'}
        >
          {gamification.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
      </div>
    </aside>
  )
}
