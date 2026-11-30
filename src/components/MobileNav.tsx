import {
  BookOpenCheck,
  CalendarDays,
  Link2,
  ListTodo,
  Moon,
  Plus,
  Sparkles,
  Sun,
} from 'lucide-react'
import type { AppTab, ThemeMode } from '../types'

interface MobileNavProps {
  activeTab: AppTab
  onSelectTab: (tab: AppTab) => void
  incompleteCount: number
  theme: ThemeMode
  onToggleTheme: () => void
  onOpenAddTask: () => void
}

export function MobileNav({
  activeTab,
  onSelectTab,
  incompleteCount,
  theme,
  onToggleTheme,
  onOpenAddTask,
}: MobileNavProps) {
  return (
    <>
      <header className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div
            className="brand-mark"
            style={{ width: 34, height: 34, borderRadius: 10 }}
            aria-hidden="true"
          >
            <BookOpenCheck size={18} strokeWidth={2.4} />
          </div>
          <span className="brand-title" style={{ fontSize: '1.08rem' }}>
            จัดเรียน
          </span>
        </div>

        <div className="mobile-header-right">
          <span
            className="mobile-incomplete-pill mono"
            data-testid="mobile-incomplete-count"
          >
            ค้าง {incompleteCount} งาน
          </span>
          <button
            id="mobile-theme-toggle"
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label="สลับโหมดสี"
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="เมนูมือถือ">
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'today' ? 'active' : ''}`}
          onClick={() => onSelectTab('today')}
          data-testid="mobile-nav-today"
        >
          <Sparkles size={20} />
          <span>วันนี้</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => onSelectTab('tasks')}
          data-testid="mobile-nav-tasks"
        >
          <ListTodo size={20} />
          <span>งาน ({incompleteCount})</span>
        </button>

        <button
          type="button"
          className="mobile-fab"
          onClick={onOpenAddTask}
          aria-label="เพิ่มงานใหม่"
          data-testid="mobile-add-task-btn"
        >
          <Plus size={24} strokeWidth={2.6} />
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => onSelectTab('calendar')}
          data-testid="mobile-nav-calendar"
        >
          <CalendarDays size={20} />
          <span>ปฏิทิน</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'integrations' ? 'active' : ''}`}
          onClick={() => onSelectTab('integrations')}
          data-testid="mobile-nav-integrations"
        >
          <Link2 size={20} />
          <span>เชื่อมต่อ</span>
        </button>
      </nav>
    </>
  )
}
