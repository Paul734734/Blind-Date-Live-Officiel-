export type DuoStatus = 'pending' | 'active' | 'suspended' | 'qualified' | 'standby' | 'ended'

export interface User {
  id: string; email: string; role?: 'user' | 'admin'
  firstName: string; birthDate: string; gender: '' | 'femme' | 'homme' | 'autre'; city: string
  avatar: string; bio: string; interests: string[]; discovery: string
  notif: { games: boolean; duo: boolean; results: boolean; live: boolean }
  onboardingStep: number; onboardingDone: boolean; createdAt: number
}
export interface Duo {
  id: string; code: string; codeExpiresAt: number; ownerId: string; partnerId: string | null; requestFrom: string | null
  status: DuoStatus; name: string; photo: string; createdAt: number; activatedAt: number | null; endedAt: number | null
  log: { at: number; text: string }[]
}
export interface Attempt {
  id: string; userId: string; duoId: string; windowId: string; status: 'in_progress' | 'done'
  answers: (number | null)[]; idx: number; startedAt: number; finishedAt: number | null; score: number; correct: number
}
export interface Message { id: string; duoId: string; from: string; text: string; photo?: string; at: number; readBy: string[] }
export interface Post { id: string; duoId: string; author: string; text: string; photo?: string; at: number; edited?: number }
export interface Transaction { id: string; userId: string; planId: string; amount: number; operator: string; phone: string; status: 'failed'; reason: string; createdAt: number }
export interface Qualification { weekId: string; closedAt: number; top: { duoId: string; name: string; score: number }[] }
export interface DB {
  /** false tant que la session Supabase n'a pas été vérifiée au démarrage. */
  ready: boolean
  /** true quand l'utilisateur arrive depuis le lien « mot de passe oublié » de l'email. */
  recovery: boolean
  /** Moi + mon/ma partenaire (profil limité). */
  users: User[]; sessionUserId: string | null; duos: Duo[]; attempts: Attempt[]; messages: Message[]; posts: Post[]
  transactions: Transaction[]; history: Qualification[]; registrations: Record<string, string[]>
}

export type ToastKind = 'success' | 'error'
export interface Toast { id: number; kind: ToastKind; text: string }
