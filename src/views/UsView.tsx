import { Clock, Crown, Image as ImageIcon, LogOut, Settings, Users } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp, View } from '../context/AppContext'
import { useDb } from '../hooks/useDb'
import { duoLabel, leaveDuo, STATUS_LABEL, updateDuo } from '../services/duoService'
import { assets } from '../constants/assets'
import DuoManager from '../components/DuoManager'
import Button from '../components/ui/Button'
import Img from '../components/ui/Img'
import PhotoPicker from '../components/ui/PhotoPicker'

export default function UsView() {
  const { user, duo, partner, go, toast } = useApp()
  const db = useDb()
  if (!user) return null
  const links: [string, View, typeof ImageIcon][] = [['Timeline', 'timeline', ImageIcon], ['Mur des 10', 'wall', Crown], ['Paramètres', 'settings', Settings]]
  const days = duo?.activatedAt ? Math.max(1, Math.ceil((Date.now() - duo.activatedAt) / 86400000)) : 0
  const mask = 'radial-gradient(ellipse 80% 85% at 50% 50%, black 60%, transparent 98%)'
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="grid grid-cols-3 gap-3">{links.map(([l, v, I]) => <button key={v} onClick={() => go(v)} className="flex flex-col items-center gap-1 rounded-2xl bg-white p-3 text-xs font-bold shadow-card"><I className="h-6 w-6 text-brand" />{l}</button>)}</div>
      {!duo || duo.status === 'pending' ? (
        <div className="rounded-3xl bg-gradient-to-b from-lilac-300 to-lilac-200 p-5"><h1 className="mb-4 text-center text-2xl font-extrabold">Espace Nous</h1><DuoManager /></div>
      ) : (
        <section className="rounded-3xl bg-gradient-to-b from-lilac-300 to-lilac-200 p-4 text-center shadow-card">
          <motion.div animate={{ y: [-6, 6, -6] }} transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }} style={{ WebkitMaskImage: mask, maskImage: mask }}>
            <Img src={duo.photo || assets.coupleHeartFrame} alt="Photo du duo" className="mx-auto h-60 w-full object-cover mix-blend-multiply md:h-72" />
          </motion.div>
          <h1 className="mt-3 text-xl font-extrabold">{duoLabel(db, duo)} ❤️</h1>
          <p className="text-sm text-brand-ink/70">Statut : <b>{STATUS_LABEL[duo.status]}</b> · Créé le {new Date(duo.createdAt).toLocaleDateString('fr-FR')}{days > 0 && ` · ${days} jour${days > 1 ? 's' : ''} de participation`}</p>
          <div className="mt-4 grid grid-cols-2 gap-3 text-left">
            {[user, partner].map((p, i) => p && <div key={i} className="flex items-center gap-2 rounded-2xl bg-white p-3"><Img src={p.avatar} alt={p.firstName} className="h-10 w-10 rounded-full object-cover" /><p className="min-w-0 text-xs"><b className="block truncate text-sm">{p.firstName}</b>{p.city}</p></div>)}
          </div>
          <div className="mt-4"><PhotoPicker label="Changer la photo du duo" value={duo.photo} onChange={(photo) => updateDuo(duo.id, { photo }).catch((e) => toast('error', (e as Error).message))} round={false} /></div>
          <div className="mt-3"><label className="text-xs font-semibold" htmlFor="dn">Nom du duo (facultatif)</label><input id="dn" defaultValue={duo.name} onBlur={(e) => e.target.value.trim() !== duo.name && updateDuo(duo.id, { name: e.target.value.trim() }).catch((x) => toast('error', (x as Error).message))} maxLength={30} className="mt-1 w-full rounded-full bg-white px-4 py-2 text-center text-sm outline-none" /></div>
          <div className="mt-4 space-y-1 rounded-2xl bg-white p-3 text-left text-xs"><b className="flex items-center gap-1 text-sm"><Clock className="h-4 w-4" />Historique</b>{[...duo.log].reverse().map((l, i) => <p key={i}>{new Date(l.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })} · {l.text}</p>)}</div>
          <Button variant="secondary" className="mt-4" icon={<LogOut className="h-4 w-4" />} onClick={() => window.confirm('Quitter ce duo ? L’historique est conservé.') && leaveDuo().catch((e) => toast('error', (e as Error).message))}>Quitter le duo</Button>
        </section>
      )}
      <p className="flex items-center justify-center gap-1 text-xs text-brand-ink/50"><Users className="h-3 w-3" />Un seul duo actif par utilisateur.</p>
    </div>
  )
}
