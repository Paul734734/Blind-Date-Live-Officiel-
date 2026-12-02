import { describe, it, expect } from 'vitest'
import { scoreDuo, applyModifier, MODIFIERS } from '../src/engine/scoring.js'
const qs = (n: number, key?: any) => Array.from({ length: n }, (_, i) => ({ id: `q${i}`, key }))
describe('scoring des 10 jeux', () => {
  it('Miroir parfait : 50/prédiction + bonus de série plafonné', () => {
    const q = qs(3); const A = { self: { q0: 'a', q1: 'b', q2: 'c' }, guess: { q0: 'x', q1: 'y', q2: 'z' } }
    const B = { self: { q0: 'x', q1: 'y', q2: 'z' }, guess: { q0: 'a', q1: 'b', q2: 'c' } }
    const s = scoreDuo('mirror', {}, q, A, B); expect(s.a).toBe(150); expect(s.b).toBe(150); expect(s.raw).toBe(150) // plafond 150 par duo
  })
  it('Miroir : mauvaises prédictions = 0', () => {
    const s = scoreDuo('mirror', {}, qs(1), { self: { q0: 'a' }, guess: { q0: 'n' } }, { self: { q0: 'b' }, guess: { q0: 'n' } })
    expect(s.raw).toBe(0); expect(s.errors).toBe(2)
  })
  it('Dilemme : 100 si même choix, 0 sinon', () => {
    const s = scoreDuo('dilemma', {}, qs(2), { self: { q0: 1, q1: 1 } }, { self: { q0: 1, q1: 2 } }); expect(s.raw).toBe(100); expect(s.errors).toBe(1)
  })
  it('Blind test : 50+50+bonus 50', () => { expect(scoreDuo('blindtest', {}, qs(1, ['Makossa']), { self: { q0: 'makossa' } }, { self: { q0: 'Makossa' } }).raw).toBe(150) })
  it('Tabou : 100 par mot deviné', () => { expect(scoreDuo('taboo', {}, qs(1, 'pain'), { self: { q0: 'pain' } }, { self: { q0: 'riz' } }).a).toBe(100) })
  it('Juste budget : fourchette + proximité + correspondance', () => {
    const q = [{ id: 'q0', meta: { min: 900, max: 1100, target: 1000 } }]
    const s = scoreDuo('budget', {}, q, { self: { q0: 1000 } }, { self: { q0: 920 } }); expect(s.a).toBe(125); expect(s.b).toBe(100); expect(s.bonus).toBe(25)
    expect(scoreDuo('budget', {}, q, { self: { q0: 5000 } }, { self: { q0: 1000 } }).a).toBe(0)
  })
  it('Emoji code : réponses alternatives acceptées', () => { expect(scoreDuo('emoji', {}, qs(1, ['titanic', 'le titanic']), { self: { q0: 'Le Titanic' } }, { self: { q0: 'x' } }).a).toBe(100) })
  it('Bluff ou vérité : 75 par bonne détection', () => {
    const q = [{ id: 'q0', key: [true, false] }] // [A dit vrai, B dit faux]
    const s = scoreDuo('bluff', {}, q, { guess: { q0: false } }, { guess: { q0: true } }); expect(s.a).toBe(75); expect(s.b).toBe(75); expect(s.bonus).toBe(50)
  })
  it('Contre-la-montre inversé : même logique de prédiction', () => { expect(scoreDuo('reverse', {}, qs(1), { self: { q0: 1 }, guess: { q0: 2 } }, { self: { q0: 2 }, guess: { q0: 1 } }).raw).toBe(100) })
  it('Enquête : 200/150/100 selon indices, 0 si trop de tentatives', () => {
    const q = [{ id: 'e', key: 'Paul', meta: { maxAttempts: 2 } }]
    expect(scoreDuo('enigma', {}, q, { self: { answer: 'paul' }, hints: 0 }, {}).raw).toBe(200)
    expect(scoreDuo('enigma', {}, q, { self: { answer: 'paul' }, hints: 1 }, {}).raw).toBe(150)
    expect(scoreDuo('enigma', {}, q, { self: { answer: 'paul' }, hints: 3 }, {}).raw).toBe(100)
    expect(scoreDuo('enigma', {}, q, { self: { answer: 'paul' }, attempts: 3 }, {}).raw).toBe(0)
  })
  it('Décathlon : additionne les barèmes d’origine', () => {
    const cfg = { parts: [{ type: 'dilemma' as const, questions: qs(2) }, { type: 'taboo' as const, questions: qs(1, 'x') }] }
    const s = scoreDuo('decathlon', cfg, [], { self: { q0: 1, q1: 1 } }, { self: { q0: 1, q1: 1 } }); expect(s.raw).toBe(225) // dilemme 200 + série 25 ; taboo 0
  })
})
describe('modificateurs', () => {
  const s = { a: 0, b: 0, bonus: 0, raw: 200, errors: 0, detail: {} }
  it('Vendredi ×1,5 en conservant le brut', () => { const r = applyModifier(s, MODIFIERS.ultimate, 'both'); expect(r.raw).toBe(200); expect(r.final).toBe(300) })
  it('Mort subite : élimination à la 1re erreur, bonus XP unique sinon', () => {
    expect(applyModifier({ ...s, errors: 1 }, MODIFIERS.sudden, 'both')).toMatchObject({ eliminated: true, final: 0, bonusXp: 0 })
    expect(applyModifier(s, MODIFIERS.sudden, 'both')).toMatchObject({ eliminated: false, bonusXp: 500 })
  })
  it('Participation incomplète : aucun score inventé', () => { expect(applyModifier(s, MODIFIERS.classic, 'one')).toMatchObject({ status: 'incomplete', final: 0 }) })
})
