import { ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import Button from '../ui/Button'
import { Countdown } from '../GameIntro'
import { Answers } from '../../../shared/scoring'
import { RoundDef, Role, Summary, scoreRound, simulate, wheelIndex } from '../../data/play'
import { mechanic } from '../../data/season1'
import { Banner, BudgetRun, Handoff, QuestionRun } from './parts'

type Step = { k: 'turn' | 'handoff' | 'validate' | 'clues' | 'cluesBoth' | 'joint' | 'result'; role?: Role }
const STANDARD = ['mirror', 'reverse', 'dilemma', 'budget', 'daily_fact', 'truefalse']
function stepsFor(type: string, solo: boolean): Step[] {
  if (type === 'validated_task') return solo ? [{ k: 'turn', role: 'A' }, { k: 'validate', role: 'A' }, { k: 'result' }]
    : [{ k: 'turn', role: 'A' }, { k: 'handoff', role: 'B' }, { k: 'turn', role: 'B' }, { k: 'validate', role: 'B' }, { k: 'handoff', role: 'A' }, { k: 'validate', role: 'A' }, { k: 'result' }]
  if (type === 'enigma') return solo ? [{ k: 'cluesBoth' }, { k: 'joint' }, { k: 'result' }]
    : [{ k: 'clues', role: 'A' }, { k: 'handoff', role: 'B' }, { k: 'clues', role: 'B' }, { k: 'joint' }, { k: 'result' }]
  return solo ? [{ k: 'turn', role: 'A' }, { k: 'result' }] : [{ k: 'turn', role: 'A' }, { k: 'handoff', role: 'B' }, { k: 'turn', role: 'B' }, { k: 'result' }]
}

function TurnGate({ instant, seconds, children }: { instant: boolean; seconds: number; children: ReactNode }) {
  const [go, setGo] = useState(instant)
  return go ? <>{children}</> : <Countdown seconds={seconds} onDone={() => setGo(true)} />
}

function MirrorTurn({ round, onDone }: { round: RoundDef; onDone: (a: Answers) => void }) {
  const secs = round.qs[0].payload.seconds ?? 45
  const [phase, setPhase] = useState<'self' | 'guess'>('self')
  const self = useRef<Record<string, string>>({})
  const rev = round.type === 'reverse'
  return phase === 'self' ? (
    <div className="space-y-3"><Banner>Partie 1 · {rev ? 'Réponds pour toi' : 'Tes réponses'}</Banner>
      <QuestionRun key="s" qs={round.qs} field="text" mode="per" seconds={secs} onDone={(a) => { self.current = a; setPhase('guess') }} /></div>
  ) : (
    <div className="space-y-3"><Banner>Partie 2 · {rev ? 'Mets-toi à la place de ton partenaire' : 'Devine les réponses de ton partenaire'}</Banner>
      <QuestionRun key="g" qs={round.qs} field="guessText" mode="per" seconds={secs} onDone={(g) => onDone({ self: self.current, guess: g })} /></div>
  )
}

function TaskTurn({ round, onDone }: { round: RoundDef; onDone: (a: Answers) => void }) {
  const p = round.qs[0].payload, min = round.config.minWords ?? 0
  const [text, setText] = useState('')
  const words = text.trim().split(/\s+/).filter(Boolean).length
  if (p.kind === 'wheel') {
    const it = p.items[wheelIndex(round.day, p.items.length)]
    return (
      <div className="space-y-4 text-center">
        <motion.div initial={{ rotate: -180, scale: 0.5, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ duration: 0.8 }} className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-neon-pink to-brand text-5xl shadow-glow">🎡</motion.div>
        <span className="inline-block rounded-full bg-brand px-3 py-1 text-xs font-bold uppercase text-white">{it.type === 'action' ? 'Action' : 'Vérité'}</span>
        <h2 className="break-words text-xl font-extrabold leading-snug text-brand-ink sm:text-2xl">{it.text}</h2>
        <Button className="w-full" onClick={() => onDone({ self: { done: true } })}>C’est fait ✔</Button>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <h2 className="break-words text-lg font-extrabold leading-snug text-brand-ink sm:text-xl">{p.text}</h2>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder="Écris ici, avec tes mots…" className="w-full rounded-2xl bg-white p-4 text-base text-brand-ink shadow-card outline-none ring-1 ring-brand/10 focus:ring-brand" />
      <p className={`text-xs font-bold ${words >= min ? 'text-green-700' : 'text-brand-ink/60'}`}>{words} / {min} mots minimum</p>
      <Button className="w-full" variant={words >= min ? 'primary' : 'disabled'} onClick={() => onDone({ self: { text: text.trim() } })}>Enregistrer ma réponse</Button>
    </div>
  )
}

function ValidateStep({ round, partner, simulated, onDone }: { round: RoundDef; partner: Answers; simulated: boolean; onDone: (ok: boolean) => void }) {
  const p = round.qs[0].payload, isWheel = p.kind === 'wheel'
  return (
    <div className="space-y-4">
      <Banner>{simulated ? 'Valide la réponse de ton partenaire (simulé)' : 'Lis et valide la réponse de ton partenaire'}</Banner>
      <div className="break-words rounded-2xl bg-white p-4 text-base text-brand-ink shadow-card">{isWheel ? '✔ Ton partenaire dit avoir relevé le défi.' : `« ${partner.self?.text ?? ''} »`}</div>
      <p className="text-center text-sm font-semibold text-brand-ink/70">{p.validateLabel}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Button onClick={() => onDone(true)}>✅ Je valide</Button><Button variant="secondary" onClick={() => onDone(false)}>❌ Pas convaincant</Button></div>
    </div>
  )
}

function Clues({ title, clues }: { title: string; clues: string[] }) {
  return (<div className="space-y-2"><b className="text-sm text-brand">{title}</b>{clues.map((c) => <p key={c} className="break-words rounded-2xl bg-lilac-50 p-3 text-sm text-brand-ink">{c}</p>)}</div>)
}

function EnigmaJoint({ round, onDone }: { round: RoundDef; onDone: (a: Answers) => void }) {
  const q = round.qs[0], p = q.payload, max = q.meta?.maxAttempts ?? 3
  const [tries, setTries] = useState(0), [hints, setHints] = useState(0), [msg, setMsg] = useState('')
  const hintList: string[] = p.private.hints
  const guess = (name: string) => {
    const t = tries + 1
    if (name.toLowerCase() === String(q.key).toLowerCase()) { onDone({ self: { answer: name }, hints, attempts: t }); return }
    setTries(t); setMsg(`❌ Ce n’est pas ${name}.`)
    if (t >= max) onDone({ self: {}, hints, attempts: t })
  }
  return (
    <div className="space-y-4">
      <Banner>Réponse commune · {max - tries} tentative{max - tries > 1 ? 's' : ''} restante{max - tries > 1 ? 's' : ''}</Banner>
      <p className="break-words rounded-2xl bg-white p-4 text-sm text-brand-ink shadow-card">{p.intro}</p>
      {hints > 0 && <Clues title="Indices bonus" clues={hintList.slice(0, hints)} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(p.suspects as string[]).map((s) => <button key={s} onClick={() => guess(s)} className="rounded-2xl bg-white p-4 text-base font-bold text-brand-ink shadow-card ring-1 ring-brand/10 active:scale-[.98] hover:ring-brand">🕵️ {s}</button>)}
      </div>
      {msg && <p className="text-center text-sm font-semibold text-red-700" role="alert">{msg}</p>}
      <Button variant={hints >= hintList.length ? 'disabled' : 'secondary'} className="w-full" onClick={() => setHints(hints + 1)}>💡 Demander un indice bonus (réduit vos points)</Button>
    </div>
  )
}

const lab = (q: { payload: any }, id?: string) => (q.payload.options as { id: string; label: string }[] | undefined)?.find((o) => o.id === id)?.label ?? '— (pas de réponse)'
const mark = (ok: boolean) => (ok ? '✅' : '❌')
const fr = (n: number) => n.toLocaleString('fr-FR')

function Recap({ round, A, B, nA, nB }: { round: RoundDef; A: Answers; B: Answers; nA: string; nB: string }) {
  const rows: ReactNode[] = []
  const t = round.type
  round.qs.forEach((q, i) => {
    const text = q.payload.text as string
    let body: ReactNode = null
    if (t === 'mirror' || t === 'reverse') body = (<>
      <p>{nA} a répondu : <b>{lab(q, A.self?.[q.id])}</b> · {nB} a deviné : <b>{lab(q, B.guess?.[q.id])}</b> {mark(!!B.guess?.[q.id] && B.guess[q.id] === A.self?.[q.id])}</p>
      <p>{nB} a répondu : <b>{lab(q, B.self?.[q.id])}</b> · {nA} a deviné : <b>{lab(q, A.guess?.[q.id])}</b> {mark(!!A.guess?.[q.id] && A.guess[q.id] === B.self?.[q.id])}</p></>)
    else if (t === 'dilemma') body = <p>{nA} : <b>{lab(q, A.self?.[q.id])}</b> · {nB} : <b>{lab(q, B.self?.[q.id])}</b> {mark(!!A.self?.[q.id] && A.self[q.id] === B.self?.[q.id])}</p>
    else if (t === 'daily_fact' || t === 'truefalse') body = (<><p>Bonne réponse : <b>{lab(q, q.key)}</b></p><p>{nA} {mark(A.self?.[q.id] === q.key)} · {nB} {mark(B.self?.[q.id] === q.key)}</p>{q.payload.explanation && <p className="text-xs text-brand-ink/70">{q.payload.explanation}</p>}</>)
    else if (t === 'budget') body = (<><p>Fourchette : {fr(q.meta.min)} – {fr(q.meta.max)} FCFA · cible {fr(q.meta.target)}</p><p>{nA} : <b>{A.self?.[q.id] !== undefined ? fr(A.self[q.id]) : '—'}</b> · {nB} : <b>{B.self?.[q.id] !== undefined ? fr(B.self[q.id]) : '—'}</b></p></>)
    rows.push(<li key={q.id} className="space-y-1 break-words rounded-2xl bg-white p-3 text-sm text-brand-ink shadow-card">{t !== 'validated_task' && t !== 'enigma' && <b className="block">{i + 1}. {text}</b>}{body}</li>)
  })
  if (t === 'validated_task') rows.push(<li key="vt" className="space-y-2 break-words rounded-2xl bg-white p-3 text-sm text-brand-ink shadow-card"><p>{nA} : {A.self?.text ? `« ${A.self.text} »` : '✔ défi relevé'} {mark(B.validates === true)}</p><p>{nB} : {B.self?.text ? `« ${B.self.text} »` : '✔ défi relevé'} {mark(A.validates === true)}</p></li>)
  if (t === 'enigma') rows.push(<li key="en" className="space-y-1 rounded-2xl bg-white p-3 text-sm text-brand-ink shadow-card"><p>Solution : <b>{String(round.qs[0].key).replace(/^./, (c) => c.toUpperCase())}</b> {mark(!!A.self?.answer)}</p><p>Tentatives : {A.attempts ?? 0} · indices bonus : {A.hints ?? 0}</p></li>)
  return <ul className="space-y-2">{rows}</ul>
}

function Result({ round, A, B, solo, onFinish, onReplay, onExit }: { round: RoundDef; A: Answers; B: Answers; solo: boolean; onFinish: (s: Summary) => void; onReplay: () => void; onExit: () => void }) {
  const res = useMemo(() => scoreRound(round, A, B), [round, A, B])
  const max = Math.round(round.maxPoints * res.multiplier)
  const done = useRef(false)
  useEffect(() => { if (!done.current) { done.current = true; onFinish({ raw: res.raw, final: res.final, max, eliminated: res.eliminated }) } }, [res, max, onFinish])
  const nA = solo ? 'Toi' : 'Partenaire A', nB = solo ? 'Partenaire (simulé)' : 'Partenaire B'
  return (
    <div className="space-y-4">
      <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="space-y-2 rounded-3xl bg-white p-6 text-center shadow-card">
        <p className="text-5xl">{res.eliminated ? '💥' : res.final >= max * 0.7 ? '🏆' : res.final > 0 ? '🎉' : '😅'}</p>
        <p className="text-4xl font-extrabold text-brand">{res.final} <span className="text-lg font-bold text-brand-ink/60">/ {max} pts</span></p>
        <p className="text-sm text-brand-ink/70">Score de la manche : {res.raw} / {round.maxPoints}{res.multiplier !== 1 && <> · × {String(res.multiplier).replace('.', ',')} (Qualification ultime)</>}</p>
        {res.eliminated && <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">💥 Mort subite : une divergence suffit pour passer à 0 sur cette manche.</p>}
        {res.bonusXp > 0 && <p className="rounded-2xl bg-green-100 p-3 text-sm font-semibold text-green-800">🎉 Survie : +{res.bonusXp} XP (des XP, pas des points de classement)</p>}
      </motion.div>
      <Recap round={round} A={A} B={B} nA={nA} nB={nB} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Button variant="secondary" onClick={onReplay}>Rejouer pour tester</Button><Button onClick={onExit}>Retour au programme</Button></div>
    </div>
  )
}

export default function RoundPlayer({ round, solo, onFinish, onExit }: { round: RoundDef; solo: boolean; onFinish: (s: Summary) => void; onExit: () => void }) {
  const steps = useMemo(() => stepsFor(round.type, solo), [round.type, solo])
  const [idx, setIdx] = useState(0)
  const [run, setRun] = useState(0)
  const initialB = useMemo(() => (solo ? simulate(round) : {}), [round, solo, run]) // eslint-disable-line react-hooks/exhaustive-deps
  const [ans, setAns] = useState<{ A: Answers; B: Answers }>({ A: {}, B: initialB })
  const m = mechanic(round.mechanic)!, step = steps[idx]
  const who = (r?: Role) => (solo ? (r === 'A' ? 'Toi' : 'Partenaire (simulé)') : `Partenaire ${r}`)
  const next = () => setIdx((i) => i + 1)
  const patch = (r: Role, a: Answers) => setAns((s) => ({ ...s, [r]: { ...s[r], ...a } }))
  const replay = () => { setRun((x) => x + 1); setIdx(0); setAns({ A: {}, B: solo ? simulate(round) : {} }) }
  const q = round.qs[0].payload
  let body: ReactNode = null
  if (step.k === 'turn') {
    const role = step.role!
    const done = (a: Answers) => { patch(role, a); next() }
    const inner = round.type === 'mirror' || round.type === 'reverse' ? <MirrorTurn round={round} onDone={done} />
      : round.type === 'budget' ? <BudgetRun qs={round.qs} seconds={q.seconds ?? 45} onDone={(self) => done({ self })} />
      : round.type === 'validated_task' ? <TaskTurn round={round} onDone={done} />
      : <QuestionRun qs={round.qs} field="text" mode="per" seconds={q.seconds ?? 45} onDone={(self) => done({ self })} />
    body = <TurnGate key={`${run}-${idx}`} instant={idx === 0} seconds={m.countdown}>{inner}</TurnGate>
  } else if (step.k === 'handoff') body = <Handoff to={who(step.role)} onGo={next} />
  else if (step.k === 'validate') {
    const r = step.role!, other: Role = r === 'A' ? 'B' : 'A'
    body = <ValidateStep round={round} partner={ans[other]} simulated={solo} onDone={(ok) => { patch(r, { validates: ok }); next() }} />
  } else if (step.k === 'clues' || step.k === 'cluesBoth') {
    const pv = q.private
    body = (
      <div className="space-y-4">
        <Banner>{step.k === 'cluesBoth' ? 'Tes indices et ceux de ton partenaire' : `Indices de ${who(step.role)}`}</Banner>
        <h2 className="text-xl font-extrabold text-brand-ink">{q.title}</h2><p className="break-words rounded-2xl bg-white p-4 text-sm text-brand-ink shadow-card">{q.intro}</p>
        {(step.k === 'cluesBoth' || step.role === 'A') && <Clues title={solo ? 'Tes indices' : 'Indices du partenaire A'} clues={pv.A} />}
        {(step.k === 'cluesBoth' || step.role === 'B') && <Clues title={solo ? 'Indices de ton partenaire' : 'Indices du partenaire B'} clues={pv.B} />}
        <Button className="w-full" onClick={next}>J’ai lu mes indices</Button>
      </div>
    )
  } else if (step.k === 'joint') body = <EnigmaJoint round={round} onDone={(a) => { patch('A', a); next() }} />
  else body = <Result round={round} A={ans.A} B={ans.B} solo={solo} onFinish={onFinish} onReplay={replay} onExit={onExit} />

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 sm:max-w-2xl">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3"><span className="text-3xl">{m.emoji}</span><div className="min-w-0"><b className="block truncate text-lg text-brand-ink">{round.name}</b><span className="text-xs font-bold text-brand">Manche {round.letter} · {round.maxPoints} pts{step.k === 'turn' || step.k === 'validate' ? ` · ${who(step.role)}` : ''}</span></div></div>
        {step.k !== 'result' && <button onClick={onExit} className="shrink-0 rounded-full bg-white px-3 py-2 text-xs font-bold text-brand shadow-card">Quitter</button>}
      </div>
      {body}
    </div>
  )
}
