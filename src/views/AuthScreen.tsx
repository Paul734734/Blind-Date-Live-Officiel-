import { FormEvent, useState } from 'react'
import { useApp } from '../context/AppContext'
import { login, PASSWORD_HINT, register, resetPassword, validEmail, validPassword } from '../services/authService'
import { RULES } from '../config/rules'
import BrandLogo from '../components/BrandLogo'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'

type Mode = 'login' | 'register' | 'forgot'

export default function AuthScreen() {
  const { go, toast } = useApp()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const er: Record<string, string> = {}
    if (!validEmail(email)) er.email = 'Adresse email invalide.'
    if (mode !== 'login' && !validPassword(pw)) er.pw = PASSWORD_HINT
    if (mode === 'login' && !pw) er.pw = 'Saisissez votre mot de passe.'
    if (mode !== 'login' && pw !== pw2) er.pw2 = 'Les mots de passe ne correspondent pas.'
    setErr(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      if (mode === 'register') { await register(email, pw); go('onboarding') }
      else if (mode === 'login') { await login(email, pw); go('dashboard') }
      else { await resetPassword(email, pw); toast('success', 'Mot de passe réinitialisé. Connectez-vous.'); setMode('login'); setPw(''); setPw2('') }
    } catch (x) { setErr({ form: (x as Error).message }) } finally { setBusy(false) }
  }

  const title = { login: 'Connexion', register: 'Créer mon compte', forgot: 'Mot de passe oublié' }[mode]
  return (
    <div className="grid min-h-screen place-items-center px-4 py-8">
      <form onSubmit={submit} noValidate className="w-full max-w-sm space-y-4 text-center">
        <button type="button" onClick={() => go('landing')} aria-label="Retour à l’accueil"><BrandLogo className="mx-auto h-20 w-auto" /></button>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {mode === 'forgot' && <p className="rounded-2xl bg-white/70 p-3 text-xs">Mode local : l’envoi d’un lien par email nécessitera le backend. Ici, choisissez directement un nouveau mot de passe.</p>}
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={err.email} />
        <Field label={mode === 'forgot' ? 'Nouveau mot de passe' : 'Mot de passe'} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={pw} onChange={(e) => setPw(e.target.value)} error={err.pw} />
        {mode !== 'login' && <Field label="Confirmer le mot de passe" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={err.pw2} />}
        {err.form && <p role="alert" className="text-sm font-semibold text-red-600">{err.form}</p>}
        <Button type="submit" variant={busy ? 'loading' : 'primary'} className="w-full">{mode === 'login' ? 'Se connecter' : mode === 'register' ? 'Créer mon compte' : 'Réinitialiser'}</Button>
        {mode === 'login' && (
          <>
            <Button type="button" variant="disabled" className="w-full !bg-white/70 !text-brand-ink/50" title="Identifiants OAuth Google requis">Continuer avec Google</Button>
            <p className="text-[11px] text-brand-ink/50">{RULES.googleClientId ? 'Identifiant Google détecté : l’intégration OAuth reste à brancher.' : 'Google indisponible : identifiants OAuth non configurés (VITE_GOOGLE_CLIENT_ID).'}</p>
          </>
        )}
        <div className="flex justify-center gap-4 text-sm font-semibold text-brand">
          {mode !== 'login' && <button type="button" onClick={() => setMode('login')}>J’ai un compte</button>}
          {mode !== 'register' && <button type="button" onClick={() => setMode('register')}>Créer un compte</button>}
          {mode === 'login' && <button type="button" onClick={() => setMode('forgot')}>Mot de passe oublié</button>}
        </div>
      </form>
    </div>
  )
}
