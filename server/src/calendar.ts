// Cameroun : UTC+1 toute l'année (pas d'heure d'été). 20 h locales = 19 h UTC.
export const WAT_OFFSET_H = 1
export const OPEN_LOCAL_HOUR = 20
export const FREEZE_LOCAL_HOUR = 21
const at = (dateISO: string, addDays: number, localHour: number) => {
  const d = new Date(`${dateISO}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + addDays)
  d.setUTCHours(localHour - WAT_OFFSET_H, 0, 0, 0)
  return d
}
/** sundayISO = le dimanche qui précède la semaine. dayIndex 0 = jeu du lundi (ouvre dimanche 20 h), 4 = jeu du vendredi (ouvre jeudi 20 h). */
export const opensAt = (sundayISO: string, dayIndex: number) => at(sundayISO, dayIndex, OPEN_LOCAL_HOUR)
export const closesAt = (sundayISO: string, dayIndex: number) => at(sundayISO, dayIndex + 1, OPEN_LOCAL_HOUR)
/** Gel : vendredi 21 h locales, une heure après la fermeture du jeu du vendredi (vendredi 20 h). */
export const freezeAt = (sundayISO: string) => at(sundayISO, 5, FREEZE_LOCAL_HOUR)
