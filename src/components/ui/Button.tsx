import { ReactNode } from 'react'
import { HTMLMotionProps, motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { spring } from '../motion'

type Variant = 'primary' | 'secondary' | 'loading' | 'success' | 'disabled'
type Props = Omit<HTMLMotionProps<'button'>, 'children'> & { variant?: Variant; icon?: ReactNode; children?: ReactNode }

const styles: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark shadow-btn',
  secondary: 'bg-white/80 text-brand border-2 border-brand/60 hover:bg-white',
  loading: 'bg-brand text-white shadow-btn cursor-wait',
  success: 'bg-[#dcfce7] text-[#166534] border-2 border-[#4ade80]',
  disabled: 'bg-[#e5e7eb] text-white cursor-not-allowed'
}

export default function Button({ variant = 'primary', icon, children, className = '', disabled, ...rest }: Props) {
  const off = variant === 'disabled' || variant === 'loading' || disabled
  return (
    <motion.button
      {...rest}
      disabled={off}
      aria-busy={variant === 'loading'}
      whileHover={off ? undefined : { scale: 1.03, y: -2 }}
      whileTap={off ? undefined : { scale: 0.96 }}
      transition={spring}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold ${styles[variant]} ${className}`}
    >
      {variant === 'loading' ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {variant === 'loading' ? 'Chargement…' : children}
    </motion.button>
  )
}
