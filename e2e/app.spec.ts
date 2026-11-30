import { expect, test } from '@playwright/test'
import path from 'node:path'

const SCREENSHOT_DIR =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/7117544a-8135-4853-9e00-8a240edfc6bc/scratch/screenshots'

test.describe('JadRian E2E User Journeys', () => {
  test('full homework workflow, strategy optimization, Day-Type rebalancing, integrations, and dark mode', async ({
    page,
  }, testInfo) => {
    const isMobile = testInfo.project.name === 'mobile-chrome'
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(err.message))

    await page.goto('/')
    await page.evaluate(() => localStorage.clear())
    await page.reload()

    // Verify no horizontal overflow on initial load
    const initialOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
    )
    expect(initialOverflow).toBe(false)

    // Check initial incomplete count = 8
    await expect(page.getByTestId('hero-incomplete-count')).toHaveText('8')
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-01-today-light.png`),
      fullPage: true,
    })

    // 1. Add a new task via modal
    if (isMobile) {
      await page.getByTestId('mobile-add-task-btn').click()
    } else {
      await page.getByTestId('add-task-btn').click()
    }
    await page.getByTestId('task-title-input').fill('สรุปสูตรเคมีอินทรีย์ ม.5')
    await page.getByTestId('task-submit-btn').click()
    await expect(page.getByTestId('hero-incomplete-count')).toHaveText('9')

    // 2. Test Optimal Strategy Switcher + Explainability
    await page.getByTestId('strategy-quick-wins').click()
    await expect(page.getByTestId('strategy-quick-wins')).toHaveAttribute('aria-checked', 'true')
    const firstExplainBtn = page.locator('[data-testid^="explain-btn-"]').first()
    await firstExplainBtn.click()
    await expect(page.locator('[data-testid^="explain-box-"]').first()).toBeVisible()

    // 3. Complete a task from Today view -> incomplete count drops to 8
    const firstCheckBtn = page.locator('[data-testid^="today-check-"]').first()
    await firstCheckBtn.click()
    await expect(page.getByTestId('hero-incomplete-count')).toHaveText('8')

    // 4. Open All Tasks view, search & delete the created task
    if (isMobile) {
      await page.getByTestId('mobile-nav-tasks').click()
    } else {
      await page.locator('#nav-tasks').click()
    }
    await expect(page.getByTestId('tasks-view-incomplete-count')).toHaveText('8')
    await page.getByTestId('tasks-search-input').fill('เคมีอินทรีย์')
    await expect(page.getByRole('heading', { name: 'สรุปสูตรเคมีอินทรีย์ ม.5' })).toBeVisible()
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-02-tasks.png`),
      fullPage: true,
    })
    await page.locator('[data-testid^="task-delete-"]').first().click()
    await expect(page.getByTestId('tasks-view-incomplete-count')).toHaveText('7')

    // 5. Open Calendar view -> verify calendar grid & Day-Type rebalancing
    if (isMobile) {
      await page.getByTestId('mobile-nav-calendar').click()
    } else {
      await page.locator('#nav-calendar').click()
    }
    await expect(page.getByTestId('calendar-grid')).toBeVisible()
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-03-calendar.png`),
      fullPage: true,
    })

    // Set selected day (Today) to Busy 0h -> blocks must clear immediately
    await page.getByTestId('daytype-btn-busy').click()
    await page.getByTestId('quick-hours-0').click()
    await expect(page.getByTestId('inspector-no-blocks')).toBeVisible()

    // 6. Open Integrations Hub -> test Classroom simulator + Gmail import + Thai parser
    if (isMobile) {
      await page.getByTestId('mobile-nav-integrations').click()
    } else {
      await page.locator('#nav-integrations').click()
    }
    await expect(page.getByTestId('integration-card-classroom')).toBeVisible()
    await expect(page.getByTestId('integration-card-gmail')).toBeVisible()
    await page.getByTestId('simulate-classroom-btn').click()
    await page.getByTestId('import-gmail-gm-bio-02').click()
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-04-integrations.png`),
      fullPage: true,
    })

    // 7. Toggle Dark Mode & check reload persistence + zero overflow
    if (isMobile) {
      await page.locator('#mobile-theme-toggle').click()
      await page.getByTestId('mobile-nav-today').click()
    } else {
      await page.getByTestId('theme-toggle-btn').click()
      await page.locator('#nav-today').click()
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-05-today-dark.png`),
      fullPage: true,
    })

    // Reload and verify dark mode & task count persisted in localStorage
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByTestId('hero-incomplete-count')).toHaveText('9')

    const finalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
    )
    expect(finalOverflow).toBe(false)
    expect(consoleErrors).toEqual([])
  })
})
