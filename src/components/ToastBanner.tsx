export interface ToastMessage {
  id: string
  text: string
  undoLabel?: string
  onUndo?: () => void
}

interface ToastBannerProps {
  toasts: ToastMessage[]
  onDismiss: (id: string) => void
}

export function ToastBanner({ toasts, onDismiss }: ToastBannerProps) {
  if (toasts.length === 0) return null

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast-item" data-testid="toast-message">
          <span>{t.text}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {t.onUndo && (
              <button
                type="button"
                className="toast-undo-btn"
                onClick={() => {
                  t.onUndo?.()
                  onDismiss(t.id)
                }}
              >
                {t.undoLabel ?? 'เลิกทำ'}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
