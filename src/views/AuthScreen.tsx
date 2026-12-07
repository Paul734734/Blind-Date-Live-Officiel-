import { FormEvent, useState } from 'react'
import { MailCheck } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { login, loginWithGoogle, NOT_CONFIGURED, PASSWORD_HINT, register, requestPasswordReset, setNewPassword, validEmail, validPassword } from '../services/authService'
import { supabaseConfigured } from '../services/supabase'
import BrandLogo from '../components/BrandLogo'
import Button from '../components/ui/Button'
import Field from '../components/ui/Field'

type Mode = 'login' | 'register' | 'forgot' | 'recover' | 'check-email' | 'reset-sent'

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
    <path fill="#4285F4" d="M22.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h5.9a5.05 5.05 0 0 1-2.19 3.31v2.75h3.54c2.07-1.9 3.25-4.71 3.25-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.54-2.75c-.98.66-2.23 1.05-3.74 1.05-2.87 0-5.3-1.94-6.17-4.55H2.17v2.84A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M5.83 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.17a11 11 0 0 0 0 9.86l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.17 7.07l3.66 2.84C6.7 7.32 9.13 5.38 12 5.38z" />
  </svg>
)

export default function AuthScreen() {
  const { go, toast, recovery } = useApp()
  const [mode, setMode] = useState<Mode>(recovery ? 'recover' : 'login')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const m: Mode = recovery ? 'recover' : mode

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const er: Record<string, string> = {}
    if (m !== 'recover' && !validEmail(email)) er.email = 'Adresse email invalide.'
    if ((m === 'register' || m === 'recover') && !validPassword(pw)) er.pw = PASSWORD_HINT
    if (m === 'login' && !pw) er.pw = 'Saisissez votre mot de passe.'
    if ((m === 'register' || m === 'recover') && pw !== pw2) er.pw2 = 'Les mots de passe ne correspondent pas.'
    setErr(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      if (m === 'register') { const r = await register(email, pw); if (r.needsConfirmation) setMode('check-email'); else go('onboarding') }
      else if (m === 'login') { await login(email, pw); go('dashboard') }
      else if (m === 'forgot') { await requestPasswordReset(email); setMode('reset-sent') }
      else if (m === 'recover') { await setNewPassword(pw); toast('success', 'Mot de passe modifié.'); setPw(''); setPw2(''); go('dashboard') }
    } catch (x) { setErr({ form: (x as Error).message }) } finally { setBusy(false) }
  }

  const google = async () => {
    if (busy) return
    setBusy(true); setErr({})
    try { await loginWithGoogle() } catch (x) { setErr({ form: (x as Error).message }); setBusy(false) }
  }

  const title = { login: 'Connexion', register: 'Créer mon compte', forgot: 'Mot de passe oublié', recover: 'Nouveau mot de passe', 'check-email': 'Vérifiez vos emails', 'reset-sent': 'Email envoyé' }[m]
  const logo = <button type="button" onClick={() => go('landing')} aria-label="Retour à l’accueil"><BrandLogo className="mx-auto h-20 w-auto" /></button>

  if (m === 'check-email' || m === 'reset-sent') {
    return (
      <div className="grid min-h-screen place-items-center px-4 py-8">
        <div className="w-full max-w-sm space-y-4 text-center">
          {logo}
          <MailCheck className="mx-auto h-12 w-12 text-brand" aria-hidden="true" />
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="rounded-2xl bg-white/70 p-4 text-sm">
            {m === 'check-email'
              ? <>Un lien de confirmation a été envoyé à <b>{email.trim()}</b>. Cliquez dessus pour activer votre compte, puis revenez vous connecter.</>
              : <>Si un compte existe pour <b>{email.trim()}</b>, un lien de réinitialisation vient d’être envoyé. Pensez à regarder dans les courriers indésirables.</>}
          </p>
          <Button type="button" className="w-full" onClick={() => { setMode('login'); setPw(''); setPw2('') }}>Retour à la connexion</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid min-h-screen place-items-center px-4 py-8">
      <form onSubmit={submit} noValidate className="w-full max-w-sm space-y-4 text-center">
        {logo}
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {!supabaseConfigured && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-xs font-semibold text-red-700">{NOT_CONFIGURED}</p>}
        {(m === 'login' || m === 'register') && (
          <>
            <Button type="button" variant="secondary" className="w-full" icon={<GoogleIcon />} onClick={google}>Continuer avec Google</Button>
            <p className="flex items-center gap-3 text-xs text-brand-ink/50"><span className="h-px flex-1 bg-brand-ink/15" />ou avec votre email<span className="h-px flex-1 bg-brand-ink/15" /></p>
          </>
        )}
        {m === 'forgot' && <p className="rounded-2xl bg-white/70 p-3 text-xs">Saisissez votre email : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>}
        {m === 'recover' && <p className="rounded-2xl bg-white/70 p-3 text-xs">Choisissez votre nouveau mot de passe.</p>}
        {m !== 'recover' && <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={err.email} />}
        {m !== 'forgot' && <Field label={m === 'recover' ? 'Nouveau mot de passe' : 'Mot de passe'} type="password" autoComplete={m === 'login' ? 'current-password' : 'new-password'} value={pw} onChange={(e) => setPw(e.target.value)} error={err.pw} />}
        {(m === 'register' || m === 'recover') && <Field label="Confirmer le mot de passe" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={err.pw2} />}
        {err.form && <p role="alert" className="text-sm font-semibold text-red-600">{err.form}</p>}
        <Button type="submit" variant={busy ? 'loading' : 'primary'} className="w-full">{{ login: 'Se connecter', register: 'Créer mon compte', forgot: 'Envoyer le lien', recover: 'Enregistrer' }[m]}</Button>
        {m !== 'recover' && (
          <div className="flex justify-center gap-4 text-sm font-semibold text-brand">
            {m !== 'login' && <button type="button" onClick={() => { setMode('login'); setErr({}) }}>J’ai un compte</button>}
            {m !== 'register' && <button type="button" onClick={() => { setMode('register'); setErr({}) }}>Créer un compte</button>}
            {m === 'login' && <button type="button" onClick={() => { setMode('forgot'); setErr({}) }}>Mot de passe oublié</button>}
          </div>
        )}
      </form>
    </div>
  )
}
