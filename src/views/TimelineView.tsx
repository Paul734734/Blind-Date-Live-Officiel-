import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useDb } from '../hooks/useDb'
import { addPost, deletePost, editPost } from '../services/miscServices'
import Button from '../components/ui/Button'
import PhotoPicker from '../components/ui/PhotoPicker'

export default function TimelineView() {
  const { user, duo, go, toast } = useApp()
  const db = useDb()
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  if (!user) return null
  if (!duo || duo.status === 'pending') return <div className="mx-auto max-w-md space-y-3 rounded-3xl bg-white p-6 text-center shadow-card"><p>La Timeline est l’espace souvenirs de votre duo confirmé.</p><Button onClick={() => go('us')}>Gérer mon duo</Button></div>
  const posts = db.posts.filter((p) => p.duoId === duo.id).sort((a, b) => b.at - a.at)
  const publish = async () => { try { await addPost(duo.id, user.id, text, photo || undefined); setText(''); setPhoto(''); toast('success', 'Souvenir publié.') } catch (e) { toast('error', (e as Error).message) } }
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-extrabold">Timeline</h1>
      <div className="space-y-3 rounded-3xl bg-white p-4 shadow-card">
        <PhotoPicker label="Ajouter une photo" value={photo} onChange={setPhoto} round={false} />
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Un moment à partager…" aria-label="Souvenir" rows={2} className="w-full rounded-2xl bg-lilac-100 p-3 text-sm outline-none" />
        <Button className="w-full" onClick={publish}>Publier</Button>
      </div>
      {posts.length === 0 && <p className="text-center text-sm text-brand-ink/60">Aucun souvenir pour le moment.</p>}
      {posts.map((p) => (
        <article key={p.id} className="rounded-3xl bg-white p-4 shadow-card">
          <div className="mb-2 flex items-center justify-between text-xs text-brand-ink/60"><b className="text-sm text-brand-ink">{db.users.find((u) => u.id === p.author)?.firstName || 'Partenaire'}</b><span>{new Date(p.at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}{p.edited && ' · modifié'}</span></div>
          {p.photo && <img src={p.photo} alt="Souvenir" className="mb-2 max-h-80 w-full rounded-2xl object-cover" />}
          {editing === p.id ? <div className="space-y-2"><textarea value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Modifier" className="w-full rounded-2xl bg-lilac-100 p-3 text-sm" /><Button onClick={() => { editPost(p.id, user.id, draft).then(() => setEditing(null)).catch((e) => toast('error', (e as Error).message)) }}>Enregistrer</Button></div> : <p className="text-sm">{p.text}</p>}
          {p.author === user.id && editing !== p.id && <div className="mt-2 flex gap-3 text-brand"><button aria-label="Modifier" onClick={() => { setEditing(p.id); setDraft(p.text) }}><Pencil className="h-4 w-4" /></button><button aria-label="Supprimer" onClick={() => window.confirm('Supprimer ce souvenir ?') && deletePost(p.id, user.id).catch((e) => toast('error', (e as Error).message))}><Trash2 className="h-4 w-4" /></button></div>}
        </article>
      ))}
    </div>
  )
}
