import { useEffect, type ReactNode } from 'react'

interface Props {
  label: string
  onClose: () => void
  children: ReactNode
  /** 펼친 화면에서 넓게 */
  wide?: boolean
}

/** 아래에서 올라오는 시트 (펼친 화면에서는 가운데 팝업) */
export function Modal({ label, onClose, children, wide }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-scrim/30 backdrop-blur-[2px] wide:items-center wide:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`animate-pop flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-[32px] bg-cream wide:max-h-[90dvh] wide:rounded-[32px] ${
          wide ? 'wide:max-w-2xl' : 'wide:max-w-md'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-rose-200 wide:hidden" />
        {children}
      </div>
    </div>
  )
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="닫기"
      className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-ink-soft shadow-soft"
    >
      ✕
    </button>
  )
}
