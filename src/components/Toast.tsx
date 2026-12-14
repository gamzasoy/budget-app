import { useEffect } from 'react'

interface Props {
  message: string
  onDone: () => void
}

/** 화면 위쪽에 잠깐 뜨는 알림 */
export function Toast({ message, onDone }: Props) {
  useEffect(() => {
    const t = setTimeout(onDone, 4000)
    return () => clearTimeout(t)
  }, [message, onDone])

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <button
        type="button"
        role="status"
        onClick={onDone}
        className="animate-pop pointer-events-auto max-w-md rounded-3xl border-2 border-rose-200 bg-white px-5 py-3 text-left font-cute text-ink shadow-cute"
      >
        {message}
      </button>
    </div>
  )
}
