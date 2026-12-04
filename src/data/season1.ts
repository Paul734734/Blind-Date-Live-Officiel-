import mechanicsJson from '../../content/season1/mechanics.json'
import calendarJson from '../../content/season1/calendar.json'

export interface Mechanic { id: string; round: 'A' | 'B'; emoji: string; name: string; tagline: string; seconds: number; rules: string[]; scoring: string; maxPoints: number; countdown: number }
export interface DayPlan { day: string; label: string; modifier: string; roundA: string; roundB: string }
export interface WeekPlan { week: number; theme: string; days: DayPlan[] }

export const MECHANICS = mechanicsJson as Mechanic[]
export const mechanic = (id: string) => MECHANICS.find((m) => m.id === id)
export const WEEKS = calendarJson.weeks as WeekPlan[]
/** Semaines dont le contenu (questions) est prêt. Les autres affichent leur programme seulement. */
export const CONTENT_READY_WEEKS = [1]

export const MODIFIERS: Record<string, { name: string; emoji: string; blurb: string }> = {
  classic: { name: 'Manche classique', emoji: '🎯', blurb: 'Barème normal' },
  reversed: { name: 'Mode inversé', emoji: '🔄', blurb: 'On se met à la place de l’autre' },
  double: { name: 'Quitte ou double', emoji: '🎰', blurb: 'Misez des XP, jamais vos points' },
  sudden: { name: 'Mort subite', emoji: '💥', blurb: 'Une erreur = 0 · +500 XP aux survivants' },
  ultimate: { name: 'Qualification ultime', emoji: '👑', blurb: 'Tous les points × 1,5' }
}
