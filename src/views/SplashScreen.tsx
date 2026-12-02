import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'
import { floaty } from '../components/motion'
import BrandLogo from '../components/BrandLogo'
import NeonHearts from '../components/ui/NeonHearts'

export default function SplashScreen() {
  const { go } = useApp()
  useEffect(() => {
    const t = setTimeout(() => go('landing'), 2000)
    return () => clearTimeout(t)
  }, [])
  return (
    <button onClick={() => go('landing')} aria-label="Continuer" className="relative flex min-h-screen w-full flex-col items-center justify-center gap-6 overflow-hidden bg-gradient-to-b from-brand-night to-brand text-white">
      <motion.span {...floaty} className="absolute left-[12%] top-[20%] text-3xl">💜</motion.span>
      <motion.span {...floaty} className="absolute right-[14%] top-[32%] text-2xl">💗</motion.span>
      <motion.span {...floaty} className="absolute bottom-[18%] left-[20%] text-2xl">💜</motion.span>
      <BrandLogo variant="white" className="w-64" />
      <NeonHearts className="h-44 w-72" />
      <div>
        <p className="text-2xl font-extrabold">Préparez-vous…</p>
        <p className="mt-1 text-sm text-white/80">Une belle surprise vous attend ❤️</p>
      </div>
    </button>
  )
}
