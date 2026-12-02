import { motion } from 'framer-motion'

export default function NeonHearts({ className = '' }: { className?: string }) {
  const d = 'M100 170C20 110 5 55 45 30c25-15 48-2 55 20 7-22 30-35 55-20 40 25 25 80-55 140z'
  return (
    <motion.svg viewBox="0 0 260 200" className={className} aria-hidden="true" animate={{ scale: [1, 1.08, 1], opacity: [0.85, 1, 0.85] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
      <defs>
        <filter id="neon" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <g filter="url(#neon)" fill="none" strokeWidth="5" strokeLinejoin="round">
        <path d={d} stroke="#f0abfc" />
        <path d={d} stroke="#ec4899" transform="translate(70 0)" />
        <ellipse cx="130" cy="150" rx="115" ry="22" stroke="#d946ef" strokeWidth="3" />
      </g>
    </motion.svg>
  )
}
