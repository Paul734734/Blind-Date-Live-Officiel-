import { InputHTMLAttributes } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }

export default function Field({ label, error, id, className = '', ...rest }: Props) {
  const key = id ?? `f-${label.replace(/\W/g, '')}`
  return (
    <div className="text-left">
      <label htmlFor={key} className="mb-1 block text-sm font-semibold">{label}</label>
      <input id={key} aria-invalid={!!error} {...rest} className={`w-full rounded-full bg-white px-4 py-3 text-sm shadow-card outline-none ring-brand/40 focus:ring-2 ${className}`} />
      {error && <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
    </div>
  )
}
