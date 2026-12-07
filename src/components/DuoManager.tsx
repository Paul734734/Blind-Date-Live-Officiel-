import { useState } from 'react'
import { Copy, Share2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useDb } from '../hooks/useDb'
import { cancelRequest, createDuo, duoLabel, lookupCode, memberName, renewCode, requestJoin, requestOf, respondRequest } from '../services/duoService'
import { RULES } from '../config/rules'
import Button from './ui/Button'
import Field from './ui/Field'

export default function DuoManager() {
  const { user, duo, toast } = useApp()
  const db = useDb()
  const [code, setCode] = useState('')
  const [preview, setPreview] = useState<string>('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (!user) return null
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); try { await fn(); setErr(''); if (ok) toast('success', ok) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) } }
  const mine = requestOf(db, user.id)

  if (duo?.status === 'pending' && duo.ownerId === user.id) {
    const expired = duo.codeExpiresAt < Date.now()
    const share = () => navigator.share ? navigator.share({ title: 'BLIND DATE LIVE', text: `Rejoins mon duo sur BLIND DATE LIVE avec le code ${duo.code}` }).catch(() => undefined) : copy()
    const copy = () => { navigator.clipboard?.writeText(duo.code).then(() => toast('success', 'Code copié')).catch(() => toast('error', 'Copie impossible')) }
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-brand-ink/70">Partagez ce code avec votre partenaire</p>
        <p className={`text-4xl font-extrabold tracking-[.3em] ${expired ? 'text-brand-ink/30 line-through' : 'text-brand'}`}>{duo.code}</p>
        <p className="text-xs">{expired ? 'Code expiré.' : `Valable jusqu’au ${new Date(duo.codeExpiresAt).toLocaleString('fr-FR')}`}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={copy}>Copier</Button>
          <Button variant="secondary" icon={<Share2 className="h-4 w-4" />} onClick={share}>Partager</Button>
          <Button variant="secondary" onClick={() => run(() => renewCode(), 'Nouveau code généré')}>Nouveau code</Button>
        </div>
        {duo.requestFrom ? (
          <div className="rounded-2xl bg-white p-4 shadow-card"><p className="mb-3 font-semibold">{memberName(db, duo.requestFrom)} souhaite rejoindre votre duo.</p>
            <div className="flex justify-center gap-2"><Button variant={busy ? 'loading' : 'primary'} onClick={() => run(() => respondRequest(user.id, true), 'Duo confirmé !')}>Accepter</Button><Button variant="secondary" onClick={() => run(() => respondRequest(user.id, false))}>Refuser</Button></div></div>
        ) : <p className="text-sm font-semibold text-brand">En attente de votre partenaire…</p>}
      </div>
    )
  }
  if (mine) {
    return <div className="space-y-3 text-center"><p className="font-semibold">Demande envoyée. En attente de confirmation de {memberName(db, mine.ownerId)}…</p><Button variant="secondary" onClick={() => run(() => cancelRequest())}>Annuler la demande</Button></div>
  }
  if (duo) return <p className="text-center font-semibold">Duo : {duoLabel(db, duo)}</p>

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-white p-5 text-center shadow-card"><h3 className="font-extrabold">Créer un duo</h3><p className="mb-3 text-sm text-brand-ink/70">Générez un code à six caractères pour votre partenaire.</p><Button variant={busy ? 'loading' : 'primary'} onClick={() => run(() => createDuo())}>Créer mon duo</Button></div>
      <div className="space-y-3 rounded-3xl bg-white p-5 text-center shadow-card">
        <h3 className="font-extrabold">Rejoindre un duo</h3>
        <Field label="Code du duo" maxLength={RULES.duoCodeLength} value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setPreview(''); setErr('') }} className="text-center tracking-[.3em]" />
        {preview && <p className="rounded-2xl bg-lilac-100 p-3 text-sm font-semibold">Duo de {preview}</p>}
        {preview
          ? <Button variant={busy ? 'loading' : 'primary'} onClick={() => run(() => requestJoin(user.id, code), 'Demande envoyée à votre partenaire')}>Envoyer la demande</Button>
          : <Button variant={busy ? 'loading' : 'secondary'} onClick={() => run(async () => { const r = await lookupCode(code); setPreview(r.ownerName) })}>Vérifier le code</Button>}
      </div>
      {err && <p role="alert" className="text-center text-sm font-semibold text-red-600">{err}</p>}
    </div>
  )
}
