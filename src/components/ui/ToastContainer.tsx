import { AlertCircle, Check, RefreshCw, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'

export default function ToastContainer() {
  const { toasts, dismiss } = useApp()
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex flex-col gap-3 md:inset-x-auto md:bottom-6 md:right-6 md:w-96" aria-live="polite">
      {toasts.map((t) => {
        const ok = t.kind === 'success'
        return (
          <div key={t.id} role={ok ? 'status' : 'alert'} className={`pointer-events-auto flex animate-slideIn items-center gap-3 rounded-2xl p-4 shadow-card ${ok ? 'bg-white' : 'bg-[#ffe4ec]'}`}>
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-white ${ok ? 'bg-green-500' : 'bg-red-500'}`}>
              {ok ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            </span>
            <p className="flex-1 text-sm font-semibold text-brand-ink">{t.text}</p>
            <button aria-label={ok ? 'Fermer' : 'Actualiser'} onClick={() => (ok ? dismiss(t.id) : window.location.reload())} className="rounded-full p-1 text-brand-ink/60 hover:bg-black/5">
              {ok ? <X className="h-5 w-5" /> : <RefreshCw className="h-5 w-5" />}
            </button>
          </div>
        )
      })}
    </div>
  )
}
