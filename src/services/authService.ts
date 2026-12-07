import { User } from '../types'
import { read, write } from './db'
import { supabase, supabaseConfigured } from './supabase'
import { clearLocal, errorMessage, hydrate, reportError, startRealtime, uploadIfData } from './sync'

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
export const validPassword = (p: string) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p)
export const PASSWORD_HINT = '8 caractères minimum, avec une lettre et un chiffre.'
export const NOT_CONFIGURED = 'Supabase n’est pas configuré : renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans le fichier .env.'

const origin = () => window.location.origin
function friendly(e: { message: string; code?: string; status?: number }) {
  const m = e.message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Email ou mot de passe incorrect.'
  if (m.includes('email not confirmed')) return 'Confirmez d’abord votre adresse email : un lien vous a été envoyé.'
  if (m.includes('already registered') || e.code === 'user_already_exists') return 'Un compte existe déjà avec cet email.'
  if (m.includes('rate limit') || e.status === 429) return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.'
  if (m.includes('same password') || e.code === 'same_password') return 'Choisissez un mot de passe différent de l’ancien.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Connexion perdue. Vérifiez votre réseau.'
  return e.message
}
const guard = () => { if (!supabaseConfigured) throw new Error(NOT_CONFIGURED) }

/** Crée le compte. `needsConfirmation` = Supabase attend le clic sur le lien envoyé par email. */
export async function register(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  guard()
  const mail = email.trim().toLowerCase()
  if (!validEmail(mail)) throw new Error('Adresse email invalide.')
  if (!validPassword(password)) throw new Error(PASSWORD_HINT)
  const { data, error } = await supabase.auth.signUp({ email: mail, password, options: { emailRedirectTo: origin() } })
  if (error) throw new Error(friendly(error))
  // Email déjà inscrit + confirmation activée : Supabase répond sans erreur mais sans identité (anti-énumération).
  if (data.user && data.user.identities?.length === 0) throw new Error('Un compte existe déjà avec cet email.')
  return { needsConfirmation: !data.session }
}

export async function login(email: string, password: string) {
  guard()
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
  if (error) throw new Error(friendly(error))
}

/** Redirige vers Google ; au retour, la session est ouverte automatiquement (voir initAuth). */
export async function loginWithGoogle() {
  guard()
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: origin(), queryParams: { prompt: 'select_account' } } })
  if (error) throw new Error(friendly(error))
}

export async function logout() {
  clearLocal()
  await supabase.auth.signOut().catch(() => undefined)
}

/** Envoie l'email « mot de passe oublié » (le lien ramène sur l'app en mode récupération). */
export async function requestPasswordReset(email: string) {
  guard()
  const mail = email.trim().toLowerCase()
  if (!validEmail(mail)) throw new Error('Adresse email invalide.')
  const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: origin() })
  if (error) throw new Error(friendly(error))
}

export async function setNewPassword(password: string) {
  if (!validPassword(password)) throw new Error(PASSWORD_HINT)
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error(friendly(error))
  write((d) => { d.recovery = false })
}

// ---------- Profil ----------
const COLS: Record<string, string> = { firstName: 'first_name', birthDate: 'birth_date', gender: 'gender', city: 'city', avatar: 'avatar_url', bio: 'bio', interests: 'interests', discovery: 'discovery', notif: 'notif', onboardingStep: 'onboarding_step', onboardingDone: 'onboarding_done' }

/** Affiche tout de suite (cache), puis enregistre dans Supabase. Retourne la promesse pour qui veut attendre. */
export async function updateUser(id: string, patch: Partial<User>) {
  const before = read().users.find((u) => u.id === id)
  write((d) => { const t = d.users.find((x) => x.id === id); if (t) Object.assign(t, patch) })
  try {
    const row: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(patch)) {
      if (!(k in COLS)) continue
      row[COLS[k]] = k === 'avatar' ? (await uploadIfData(id, v as string)) ?? '' : k === 'birthDate' ? v || null : v
    }
    if (!Object.keys(row).length) return
    const { data, error } = await supabase.from('profiles').update(row).eq('id', id).select('id').single()
    if (error || !data) throw new Error(error?.message ?? 'Enregistrement refusé.')
    if (typeof row.avatar_url === 'string' && row.avatar_url !== patch.avatar) write((d) => { const t = d.users.find((x) => x.id === id); if (t) t.avatar = row.avatar_url as string })
  } catch (e) {
    if (before) write((d) => { const t = d.users.find((x) => x.id === id); if (t) Object.assign(t, before) })
    throw new Error(errorMessage(e))
  }
}
/** Variante « sans attendre » pour les réglages (cases à cocher, étapes) : l'échec est signalé par un toast. */
export const updateUserQuiet = (id: string, patch: Partial<User>) => { updateUser(id, patch).catch(reportError) }

// ---------- Session ----------
let started = false
/** À appeler une fois au démarrage : suit la session Supabase (connexion, Google, déconnexion, récupération). */
export function initAuth() {
  if (started) return
  started = true
  if (!supabaseConfigured) { write((d) => { d.ready = true }); return }
  const open = async (userId: string) => {
    if (read().sessionUserId === userId && read().users.length) return
    try { await hydrate(userId); startRealtime(userId) } catch (e) { reportError(e) } finally { write((d) => { d.ready = true }) }
  }
  supabase.auth.onAuthStateChange((event, session) => {
    // Jamais d'appel Supabase directement ici (verrou interne) : on sort de la callback.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') write((d) => { d.recovery = true })
      if (session?.user) void open(session.user.id)
      else if (event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') { clearLocal(); write((d) => { d.ready = true }) }
    }, 0)
  })
  // Retour d'un échec OAuth : ?error_description=… dans l'URL.
  const q = new URLSearchParams(window.location.search)
  if (q.get('error_description')) {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    reportError(new Error(q.get('error_description') as string))
  }
}
