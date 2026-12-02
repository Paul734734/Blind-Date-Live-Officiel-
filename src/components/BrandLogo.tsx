type Props = { variant?: 'full' | 'compact' | 'white'; className?: string }

export default function BrandLogo({ variant = 'full', className = '' }: Props) {
  const white = variant === 'white'
  const top = white ? '#ffffff' : '#1e1035'
  const main = white ? '#f5d0fe' : '#7e22ce'
  const heart = white ? '#f0abfc' : '#d946ef'
  const serif = "Georgia, 'Times New Roman', serif"
  const hp = 'M0 -3C-4 -9 -12 -4 -7 3L0 10L7 3C12 -4 4 -9 0 -3Z'
  if (variant === 'compact') {
    return (
      <svg viewBox="0 0 130 72" className={className} role="img" aria-label="BDL">
        <text x="65" y="52" textAnchor="middle" fontFamily={serif} fontStyle="italic" fontWeight="700" fontSize="58" letterSpacing="-2" fill={main}>BDL</text>
        <path d="M8 62C40 74 90 72 124 56" fill="none" stroke={main} strokeWidth="2.5" strokeLinecap="round" />
        <path d={hp} fill={heart} transform="translate(30 38) scale(.75)" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 240 100" className={className} role="img" aria-label="BLIND DATE LIVE">
      <text x="120" y="24" textAnchor="middle" fontFamily="'Plus Jakarta Sans', system-ui, sans-serif" fontWeight="800" fontSize="22" letterSpacing="3" fill={top}>BLIND DATE</text>
      <text x="120" y="80" textAnchor="middle" fontFamily={serif} fontStyle="italic" fontWeight="700" fontSize="62" letterSpacing="-2" fill={main}>LIVE</text>
      <path d="M16 90C70 102 150 98 224 72" fill="none" stroke={main} strokeWidth="3" strokeLinecap="round" />
      <path d="M40 84C70 74 100 90 130 82" fill="none" stroke={main} strokeWidth="2" strokeLinecap="round" />
      <path d={hp} fill={heart} transform="translate(66 62) scale(.8)" />
    </svg>
  )
}
