import { Variants } from 'framer-motion'

export const spring = { type: 'spring' as const, stiffness: 400, damping: 25 }
export const ease = [0.22, 1, 0.36, 1] as [number, number, number, number]
export const container: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } }
export const item: Variants = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease } } }
export const floaty = { animate: { y: [-6, 6, -6], rotate: [-1.5, 1.5, -1.5] }, transition: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' as const } }
