import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Send } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useDb } from '../hooks/useDb'
import { fileToDataUrl, markRead, sendMessage } from '../services/miscServices'
import Button from '../components/ui/Button'

export default function ChatView() {
  const { user, duo, partner, go, toast } = useApp()
  const db = useDb()
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const msgs = duo ? db.messages.filter((m) => m.duoId === duo.id) : []
  useEffect(() => { if (user && duo) markRead(duo.id, user.id) }, [msgs.length, user?.id, duo?.id])
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [msgs.length])
  if (!user) return null
  if (!duo || !partner) return <div className="mx-auto max-w-md space-y-3 rounded-3xl bg-white p-6 text-center shadow-card"><p>La messagerie est réservée aux deux partenaires d’un duo confirmé.</p><Button onClick={() => go('us')}>Gérer mon duo</Button></div>
  const send = async () => { const t = text, p = photo; setText(''); setPhoto(''); try { await sendMessage(duo.id, user.id, t, p || undefined) } catch (e) { setText(t); setPhoto(p); toast('error', (e as Error).message) } }
  let day = ''
  return (
    <div className="mx-auto flex h-[calc(100vh-14rem)] max-w-xl flex-col rounded-3xl bg-white p-3 shadow-card md:h-[70vh]">
      <p className="border-b pb-2 text-center font-bold">💬 {partner.firstName || 'Partenaire'}</p>
      <div className="flex-1 space-y-2 overflow-y-auto p-2">
        {msgs.length === 0 && <p className="mt-10 text-center text-sm text-brand-ink/60">Aucun message. Écrivez le premier !</p>}
        {msgs.map((m) => {
          const d = new Date(m.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
          const show = d !== day
          day = d
          const me = m.from === user.id
          return (
            <div key={m.id}>
              {show && <p className="my-2 text-center text-[11px] text-brand-ink/50">{d}</p>}
              <div className={`flex ${me ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${me ? 'rounded-br-sm bg-brand text-white' : 'rounded-bl-sm bg-lilac-100'}`}>
                  {m.photo && <img src={m.photo} alt="Photo partagée" className="mb-1 max-h-56 rounded-xl" />}
                  {m.text}<span className="mt-0.5 block text-[10px] opacity-60">{new Date(m.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            </div>
          )
        })}
        <div ref={end} />
      </div>
      {photo && <img src={photo} alt="Aperçu" className="mb-2 h-16 w-16 rounded-xl object-cover" />}
      <div className="flex gap-2">
        <button aria-label="Ajouter une photo" onClick={() => file.current?.click()} className="grid h-11 w-11 place-items-center rounded-full bg-lilac-100"><ImagePlus className="h-5 w-5 text-brand" /></button>
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { setPhoto(await fileToDataUrl(f)) } catch (x) { toast('error', (x as Error).message) } e.target.value = '' }} />
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Écrire un message…" aria-label="Message" className="min-w-0 flex-1 rounded-full bg-lilac-100 px-4 text-sm outline-none" />
        <button aria-label="Envoyer" onClick={send} className="grid h-11 w-11 place-items-center rounded-full bg-brand text-white"><Send className="h-4 w-4" /></button>
      </div>
    </div>
  )
}
