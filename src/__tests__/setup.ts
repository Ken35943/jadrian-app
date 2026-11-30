import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// Mock canvas-confetti safely in jsdom
vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}))
