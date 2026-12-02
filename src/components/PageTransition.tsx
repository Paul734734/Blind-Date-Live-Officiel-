import { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ease } from './motion'

export default function PageTransition({ children, soft = false }: { children: ReactNode; soft?: boolean }) {
  const v = soft
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, y: 14, scale: 0.99 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -10 } }
  return <motion.div {...v} transition={{ duration: 0.28, ease }}>{children}</motion.div>
}
