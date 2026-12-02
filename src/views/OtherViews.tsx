import { useEffect, useState } from 'react'
import { Check, Crown } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useDb } from '../hooks/useDb'
import { EVENTS, PLANS } from '../config/rules'
import { logout, updateUser } from '../services/authService'
import { wipe } from '../services/db'
import { askNotif, canInstall, createTransaction, isIos, isStandalone, notifPermission, promptInstall, toggleEvent } from '../services/miscServices'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'
import PhotoPicker from '../components/ui/PhotoPicker'
import { INTERESTS } from '../data/questions'

export function EventsView() {
  const { user, query } = useApp()
  const db = useDb()
  const q = query.trim().toLowerCase()
  const reg = db.registrations[user?.id ?? ''] ?? []
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-extrabold">Événements</h2>
      {EVENTS.filter((e) => e.title.toLowerCase().includes(q)).map((e) => {
        const on = reg.includes(e.id)
        return (
          <div key={e.id} className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-pink-100 to-pink-200 p-4 shadow-card">
            <span className="text-4xl">🏆</span>
            <div className="flex-1"><b className="block">{e.title}</b><span className="text-sm text-brand-ink/70">{e.date}</span></div>
            <Button variant={on ? 'success' : 'primary'} className="!px-4 !py-2" onClick={() => user && toggleEvent(user.id, e.id)}>{on ? 'Inscrit ✓' : 'Participer'}</Button>
          </div>
        )
      })}
    </div>
  )
}

export function SubscriptionView() {
  const { user, toast } = useApp()
  const db = useDb()
  const [plan, setPlan] = useState('monthly_5000')
  const [op, setOp] = useState('Orange Money')
  const [phone, setPhone] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const txs = db.transactions.filter((t) => t.userId === user?.id).reverse()
  const pay = () => {
    if (!user || busy) return
    setBusy(true)
    try { createTransaction(user.id, plan, op, phone); setErr(''); toast('error', 'Paiement non effectué : aucun prestataire configuré.') } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Crown className="text-yellow-500" />Abonnement</h2>
      <p className="rounded-2xl bg-white p-3 text-sm shadow-card">La création d’un compte et d’un duo reste gratuite. −30 % sur les formules annuelles. Aucun essai gratuit.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {PLANS.map((p) => (
          <button key={p.id} aria-pressed={plan === p.id} onClick={() => setPlan(p.id)} className={`rounded-3xl bg-white p-5 text-left shadow-card ${plan === p.id ? 'ring-4 ring-brand' : ''}`}>
            <b>{p.label}</b>
            <p className="text-2xl font-extrabold text-brand">{p.price.toLocaleString('fr-FR')} FCFA<span className="text-sm font-semibold"> / {p.discount ? 'an' : 'mois'}</span></p>
            {p.discount ? <span className="text-xs"><s className="text-brand-ink/50">{p.base.toLocaleString('fr-FR')} FCFA</s> <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700">−30 %</span></span> : <span className="text-xs text-brand-ink/60">Sans réduction</span>}
          </button>
        ))}
      </div>
      <div className="space-y-3 rounded-3xl bg-white p-5 shadow-card">
        <div className="grid grid-cols-2 gap-2">{['Orange Money', 'MTN Mobile Money'].map((o) => <button key={o} aria-pressed={op === o} onClick={() => setOp(o)} className={`rounded-2xl border-2 p-3 text-sm font-bold ${op === o ? 'border-brand bg-lilac-100' : 'border-transparent bg-lilac-100/50'}`}>{o}</button>)}</div>
        <Field label="Numéro Mobile Money" inputMode="tel" placeholder="6XX XX XX XX" value={phone} onChange={(e) => setPhone(e.target.value)} error={err} />
        <Button className="w-full" variant={busy ? 'loading' : 'primary'} onClick={pay}>Payer</Button>
        <p className="text-xs text-brand-ink/60">L’intégration du prestataire de paiement n’est pas encore configurée : aucune transaction ne peut aboutir pour le moment.</p>
      </div>
      {txs.length > 0 && <div className="space-y-2">{txs.map((t) => <p key={t.id} className="rounded-2xl bg-red-50 p-3 text-xs text-red-700"><b>Échec</b> · {t.amount.toLocaleString('fr-FR')} FCFA · {t.operator} · {new Date(t.createdAt).toLocaleString('fr-FR')}<br />{t.reason}</p>)}</div>}
    </div>
  )
}

export function SettingsView() {
  const { user, go, toast } = useApp()
  const [, setTick] = useState(0)
  const [f, setF] = useState({ firstName: user?.firstName ?? '', birthDate: user?.birthDate ?? '', gender: user?.gender ?? '', city: user?.city ?? '', bio: user?.bio ?? '', avatar: user?.avatar ?? '', interests: user?.interests ?? [] })
  const [err, setErr] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  useEffect(() => { const h = () => setTick((t) => t + 1); window.addEventListener('bdl-pwa', h); return () => window.removeEventListener('bdl-pwa', h) }, [])
  if (!user) return null
  const save = () => {
    const er: Record<string, string> = {}
    if (!f.firstName.trim()) er.firstName = 'Votre prénom est requis.'
    if (!f.birthDate || isNaN(Date.parse(f.birthDate)) || Date.parse(f.birthDate) > Date.now()) er.birthDate = 'Date de naissance invalide.'
    if (!f.city.trim()) er.city = 'Votre localisation est requise.'
    setErr(er)
    if (Object.keys(er).length || saving) return
    setSaving(true)
    try { updateUser(user.id, f as never); toast('success', 'Profil enregistré avec succès !') } catch (e) { toast('error', (e as Error).message) } finally { setSaving(false) }
  }
  const tog = (i: string) => setF((s) => ({ ...s, interests: s.interests.includes(i) ? s.interests.filter((x) => x !== i) : [...s.interests, i] }))
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h2 className="text-2xl font-extrabold">Paramètres</h2>
      <div className="space-y-3 rounded-3xl bg-white p-5 shadow-card">
        <PhotoPicker label="Photo de profil" value={f.avatar} onChange={(avatar) => setF({ ...f, avatar })} />
        <Field label="Prénom" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} error={err.firstName} />
        <Field label="Date de naissance" type="date" value={f.birthDate} onChange={(e) => setF({ ...f, birthDate: e.target.value })} error={err.birthDate} />
        <div><label htmlFor="sx" className="mb-1 block text-sm font-semibold">Sexe</label><select id="sx" value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value as never })} className="w-full rounded-full bg-lilac-100 px-4 py-3 text-sm"><option value="">—</option><option value="femme">Femme</option><option value="homme">Homme</option><option value="autre">Autre</option></select></div>
        <Field label="Localisation" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} error={err.city} />
        <Field label="Présentation" maxLength={140} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
        <div className="flex flex-wrap gap-2">{INTERESTS.map((i) => <button type="button" key={i} aria-pressed={f.interests.includes(i)} onClick={() => tog(i)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${f.interests.includes(i) ? 'bg-brand text-white' : 'bg-lilac-100 text-brand'}`}>{i}</button>)}</div>
        <Button className="w-full" variant={saving ? 'loading' : 'primary'} onClick={save}>Enregistrer</Button>
      </div>
      <div className="space-y-2 rounded-3xl bg-white p-5 shadow-card">
        <b>Notifications</b>
        {(['games', 'duo', 'results', 'live'] as const).map((k) => <label key={k} className="flex items-center justify-between text-sm"><span>{{ games: 'Rappels des jeux', duo: 'Notifications du duo', results: 'Résultats et classements', live: 'Rappels du Live' }[k]}</span><input type="checkbox" className="h-5 w-5 accent-[#581c87]" checked={user.notif[k]} onChange={(e) => updateUser(user.id, { notif: { ...user.notif, [k]: e.target.checked } })} /></label>)}
        <Button variant="secondary" onClick={async () => { const r = await askNotif(); toast(r === 'granted' ? 'success' : 'error', r === 'granted' ? 'Notifications activées.' : 'Notifications refusées ou indisponibles.') }}>Autoriser dans le navigateur ({notifPermission() === 'granted' ? 'activé' : 'non activé'})</Button>
      </div>
      <div className="space-y-2 rounded-3xl bg-white p-5 text-sm shadow-card">
        <b>Application</b>
        {isStandalone() ? <p className="font-semibold text-green-700">Installée ✓</p> : canInstall() ? <Button onClick={() => promptInstall()}>Installer l’application</Button> : <p>{isIos() ? 'iPhone : dans Safari, Partager puis « Sur l’écran d’accueil ».' : 'Android : menu ⋮ de Chrome puis « Installer l’application ».'}</p>}
      </div>
      <Button variant="secondary" className="w-full" onClick={() => { logout(); go('landing') }}>Se déconnecter</Button>
      <Button className="w-full" onClick={() => window.confirm('Effacer toutes les données locales de cette démo ?') && (wipe(), go('landing'))}>Réinitialiser les données locales</Button>
    </div>
  )
}
