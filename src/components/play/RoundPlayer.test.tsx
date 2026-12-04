import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import RoundPlayer from './RoundPlayer'
import { DAY_KEYS, roundsOf, Summary } from '../../data/play'

afterEach(() => { cleanup(); vi.useRealTimers() })
const tick = (ms = 150) => act(() => { vi.advanceTimersByTime(ms) })
const btn = (re: RegExp) => screen.queryAllByRole('button').find((b) => re.test(b.textContent ?? ''))

/** Joueur automatique : répond comme un humain pressé jusqu'à l'écran de résultat. */
function autoplay(done: () => boolean) {
  for (let n = 0; n < 600 && !done(); n++) {
    const ta = document.querySelector('textarea') as HTMLTextAreaElement | null
    const num = document.querySelector('input[type=number]') as HTMLInputElement | null
    let b: HTMLElement | undefined
    if (ta) { fireEvent.change(ta, { target: { value: 'un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize' } }); b = btn(/Enregistrer/) }
    else if (num) { fireEvent.change(num, { target: { value: '6500' } }); b = btn(/Valider mon estimation/) }
    else if ((b = btn(/C’est fait/))) { /* roue */ }
    else if ((b = btn(/Je valide/))) { /* validation */ }
    else if ((b = btn(/J’ai lu mes indices/))) { /* indices */ }
    else if ((b = btn(/Je suis .*je continue/))) { /* passage d’appareil */ }
    else if ((b = btn(/Mireille/))) { /* solution */ }
    else b = screen.queryAllByRole('button').find((x) => /^[A-F]/.test(x.textContent ?? '') && !/Enregistrer|Quitter|Valider/.test(x.textContent ?? ''))
    if (b) fireEvent.click(b)
    tick(3200) // couvre compte à rebours (3 s) et minuteries
  }
}

describe('toutes les manches de la semaine 1 sont jouables jusqu’au résultat', () => {
  for (const solo of [true, false]) for (const d of DAY_KEYS) for (const r of roundsOf(d.key)) {
    it(`${d.label} · manche ${r.letter} · ${r.name} · ${solo ? 'partenaire simulé' : 'deux rôles'}`, () => {
      vi.useFakeTimers()
      let got: Summary | null = null
      render(<RoundPlayer round={r} solo={solo} onFinish={(s) => { got = s }} onExit={() => {}} />)
      autoplay(() => !!btn(/Retour au programme/))
      expect(btn(/Retour au programme/), 'écran de résultat atteint').toBeTruthy()
      expect(got).not.toBeNull()
      const s = got as unknown as Summary
      expect(s.final).toBeGreaterThanOrEqual(0)
      expect(s.final).toBeLessThanOrEqual(s.max)
      expect(s.max).toBe(r.modifier === 'ultimate' ? r.maxPoints * 1.5 : r.maxPoints)
    })
  }
})
