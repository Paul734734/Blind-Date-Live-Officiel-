import { useState } from 'react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'
import { updateUser, updateUserQuiet } from '../services/authService'
import { askNotif, canInstall, isIos, isStandalone, notifPermission, promptInstall } from '../services/miscServices'
import { DISCOVERY, INTERESTS } from '../data/questions'
import { PLANS } from '../config/rules'
import { useDb } from '../hooks/useDb'
import BrandLogo from '../components/BrandLogo'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'
import PhotoPicker from '../components/ui/PhotoPicker'
import DuoManager from '../components/DuoManager'

const TITLES = ['Bienvenue', 'Qui es-tu ?', 'Comment nous as-tu connus ?', 'Notifications', 'Ton duo', 'Confirmation du duo', 'Installer l’application', 'Les compétitions', 'Abonnement']

export default function OnboardingFlow() {
  const { user, duo, go, toast } = useApp()
  useDb()
  const [step, setStep] = useState(Math.min(user?.onboardingStep ?? 0, 8))
  const [f, setF] = useState({ firstName: user?.firstName ?? '', birthDate: user?.birthDate ?? '', gender: user?.gender ?? '', city: user?.city ?? '', bio: user?.bio ?? '', avatar: user?.avatar ?? '', interests: user?.interests ?? [] })
  const [err, setErr] = useState<Record<string, string>>({})
  if (!user) return null

  const to = (n: number) => { setStep(n); updateUserQuiet(user.id, { onboardingStep: n }) }
  const next = () => (step === 8 ? finish() : to(step + 1))
  const finish = async () => { try { await updateUser(user.id, { onboardingDone: true, onboardingStep: 8 }); go('dashboard') } catch (e) { toast('error', (e as Error).message) } }
  const validateInfo = () => {
    const er: Record<string, string> = {}
    if (!f.firstName.trim()) er.firstName = 'Votre prénom est requis.'
    const t = Date.parse(f.birthDate)
    if (!f.birthDate || isNaN(t) || t > Date.now()) er.birthDate = 'Date de naissance invalide.'
    if (!f.gender) er.gender = 'Veuillez choisir une option.'
    if (!f.city.trim()) er.city = 'Votre localisation est requise.'
    setErr(er)
    if (Object.keys(er).length) return
    updateUser(user.id, { ...f, firstName: f.firstName.trim(), city: f.city.trim() } as never).then(next).catch((e) => toast('error', (e as Error).message))
  }
  const toggleInterest = (i: string) => setF((s) => ({ ...s, interests: s.interests.includes(i) ? s.interests.filter((x) => x !== i) : [...s.interests, i] }))

  return (
    <div className="min-h-screen px-4 pb-10 pt-6">
      <div className="mx-auto mb-4 flex max-w-xl items-center justify-between"><BrandLogo className="h-14 w-auto" /><span className="text-sm font-semibold text-brand">{step + 1}/9</span></div>
      <div className="mx-auto mb-6 h-2 max-w-xl overflow-hidden rounded-full bg-white"><motion.div className="h-full bg-brand" animate={{ width: `${((step + 1) / 9) * 100}%` }} /></div>
      <motion.div key={step} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-xl space-y-4">
        <h1 className="text-center text-2xl font-extrabold">{TITLES[step]}</h1>

        {step === 0 && <div className="space-y-3 text-center"><p className="text-lg font-bold text-brand">Votre couple, votre défi, votre victoire !</p><p>Le rendez-vous des couples qui aiment relever des défis !</p><ul className="space-y-2 rounded-3xl bg-white p-5 text-left text-sm shadow-card"><li>🎮 Un jeu chaque soir à 20h00, à jouer dans les 24 h</li><li>🏆 Un classement de couples, Top 6 chaque vendredi</li><li>📺 Des émissions TikTok Live pour les qualifiés</li></ul></div>}

        {step === 1 && (
          <div className="space-y-3">
            <PhotoPicker label="Photo de profil" value={f.avatar} onChange={(avatar) => setF({ ...f, avatar })} />
            <Field label="Prénom" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} error={err.firstName} />
            <Field label="Date de naissance" type="date" value={f.birthDate} onChange={(e) => setF({ ...f, birthDate: e.target.value })} error={err.birthDate} />
            <div><label htmlFor="sexe" className="mb-1 block text-sm font-semibold">Sexe</label>
              <select id="sexe" value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value as never })} className="w-full rounded-full bg-white px-4 py-3 text-sm shadow-card"><option value="">Choisir…</option><option value="femme">Femme</option><option value="homme">Homme</option><option value="autre">Autre</option></select>
              {err.gender && <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{err.gender}</p>}</div>
            <Field label="Localisation" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} error={err.city} />
            <Field label="Présentation (facultatif)" maxLength={140} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
            <div className="flex flex-wrap gap-2">{INTERESTS.map((i) => <button type="button" key={i} aria-pressed={f.interests.includes(i)} onClick={() => toggleInterest(i)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${f.interests.includes(i) ? 'bg-brand text-white' : 'bg-white text-brand'}`}>{i}</button>)}</div>
          </div>
        )}

        {step === 2 && <div className="grid gap-2">{DISCOVERY.map((d) => <Button key={d} variant="secondary" className={user.discovery === d ? '!bg-lilac-200' : ''} onClick={() => { updateUserQuiet(user.id, { discovery: d }); to(3) }}>{d}</Button>)}</div>}

        {step === 3 && (
          <div className="space-y-3">
            {(['games', 'duo', 'results', 'live'] as const).map((k) => (
              <label key={k} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-card"><span className="font-semibold">{{ games: 'Rappels des jeux', duo: 'Notifications du duo', results: 'Résultats et classements', live: 'Rappels du Live' }[k]}</span>
                <input type="checkbox" className="h-5 w-5 accent-[#581c87]" checked={user.notif[k]} onChange={(e) => updateUserQuiet(user.id, { notif: { ...user.notif, [k]: e.target.checked } })} /></label>
            ))}
            <Button className="w-full" onClick={async () => { const r = await askNotif(); toast(r === 'granted' ? 'success' : 'error', r === 'granted' ? 'Notifications activées.' : 'Notifications non autorisées par le navigateur.') }}>Autoriser les notifications ({notifPermission() === 'granted' ? 'activées' : 'à activer'})</Button>
          </div>
        )}

        {step === 4 && <DuoManager />}

        {step === 5 && (duo?.status === 'active' || duo?.status === 'qualified'
          ? <motion.p initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="rounded-3xl bg-white p-8 text-center text-2xl font-extrabold text-brand shadow-card">TON DUO EST PRÊT ❤️</motion.p>
          : <p className="rounded-3xl bg-white p-6 text-center text-sm shadow-card">{duo ? 'Votre duo n’est pas encore confirmé par les deux partenaires. Vous pourrez reprendre depuis la page Espace Nous.' : 'Aucun duo pour le moment. Vous pourrez en créer ou en rejoindre un depuis Espace Nous.'}</p>)}

        {step === 6 && (
          <div className="space-y-3 text-center">
            {isStandalone() ? <p className="rounded-2xl bg-green-100 p-4 font-semibold text-green-800">Application déjà installée ✓</p> : canInstall()
              ? <Button onClick={() => promptInstall()}>Installer l’application</Button>
              : <div className="rounded-3xl bg-white p-5 text-left text-sm shadow-card">{isIos() ? <p><b>iPhone :</b> ouvrez cette page dans Safari, touchez le bouton Partager puis « Sur l’écran d’accueil ».</p> : <p><b>Android :</b> dans Chrome, ouvrez le menu ⋮ puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>}</div>}
          </div>
        )}

        {step === 7 && <ul className="space-y-2 rounded-3xl bg-white p-5 text-sm shadow-card"><li>🕗 Ouverture quotidienne à 20h00, 24 h pour jouer, chacun à son rythme.</li><li>📊 Classements individuel et par couples.</li><li>🏅 Top 6 hebdomadaire, clôture le vendredi à 21h00.</li><li>📺 Les qualifiés participent aux émissions TikTok Live.</li></ul>}

        {step === 8 && <div className="space-y-3 text-center"><p className="text-sm">Créer un compte et un duo reste gratuit. Les formules annuelles sont à −30 %.</p>{PLANS.map((p) => <p key={p.id} className="rounded-2xl bg-white p-3 font-semibold shadow-card">{p.label} · {p.price.toLocaleString('fr-FR')} FCFA / {p.discount ? 'an' : 'mois'}</p>)}<Button variant="secondary" onClick={() => { finish(); setTimeout(() => go('subscription'), 0) }}>Voir les formules</Button></div>}

        <div className="flex gap-3 pt-2">
          {step > 0 && <Button variant="secondary" className="flex-1" onClick={() => to(step - 1)}>Retour</Button>}
          {step === 1 ? <Button className="flex-1" onClick={validateInfo}>Continuer</Button> : step === 2 || step === 3 || step === 4 || step === 6 || step === 8 ? <Button variant="secondary" className="flex-1" onClick={next}>{step === 8 ? 'Plus tard' : 'Passer'}</Button> : null}
          {(step === 0 || step === 5 || step === 7) && <Button className="flex-1" onClick={next}>Continuer</Button>}
          {step === 3 && <Button className="flex-1" onClick={next}>Continuer</Button>}
          {step === 4 && <Button className="flex-1" onClick={next}>Continuer</Button>}
          {step === 6 && <Button className="flex-1" onClick={next}>Continuer</Button>}
        </div>
      </motion.div>
    </div>
  )
}
