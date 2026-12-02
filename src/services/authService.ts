import { read, uid, write } from './db'
import { User } from '../types'

const enc = new TextEncoder()
async function hash(pw: string, salt: string) {
  if (globalThis.crypto?.subtle) {
    const b = await crypto.subtle.digest('SHA-256', enc.encode(salt + pw))
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
  }
  let h = 2166136261
  for (const c of salt + pw) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  return (h >>> 0).toString(16)
}

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
export const validPassword = (p: string) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p)
export const PASSWORD_HINT = '8 caractères minimum, avec une lettre et un chiffre.'

export async function register(email: string, password: string) {
  const mail = email.trim().toLowerCase()
  if (!validEmail(mail)) throw new Error('Adresse email invalide.')
  if (!validPassword(password)) throw new Error(PASSWORD_HINT)
  if (read().users.some((u) => u.email === mail)) throw new Error('Un compte existe déjà avec cet email.')
  const salt = uid()
  const h = await hash(password, salt)
  const user: User = { id: uid(), email: mail, salt, hash: h, firstName: '', birthDate: '', gender: '', city: '', avatar: '', bio: '', interests: [], discovery: '', notif: { games: true, duo: true, results: true, live: true }, onboardingStep: 0, onboardingDone: false, createdAt: Date.now() }
  write((d) => { d.users.push(user); d.sessionUserId = user.id })
}

export async function login(email: string, password: string) {
  const u = read().users.find((x) => x.email === email.trim().toLowerCase())
  if (!u || (await hash(password, u.salt)) !== u.hash) throw new Error('Email ou mot de passe incorrect.')
  write((d) => { d.sessionUserId = u.id })
}

export const logout = () => write((d) => { d.sessionUserId = null })

export async function resetPassword(email: string, password: string) {
  const mail = email.trim().toLowerCase()
  if (!validEmail(mail)) throw new Error('Adresse email invalide.')
  if (!validPassword(password)) throw new Error(PASSWORD_HINT)
  const u = read().users.find((x) => x.email === mail)
  if (!u) throw new Error('Aucun compte ne correspond à cet email.')
  const h = await hash(password, u.salt)
  write((d) => { const t = d.users.find((x) => x.id === u.id); if (t) t.hash = h })
}

export function updateUser(id: string, patch: Partial<User>) {
  write((d) => { const t = d.users.find((x) => x.id === id); if (t) Object.assign(t, patch) })
}
