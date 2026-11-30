import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { STORAGE_KEY } from '../utils/storage'

describe('JadRian App Integration Tests', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('displays live incomplete task count and updates it on Add, Complete, Delete, and Undo', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Demo state begins with 8 incomplete tasks and 1 completed task
    expect(screen.getByTestId('hero-incomplete-count')).toHaveTextContent('8')
    expect(screen.getByTestId('sidebar-incomplete-count')).toHaveTextContent('8')

    // 1. Add a new task
    await user.click(screen.getByTestId('add-task-btn'))
    await user.type(screen.getByTestId('task-title-input'), 'การบ้านทดสอบฟิสิกส์บทที่ 5')
    await user.click(screen.getByTestId('task-submit-btn'))

    expect(screen.getByTestId('hero-incomplete-count')).toHaveTextContent('9')
    expect(screen.getByTestId('sidebar-incomplete-count')).toHaveTextContent('9')

    // 2. Navigate to All Tasks view and locate our newly created task
    await user.click(document.getElementById('nav-tasks')!)
    expect(screen.getByTestId('tasks-view-incomplete-count')).toHaveTextContent('9')
    expect(screen.getByText('การบ้านทดสอบฟิสิกส์บทที่ 5')).toBeInTheDocument()

    // 3. Mark the new task complete -> incomplete count returns to 8
    const taskCard = screen.getByText('การบ้านทดสอบฟิสิกส์บทที่ 5').closest('article')!
    const checkBtn = within(taskCard).getByRole('button', { name: /ทำเครื่องหมายว่าเสร็จ/ })
    await user.click(checkBtn)

    expect(screen.getByTestId('tasks-view-incomplete-count')).toHaveTextContent('8')

    // 4. Delete an incomplete demo task (task-1) -> count becomes 7, then click Undo -> back to 8
    await user.click(screen.getByTestId('task-delete-task-1'))
    expect(screen.getByTestId('tasks-view-incomplete-count')).toHaveTextContent('7')

    const undoBtn = screen.getByRole('button', { name: 'เลิกทำ' })
    await user.click(undoBtn)
    expect(screen.getByTestId('tasks-view-incomplete-count')).toHaveTextContent('8')
  })

  it('allows switching scheduling strategy and expanding block explainability', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Switch strategies
    await user.click(screen.getByTestId('strategy-quick-wins'))
    expect(screen.getByTestId('strategy-quick-wins')).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByTestId('strategy-eat-the-frog'))
    expect(screen.getByTestId('strategy-eat-the-frog')).toHaveAttribute('aria-checked', 'true')

    // Expand "ทำไมจัดแบบนี้?" on first scheduled block
    const explainButtons = screen.getAllByRole('button', { name: /ทำไมจัดแบบนี้/ })
    expect(explainButtons.length).toBeGreaterThan(0)
    await user.click(explainButtons[0])
    expect(screen.getByText('ความเร่งด่วน')).toBeInTheDocument()
  })

  it('rebalances schedule immediately when Today is marked as Busy (0 hours) in Calendar', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Navigate to Calendar view (selectedDate defaults to Today)
    await user.click(document.getElementById('nav-calendar')!)
    await user.click(screen.getByTestId('daytype-btn-busy'))
    await user.click(screen.getByTestId('quick-hours-0'))

    expect(screen.getByTestId('inspector-hours-value')).toHaveTextContent('0.0 ชม.')
    expect(screen.getByTestId('inspector-no-blocks')).toBeInTheDocument()

    // Return to Today view and confirm Today shows 0 blocks and empty rest-day state
    await user.click(document.getElementById('nav-today')!)
    expect(screen.getByTestId('today-empty-state')).toBeInTheDocument()
  })

  it('syncs Classroom, simulates incoming teacher assignment, imports Gmail, and parses Thai text', async () => {
    const user = userEvent.setup()
    render(<App />)

    const initialIncomplete = Number(screen.getByTestId('sidebar-incomplete-count').textContent)

    await user.click(document.getElementById('nav-integrations')!)

    // Sync extra Classroom assignments
    await user.click(screen.getByTestId('classroom-sync-btn'))
    const afterClassroomSync = Number(screen.getByTestId('sidebar-incomplete-count').textContent)
    expect(afterClassroomSync).toBeGreaterThan(initialIncomplete)

    // Simulate live incoming Classroom task
    await user.click(screen.getByTestId('simulate-classroom-btn'))
    expect(Number(screen.getByTestId('sidebar-incomplete-count').textContent)).toBe(
      afterClassroomSync + 1,
    )

    // Import one detected Gmail assignment
    await user.click(screen.getByTestId('import-gmail-gm-bio-02'))
    expect(Number(screen.getByTestId('sidebar-incomplete-count').textContent)).toBe(
      afterClassroomSync + 2,
    )

    // Use Thai NLP announcement parser
    await user.type(
      screen.getByTestId('thai-parser-input'),
      'ฝากส่งรายงานชีววิทยา พรุ่งนี้ 90 นาที ยากมาก',
    )
    expect(screen.getByTestId('parsed-preview-box')).toBeInTheDocument()
    await user.click(screen.getByTestId('add-parsed-task-btn'))
    expect(Number(screen.getByTestId('sidebar-incomplete-count').textContent)).toBe(
      afterClassroomSync + 3,
    )

    // Verify localStorage persistence
    const savedRaw = window.localStorage.getItem(STORAGE_KEY)
    expect(savedRaw).toBeTruthy()
    expect(savedRaw).toContain('รายงานชีววิทยา')
  })
})
