export const RULES = {
  dailyOpenHour: 20,
  windowHours: 24,
  weekCloseDay: 5,
  weekCloseHour: 21,
  topCount: 6,
  wallSize: 10,
  duoCodeLength: 6,
  duoCodeTtlHours: 48,
  questionsPerGame: 5,
  pointsPerCorrect: 100,
  duoScore: (memberScores: number[]) => memberScores.reduce((a, b) => a + b, 0),
  nextLiveAt: (import.meta.env.VITE_NEXT_LIVE_AT as string | undefined) || '',
  tiktokUrl: (import.meta.env.VITE_TIKTOK_URL as string | undefined) || '',
  googleClientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || ''
}

export const ANNUAL_DISCOUNT = 0.3
const monthly = [5000, 10000]
export const PLANS = [
  ...monthly.map((m) => ({ id: `monthly_${m}`, label: m === 5000 ? 'Mensuelle Standard' : 'Mensuelle Prestige', price: m, base: m, period: 'mensuel', discount: false })),
  ...monthly.map((m) => ({ id: `annual_${m}`, label: m === 5000 ? 'Annuelle Standard' : 'Annuelle Prestige', price: Math.round(m * 12 * (1 - ANNUAL_DISCOUNT)), base: m * 12, period: 'annuel', discount: true }))
]

export const EVENTS = [
  { id: 'e1', title: 'Défi Couple Express', date: '5 déc. • 19h00' },
  { id: 'e2', title: 'Soirée Quiz des Cœurs', date: '12 déc. • 20h00' },
  { id: 'e3', title: 'Finale Couples en Scène', date: '19 déc. • 20h00' }
]
