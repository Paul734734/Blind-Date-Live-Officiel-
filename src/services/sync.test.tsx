import { describe, it, expect } from 'vitest'
import { toDuo, toMessage, toUser } from './sync'
import { duoOf, requestOf } from './duoService'
import { DB } from '../types'

const base = { id: 7, code: 'ABC234', name: '', photo_url: '', owner_id: 'u-owner', partner_id: 'u-partner', code_expires_at: '2026-12-09T10:00:00Z', created_at: '2026-12-07T10:00:00Z', activated_at: null, ended_at: null, log: [{ at: 1765102800000, text: 'Duo créé' }] }
const db = (duos: ReturnType<typeof toDuo>[]): DB => ({ ready: true, recovery: false, users: [], sessionUserId: null, duos, attempts: [], messages: [], posts: [], transactions: [], history: [], registrations: {} })

describe('mappage Supabase → interface', () => {
  it('demande en attente (awaiting_confirm) : le/la partenaire n’est pas encore dans le duo', () => {
    const d = toDuo({ ...base, status: 'awaiting_confirm' })
    expect(d).toMatchObject({ id: '7', status: 'pending', partnerId: null, requestFrom: 'u-partner', ownerId: 'u-owner' })
    expect(duoOf(db([d]), 'u-owner')?.id).toBe('7') // le créateur a bien un duo
    expect(duoOf(db([d]), 'u-partner')).toBeUndefined() // pas encore le partenaire
    expect(requestOf(db([d]), 'u-partner')?.id).toBe('7') // mais il a une demande en cours
  })
  it('duo actif : les deux sont membres, journal conservé', () => {
    const d = toDuo({ ...base, status: 'active', activated_at: '2026-12-07T11:00:00Z' })
    expect(d).toMatchObject({ status: 'active', partnerId: 'u-partner', requestFrom: null })
    expect(d.activatedAt).toBe(Date.parse('2026-12-07T11:00:00Z')); expect(d.log).toEqual([{ at: 1765102800000, text: 'Duo créé' }])
    expect(duoOf(db([d]), 'u-partner')).toBeTruthy()
  })
  it('profil : valeurs par défaut sûres et préférences complétées', () => {
    const u = toUser({ id: 'x', email: 'a@b.cm', notif: { games: false }, onboarding_done: null })
    expect(u).toMatchObject({ firstName: '', avatar: '', interests: [], onboardingDone: false, role: 'user' })
    expect(u.notif).toEqual({ games: false, duo: true, results: true, live: true })
  })
  it('message', () => {
    expect(toMessage({ id: 'm', duo_id: 7, sender_id: 'u', body: 'Coucou', photo_url: null, created_at: '2026-12-07T10:00:00Z', read_by: ['u'] }))
      .toMatchObject({ duoId: '7', from: 'u', text: 'Coucou', photo: undefined, readBy: ['u'] })
  })
})
