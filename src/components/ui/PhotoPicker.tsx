import { useRef } from 'react'
import { Camera } from 'lucide-react'
import { fileToDataUrl } from '../../services/miscServices'
import { useApp } from '../../context/AppContext'
import Img from './Img'

type Props = { value: string; onChange: (url: string) => void; label: string; round?: boolean }

export default function PhotoPicker({ value, onChange, label, round = true }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const { toast } = useApp()
  const pick = async (f?: File) => {
    if (!f) return
    try { onChange(await fileToDataUrl(f)) } catch (e) { toast('error', (e as Error).message) }
  }
  return (
    <button type="button" onClick={() => ref.current?.click()} aria-label={label} className="relative mx-auto block">
      <Img src={value} alt={label} fallback="📷" className={`h-24 w-24 object-cover ring-4 ring-white ${round ? 'rounded-full' : 'rounded-2xl'}`} />
      <span className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full bg-brand text-white shadow-btn"><Camera className="h-4 w-4" /></span>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
    </button>
  )
}
