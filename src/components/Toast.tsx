import { useEffect } from 'react'

export interface ToastData {
  message: string
  /** 알림 옆 버튼 (예: 되돌리기) */
  action?: { label: string; run: () => void }
}

interface Props extends ToastData {
  onDone: () => void
}

/** 화면 위쪽에 잠깐 뜨는 알림 */
export function Toast({ message, action, onDone }: Props) {
  useEffect(() => {
    const t = setTimeout(onDone, action ? 5000 : 4000)
    return () => clearTimeout(t)
  }, [message, action, onDone])

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div
        role="status"
        className="animate-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-3xl border-2 border-rose-200 bg-white py-2 pr-2 pl-5 font-cute text-ink shadow-cute"
      >
        <button type="button" onClick={onDone} className="py-1 text-left">
          {message}
        </button>
        {action ? (
          <button
            type="button"
            onClick={() => {
              action.run()
              onDone()
            }}
            className="press shrink-0 rounded-full bg-rose-50 px-3 py-1.5 text-sm text-rose-500"
          >
            {action.label}
          </button>
        ) : (
          <span className="w-2" />
        )}
      </div>
    </div>
  )
}
