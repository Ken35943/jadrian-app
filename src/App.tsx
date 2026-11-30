import { useCallback, useEffect, useMemo, useState } from 'react'
import confetti from 'canvas-confetti'
import { AllTasksView } from './components/AllTasksView'
import { CalendarView } from './components/CalendarView'
import { IntegrationsView } from './components/IntegrationsView'
import { MobileNav } from './components/MobileNav'
import { Sidebar } from './components/Sidebar'
import { SubjectModal } from './components/SubjectModal'
import { TaskModal } from './components/TaskModal'
import type { TaskFormValues } from './components/TaskModal'
import { ToastBanner } from './components/ToastBanner'
import type { ToastMessage } from './components/ToastBanner'
import { TodayPlanView } from './components/TodayPlanView'
import { createDemoState, THAI_ENCOURAGEMENTS } from './data/demoData'
import { downloadIcsFile, generateScheduleIcs } from './engine/icsExport'
import {
  createSimulatedIncomingAssignment,
  syncClassroomAssignments,
} from './engine/integrations'
import { computeOptimalSchedule } from './engine/scheduler'
import type {
  AppState,
  AppTab,
  DayConfig,
  DayType,
  SchedulingStrategy,
  Subject,
  Task,
} from './types'
import { addDays, getTodayKey } from './utils/date'
import { playCompletionChime } from './utils/sound'
import {
  clearStoredAppState,
  loadAppState,
  parseImportedStateJson,
  saveAppState,
} from './utils/storage'

export default function App() {
  const todayKey = useMemo(() => getTodayKey(), [])

  const [state, setState] = useState<AppState>(() => loadAppState() ?? createDemoState(todayKey))
  const [activeTab, setActiveTab] = useState<AppTab>('today')
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(todayKey)

  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [modalDefaultDueDate, setModalDefaultDueDate] = useState<string | undefined>(undefined)
  const [subjectModalOpen, setSubjectModalOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  // Persist to localStorage
  useEffect(() => {
    saveAppState(state)
  }, [state])

  // Apply theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme)
  }, [state.theme])

  const pushToast = useCallback(
    (text: string, options?: { undoLabel?: string; onUndo?: () => void }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      setToasts((prev) => [...prev.slice(-1), { id, text, ...options }])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, 4500)
    },
    [],
  )

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const triggerCelebration = useCallback(
    (soundEnabled: boolean) => {
      playCompletionChime(soundEnabled)
      try {
        confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.72 },
          colors: ['#E45735', '#0D9488', '#F59E0B', '#2563EB', '#DB2777'],
        })
      } catch {
        // Safely ignore confetti canvas errors in headless environments
      }
    },
    [],
  )

  // Compute Optimal Schedule reactively
  const schedule = useMemo(
    () =>
      computeOptimalSchedule({
        tasks: state.tasks,
        subjects: state.subjects,
        dayConfigs: state.dayConfigs,
        defaultHoursByDayType: state.defaultHoursByDayType,
        strategy: state.strategy,
        startDate: todayKey,
        horizonDays: 21,
      }),
    [
      state.tasks,
      state.subjects,
      state.dayConfigs,
      state.defaultHoursByDayType,
      state.strategy,
      todayKey,
    ],
  )

  const incompleteCount = useMemo(
    () => state.tasks.filter((t) => !t.completed).length,
    [state.tasks],
  )

  const todayBlocksCount = schedule.dayMap[todayKey]?.blocks.length ?? 0

  const connectedIntegrationsCount = useMemo(() => {
    const { classroom, gmail, calendar } = state.integrations
    return [classroom.connected, gmail.connected, calendar.connected].filter(Boolean).length
  }, [state.integrations])

  // --- Handlers ---
  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }))
  }

  const handleToggleSound = () => {
    setState((prev) => ({
      ...prev,
      gamification: {
        ...prev.gamification,
        soundEnabled: !prev.gamification.soundEnabled,
      },
    }))
  }

  const handleChangeStrategy = (strategy: SchedulingStrategy) => {
    setState((prev) => ({ ...prev, strategy }))
    pushToast(
      strategy === 'balanced'
        ? 'สลับเป็นโหมดสมดุล — เกลี่ยงานลื่นไหลไม่กองคืนสุดท้าย ⚖️'
        : strategy === 'quick-wins'
          ? 'สลับเป็นโหมดเก็บงานง่ายก่อน — ลุยปิดงานไวสร้างแรงฮึด ⚡'
          : 'สลับเป็นโหมดลุยงานใหญ่ก่อน — เคลียร์ตัวท็อปตอนสมองสด 🔥',
    )
  }

  const openAddTaskModal = (dueDate?: string) => {
    setEditingTask(null)
    setModalDefaultDueDate(dueDate)
    setTaskModalOpen(true)
  }

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task)
    setModalDefaultDueDate(undefined)
    setTaskModalOpen(true)
  }

  const handleSaveTask = (values: TaskFormValues, existingTaskId?: string) => {
    if (existingTaskId) {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === existingTaskId
            ? {
                ...t,
                ...values,
              }
            : t,
        ),
      }))
      pushToast(`บันทึกการแก้ไข "${values.title}" และจัดตารางใหม่แล้ว ✏️`)
      return
    }

    const newTask: Task = {
      id: `task-${Date.now()}`,
      title: values.title,
      subjectId: values.subjectId,
      dueDate: values.dueDate,
      estimatedMinutes: values.estimatedMinutes,
      difficulty: values.difficulty,
      importance: values.importance,
      completed: false,
      source: 'manual',
      notes: values.notes || undefined,
      createdAt: new Date().toISOString(),
    }

    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }))
    pushToast(`เพิ่มงาน "${values.title}" และคำนวณตาราง Optimal ใหม่เรียบร้อย ✨`)
  }

  const handleToggleTaskComplete = (taskId: string) => {
    const target = state.tasks.find((t) => t.id === taskId)
    if (!target) return
    const markingDone = !target.completed

    setState((prev) => {
      const updatedTasks = prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              completed: markingDone,
              completedAt: markingDone ? new Date().toISOString() : undefined,
            }
          : t,
      )

      const g = prev.gamification
      let nextCompletedDates = g.completedDates
      let nextStreak = g.streakDays
      let nextTodayCount = g.completedTodayCount

      if (markingDone) {
        nextTodayCount = g.completedTodayCount + 1
        if (!g.completedDates.includes(todayKey)) {
          nextCompletedDates = [...g.completedDates, todayKey]
          nextStreak = g.streakDays + 1
        }
      } else {
        nextTodayCount = Math.max(0, g.completedTodayCount - 1)
      }

      return {
        ...prev,
        tasks: updatedTasks,
        gamification: {
          ...g,
          lastActiveDate: todayKey,
          streakDays: nextStreak,
          completedTodayCount: nextTodayCount,
          completedDates: nextCompletedDates,
        },
      }
    })

    if (markingDone) {
      triggerCelebration(state.gamification.soundEnabled)
      const encouragement =
        THAI_ENCOURAGEMENTS[Math.floor(Math.random() * THAI_ENCOURAGEMENTS.length)]
      pushToast(encouragement)
    } else {
      pushToast(`นำงาน "${target.title}" กลับมาเป็นยังไม่เสร็จแล้ว`)
    }
  }

  const handleCompleteChunk = (taskId: string, minutes: number) => {
    const target = state.tasks.find((t) => t.id === taskId)
    if (!target) return
    const nextDoneMins = (target.completedMinutes ?? 0) + minutes
    const fullyFinished = nextDoneMins >= target.estimatedMinutes - 5

    if (fullyFinished) {
      handleToggleTaskComplete(taskId)
      return
    }

    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, completedMinutes: nextDoneMins } : t,
      ),
    }))
    triggerCelebration(state.gamification.soundEnabled)
    pushToast(`เยี่ยมมาก! เก็บความคืบหน้า "${target.title}" ไปอีก ${minutes} นาที 🎉`)
  }

  const handleDeleteTask = (taskId: string) => {
    const deleted = state.tasks.find((t) => t.id === taskId)
    if (!deleted) return

    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }))

    pushToast(`ลบงาน "${deleted.title}" แล้ว`, {
      undoLabel: 'เลิกทำ',
      onUndo: () => {
        setState((prev) => ({
          ...prev,
          tasks: [deleted, ...prev.tasks],
        }))
      },
    })
  }

  const handleAddSubject = (subject: Subject) => {
    setState((prev) => ({
      ...prev,
      subjects: [...prev.subjects, subject],
    }))
    pushToast(`เพิ่มวิชา "${subject.name}" เรียบร้อยแล้ว ${subject.emoji}`)
  }

  const handleUpdateDayConfig = (dateKey: string, config: DayConfig | null) => {
    setState((prev) => {
      const next = { ...prev.dayConfigs }
      if (config === null) {
        delete next[dateKey]
      } else {
        next[dateKey] = config
      }
      return { ...prev, dayConfigs: next }
    })
  }

  // --- Integration Handlers ---
  const handleToggleServiceConnect = (service: 'classroom' | 'gmail' | 'calendar') => {
    setState((prev) => {
      const curr = prev.integrations[service]
      return {
        ...prev,
        integrations: {
          ...prev.integrations,
          [service]: {
            ...curr,
            connected: !curr.connected,
            lastSyncedAt: !curr.connected ? new Date().toISOString() : curr.lastSyncedAt,
          },
        },
      }
    })
  }

  const handleSyncClassroom = () => {
    const enabledIds = state.integrations.classroom.courses
      .filter((c) => c.enabled)
      .map((c) => c.id)
    const pulled = syncClassroomAssignments(state.tasks, enabledIds, todayKey)

    setState((prev) => ({
      ...prev,
      tasks: [...pulled, ...prev.tasks],
      integrations: {
        ...prev.integrations,
        classroom: {
          ...prev.integrations.classroom,
          lastSyncedAt: new Date().toISOString(),
          syncedCount: prev.integrations.classroom.syncedCount + pulled.length,
        },
      },
    }))

    if (pulled.length > 0) {
      pushToast(`ดึงงานใหม่จาก Google Classroom สำเร็จ ${pulled.length} งาน และจัดตารางใหม่แล้ว 🎓`)
    } else {
      pushToast('ซิงก์ Google Classroom แล้ว — งานทั้งหมดอัปเดตล่าสุดไม่มีงานซ้ำ ✓')
    }
  }

  const handleSimulateNewClassroomTask = () => {
    const incoming = createSimulatedIncomingAssignment(state.tasks, todayKey)
    setState((prev) => ({
      ...prev,
      tasks: [incoming, ...prev.tasks],
      integrations: {
        ...prev.integrations,
        classroom: {
          ...prev.integrations.classroom,
          lastSyncedAt: new Date().toISOString(),
          syncedCount: prev.integrations.classroom.syncedCount + 1,
        },
      },
    }))
    pushToast(`📥 Classroom แจ้งเตือนงานใหม่: "${incoming.title}" — ระบบจัดตารางให้ทันที!`)
  }

  const handleToggleClassroomCourse = (courseId: string) => {
    setState((prev) => ({
      ...prev,
      integrations: {
        ...prev.integrations,
        classroom: {
          ...prev.integrations.classroom,
          courses: prev.integrations.classroom.courses.map((c) =>
            c.id === courseId ? { ...c, enabled: !c.enabled } : c,
          ),
        },
      },
    }))
  }

  const handleImportGmailMessage = (messageId: string) => {
    const msg = state.integrations.gmail.messages.find((m) => m.id === messageId)
    if (!msg || msg.imported) return

    const newTask: Task = {
      id: `task-gm-${Date.now()}-${msg.id}`,
      title: msg.detectedTitle,
      subjectId: msg.detectedSubjectId,
      dueDate: addDays(todayKey, msg.detectedDueOffsetDays),
      estimatedMinutes: msg.detectedMinutes,
      difficulty: msg.detectedDifficulty,
      importance: msg.detectedImportance,
      completed: false,
      source: 'gmail',
      externalId: msg.id,
      notes: `จาก Gmail: ${msg.senderName} — ${msg.subject}`,
      createdAt: new Date().toISOString(),
    }

    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
      integrations: {
        ...prev.integrations,
        gmail: {
          ...prev.integrations.gmail,
          lastSyncedAt: new Date().toISOString(),
          syncedCount: prev.integrations.gmail.syncedCount + 1,
          messages: prev.integrations.gmail.messages.map((m) =>
            m.id === messageId ? { ...m, imported: true } : m,
          ),
        },
      },
    }))
    pushToast(`นำเข้างานจาก Gmail "${msg.detectedTitle}" และจัดตารางใหม่แล้ว ✉️`)
  }

  const handleSyncAllGmail = () => {
    const pending = state.integrations.gmail.messages.filter((m) => !m.imported)
    if (pending.length === 0) return

    const newTasks: Task[] = pending.map((msg, idx) => ({
      id: `task-gm-${Date.now()}-${idx}`,
      title: msg.detectedTitle,
      subjectId: msg.detectedSubjectId,
      dueDate: addDays(todayKey, msg.detectedDueOffsetDays),
      estimatedMinutes: msg.detectedMinutes,
      difficulty: msg.detectedDifficulty,
      importance: msg.detectedImportance,
      completed: false,
      source: 'gmail',
      externalId: msg.id,
      notes: `จาก Gmail: ${msg.senderName} — ${msg.subject}`,
      createdAt: new Date().toISOString(),
    }))

    setState((prev) => ({
      ...prev,
      tasks: [...newTasks, ...prev.tasks],
      integrations: {
        ...prev.integrations,
        gmail: {
          ...prev.integrations.gmail,
          lastSyncedAt: new Date().toISOString(),
          syncedCount: prev.integrations.gmail.syncedCount + newTasks.length,
          messages: prev.integrations.gmail.messages.map((m) => ({ ...m, imported: true })),
        },
      },
    }))
    pushToast(`ดึงงานจาก Gmail ครบ ${newTasks.length} ฉบับ และจัดตารางใหม่เรียบร้อย ✉️`)
  }

  const handleImportCalendarEvent = (eventId: string) => {
    const ev = state.integrations.calendar.events.find((e) => e.id === eventId)
    if (!ev || ev.imported) return
    const targetDate = addDays(todayKey, ev.dateOffsetDays)

    setState((prev) => ({
      ...prev,
      dayConfigs: {
        ...prev.dayConfigs,
        [targetDate]: {
          date: targetDate,
          dayType: ev.dayType,
          availableHours: ev.suggestedHours,
          note: ev.title,
          fromCalendarEvent: true,
        },
      },
      integrations: {
        ...prev.integrations,
        calendar: {
          ...prev.integrations.calendar,
          lastSyncedAt: new Date().toISOString(),
          syncedCount: prev.integrations.calendar.syncedCount + 1,
          events: prev.integrations.calendar.events.map((e) =>
            e.id === eventId ? { ...e, imported: true } : e,
          ),
        },
      },
    }))
    pushToast(`อัปเดตวัน "${ev.title}" เข้าปฏิทินและเกลี่ยตารางใหม่แล้ว 📅`)
  }

  const handlePushToCalendar = () => {
    const count = schedule.allBlocks.length
    setState((prev) => ({
      ...prev,
      integrations: {
        ...prev.integrations,
        calendar: {
          ...prev.integrations.calendar,
          lastSyncedAt: new Date().toISOString(),
          pushedBlocksCount: count,
        },
      },
    }))
    pushToast(`ส่งแผนอ่านหนังสือ ${count} บล็อก ขึ้น Google Calendar (จำลอง) สำเร็จ 📅`)
  }

  const handleExportIcs = () => {
    const ics = generateScheduleIcs(schedule, state.tasks, state.subjects)
    downloadIcsFile(ics, `jadrian-plan-${todayKey}.ics`)
    pushToast('ดาวน์โหลดไฟล์ปฏิทิน .ics เรียบร้อยแล้ว 📅')
  }

  const handleAddParsedTask = (parsed: {
    title: string
    subjectId: string
    dueDate: string
    estimatedMinutes: number
    difficulty: 1 | 2 | 3
    importance: 1 | 2 | 3
    notes: string
  }) => {
    const newTask: Task = {
      id: `task-parsed-${Date.now()}`,
      title: parsed.title,
      subjectId: parsed.subjectId,
      dueDate: parsed.dueDate,
      estimatedMinutes: parsed.estimatedMinutes,
      difficulty: parsed.difficulty,
      importance: parsed.importance,
      completed: false,
      source: 'gmail',
      notes: parsed.notes,
      createdAt: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }))
    pushToast(`เพิ่มงาน "${parsed.title}" จากตัวสแกนข้อความและจัดตารางใหม่แล้ว ✨`)
  }

  const handleUpdateDefaultHours = (dayType: DayType, hours: number) => {
    setState((prev) => ({
      ...prev,
      defaultHoursByDayType: {
        ...prev.defaultHoursByDayType,
        [dayType]: hours,
      },
    }))
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `jadrian-backup-${todayKey}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    pushToast('สำรองข้อมูลทั้งหมดเป็นไฟล์ JSON เรียบร้อยแล้ว 💾')
  }

  const handleImportJson = (jsonText: string) => {
    const parsed = parseImportedStateJson(jsonText)
    if (!parsed) {
      pushToast('ไฟล์ JSON ไม่ถูกต้อง กรุณาเลือกไฟล์สำรองจากจัดเรียน')
      return
    }
    setState(parsed)
    pushToast('กู้คืนข้อมูลจากไฟล์ JSON สำเร็จแล้ว ✨')
  }

  const handleResetDemo = () => {
    clearStoredAppState()
    const fresh = createDemoState(todayKey)
    setState(fresh)
    pushToast('รีเซ็ตกลับเป็นชุดข้อมูลตัวอย่างมัธยม 8 วิชาแล้ว 🔄')
  }

  const handleClearAllTasks = () => {
    setState((prev) => ({
      ...prev,
      tasks: [],
    }))
    pushToast('ล้างรายการงานทั้งหมดเรียบร้อย พร้อมเริ่มจดงานใหม่ได้เลย ✨')
  }

  const handleJumpToCalendarDate = (dateKey: string) => {
    setSelectedCalendarDate(dateKey)
    setActiveTab('calendar')
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        incompleteCount={incompleteCount}
        todayBlocksCount={todayBlocksCount}
        connectedIntegrationsCount={connectedIntegrationsCount}
        gamification={state.gamification}
        theme={state.theme}
        onToggleTheme={handleToggleTheme}
        onToggleSound={handleToggleSound}
        onOpenAddTask={() => openAddTaskModal()}
      />

      <MobileNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        incompleteCount={incompleteCount}
        theme={state.theme}
        onToggleTheme={handleToggleTheme}
        onOpenAddTask={() => openAddTaskModal()}
      />

      <main className="main-content">
        {activeTab === 'today' && (
          <TodayPlanView
            todayKey={todayKey}
            tasks={state.tasks}
            subjects={state.subjects}
            schedule={schedule}
            strategy={state.strategy}
            gamification={state.gamification}
            theme={state.theme}
            onChangeStrategy={handleChangeStrategy}
            onToggleTaskComplete={handleToggleTaskComplete}
            onCompleteChunk={handleCompleteChunk}
            onOpenAddTask={() => openAddTaskModal()}
            onJumpToCalendarDate={handleJumpToCalendarDate}
            onJumpToTasks={() => setActiveTab('tasks')}
          />
        )}

        {activeTab === 'tasks' && (
          <AllTasksView
            todayKey={todayKey}
            tasks={state.tasks}
            subjects={state.subjects}
            schedule={schedule}
            theme={state.theme}
            onToggleTaskComplete={handleToggleTaskComplete}
            onEditTask={openEditTaskModal}
            onDeleteTask={handleDeleteTask}
            onOpenAddTask={() => openAddTaskModal()}
            onOpenSubjectsModal={() => setSubjectModalOpen(true)}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            todayKey={todayKey}
            selectedDate={selectedCalendarDate}
            onSelectDate={setSelectedCalendarDate}
            tasks={state.tasks}
            subjects={state.subjects}
            dayConfigs={state.dayConfigs}
            defaultHoursByDayType={state.defaultHoursByDayType}
            schedule={schedule}
            theme={state.theme}
            onUpdateDayConfig={handleUpdateDayConfig}
            onToggleTaskComplete={handleToggleTaskComplete}
            onOpenAddTaskForDate={(dateKey) => openAddTaskModal(dateKey)}
            onNotify={(msg) => pushToast(msg)}
          />
        )}

        {activeTab === 'integrations' && (
          <IntegrationsView
            todayKey={todayKey}
            subjects={state.subjects}
            integrations={state.integrations}
            defaultHoursByDayType={state.defaultHoursByDayType}
            onToggleServiceConnect={handleToggleServiceConnect}
            onSyncClassroom={handleSyncClassroom}
            onSimulateNewClassroomTask={handleSimulateNewClassroomTask}
            onToggleClassroomCourse={handleToggleClassroomCourse}
            onImportGmailMessage={handleImportGmailMessage}
            onSyncAllGmail={handleSyncAllGmail}
            onImportCalendarEvent={handleImportCalendarEvent}
            onPushToCalendar={handlePushToCalendar}
            onExportIcs={handleExportIcs}
            onAddParsedTask={handleAddParsedTask}
            onUpdateDefaultHours={handleUpdateDefaultHours}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetDemo={handleResetDemo}
            onClearAllTasks={handleClearAllTasks}
          />
        )}
      </main>

      <TaskModal
        isOpen={taskModalOpen}
        editingTask={editingTask}
        subjects={state.subjects}
        defaultDueDate={modalDefaultDueDate}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleSaveTask}
      />

      <SubjectModal
        isOpen={subjectModalOpen}
        subjects={state.subjects}
        onClose={() => setSubjectModalOpen(false)}
        onAddSubject={handleAddSubject}
      />

      <ToastBanner toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
