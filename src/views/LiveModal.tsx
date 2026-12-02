import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { RULES } from '../config/rules'
import { useNow, fmtCountdown } from '../hooks/useDb'
import { askNotif, notifPermission } from '../services/miscServices'
import Button from '../components/ui/Button'

export default function LiveModal() {
  const { setLiveOpen, toast } = useApp()
  const now = useNow()
  const [, setT] = useState(0)
  useEffect(() => { setT(1) }, [])
  const at = RULES.nextLiveAt ? Date.parse(RULES.nextLiveAt) : NaN
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Prochain Live TikTok">
      <div className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 text-center">
        <button aria-label="Fermer" onClick={() => setLiveOpen(false)} className="float-right"><X className="h-5 w-5" /></button>
        <h2 className="clear-both text-xl font-extrabold">Live Couples en Scène</h2>
        {!isNaN(at) && at > now ? <p className="text-3xl font-extrabold text-brand">{fmtCountdown(at - now)}</p> : <p className="text-sm text-brand-ink/70">La date du prochain Live sera annoncée par l’organisation.</p>}
        <Button className="w-full" variant="secondary" onClick={async () => { const r = notifPermission() === 'granted' ? 'granted' : await askNotif(); toast(r === 'granted' ? 'success' : 'error', r === 'granted' ? 'Rappels du Live activés.' : 'Notifications indisponibles.') }}>Activer le rappel</Button>
        {RULES.tiktokUrl ? <a href={RULES.tiktokUrl} target="_blank" rel="noopener noreferrer" className="block rounded-full bg-brand py-3 text-sm font-semibold text-white">Ouvrir TikTok</a> : <p className="text-xs text-brand-ink/50">Lien TikTok non configuré (VITE_TIKTOK_URL).</p>}
      </div>
    </div>
  )
}
