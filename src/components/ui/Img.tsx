import { useState } from 'react'

type Props = { src?: string; alt: string; className?: string; fallback?: string }

export default function Img({ src, alt, className = '', fallback = '💜' }: Props) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return (
      <div role="img" aria-label={alt} className={`grid place-items-center bg-gradient-to-br from-lilac-200 to-lilac-400 text-4xl ${className}`}>
        {fallback}
      </div>
    )
  }
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} draggable={false} />
}
