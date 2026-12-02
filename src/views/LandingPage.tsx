import { ArrowLeft, ArrowRight, Bell, ChevronDown, Heart, Play, Trophy } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'
import { assets } from '../constants/assets'
import { container, floaty, item } from '../components/motion'
import { BottomNav, TopNav } from '../components/ui/Navigation'
import BrandLogo from '../components/BrandLogo'
import Button from '../components/ui/Button'
import Img from '../components/ui/Img'

const heartPath = 'M100 180C15 118 0 55 42 28c26-16 50-2 58 22 8-24 32-38 58-22 42 27 27 90-58 152z'
const mask = 'radial-gradient(ellipse 75% 80% at 55% 50%, black 58%, transparent 95%)'
const neon = 'drop-shadow(0 0 25px rgba(255,255,255,0.9)) drop-shadow(0 0 45px rgba(217,70,239,0.7))'

export default function LandingPage() {
  const { go } = useApp()
  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#f3e8ff] via-[#faf5ff] to-[#f5d0fe]">
      <TopNav />

      <section className="relative hidden min-h-[calc(100vh-96px)] grid-cols-2 items-center gap-6 px-10 pb-28 md:grid">
        <motion.div variants={container} initial="hidden" animate="show" className="relative z-10">
          <motion.p variants={item} className="mb-4 text-xs font-bold tracking-[.35em] text-brand-ink">— BLIND DATE LIVE —</motion.p>
          <motion.h1 variants={item} className="text-5xl font-extrabold leading-[1.05] text-brand-ink xl:text-6xl">
            Votre couple,<br />votre défi, <span className="text-[#7e22ce]">votre victoire !</span>
          </motion.h1>
          <motion.p variants={item} className="mt-6 max-w-sm text-base text-brand-ink/80">Le rendez-vous des couples qui aiment relever des défis !</motion.p>
          <motion.div variants={item} className="mt-8 flex flex-wrap gap-3">
            <Button icon={<Play className="h-4 w-4 fill-white" />} onClick={() => go('auth')}>Commencer</Button>
            <Button variant="secondary" icon={<ArrowRight className="h-4 w-4" />} onClick={() => go('auth')}>Découvrir</Button>
          </motion.div>
          <motion.div variants={item} className="mt-10 flex items-center gap-3">
            <div className="flex -space-x-3">
              {[assets.heroCouple, assets.coupleHeartFrame, assets.heroCouple, assets.coupleHeartFrame].map((s, i) => (
                <Img key={i} src={s} alt="Utilisateur" className="h-10 w-10 rounded-full object-cover object-top ring-2 ring-white" />
              ))}
            </div>
            <p className="text-sm leading-tight text-brand-ink/80"><b className="text-brand-ink">Duo</b><br />couples uniquement</p>
          </motion.div>
        </motion.div>

        <div className="relative flex items-center justify-center">
          <motion.svg viewBox="0 0 200 200" aria-hidden="true" className="absolute h-[112%] w-[88%] -rotate-6" style={{ filter: neon }} animate={{ scale: [1, 1.04, 1], opacity: [0.8, 1, 0.8] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
            <path d={heartPath} fill="rgba(233,213,255,.28)" stroke="#ffffff" strokeWidth="3.5" />
            <path d={heartPath} fill="none" stroke="#f0abfc" strokeWidth="1.5" transform="translate(4 4)" />
          </motion.svg>
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }} className="relative z-10 w-full max-w-2xl" style={{ WebkitMaskImage: mask, maskImage: mask }}>
            <Img src={assets.heroCouple} alt="Couple BLIND DATE LIVE" className="w-full object-contain mix-blend-multiply" />
          </motion.div>
          <motion.span {...floaty} className="absolute left-2 top-12 z-20 text-3xl drop-shadow-lg">💜</motion.span>
          <motion.span {...floaty} className="absolute right-4 top-24 z-20 text-2xl drop-shadow-lg">💜</motion.span>
          <motion.span {...floaty} className="absolute bottom-32 right-0 z-20 text-3xl drop-shadow-lg">💜</motion.span>
        </div>

        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.5 }} className="absolute bottom-6 right-[4%] z-20 flex items-center gap-8 rounded-full border border-white/30 bg-gradient-to-r from-[#6b21a8]/85 via-[#7e22ce]/80 to-[#581c87]/85 px-8 py-4 text-white shadow-[0_20px_50px_rgba(88,28,135,0.3)] backdrop-blur-xl">
          <div className="flex items-center gap-2"><Heart className="fill-neon-pink text-neon-pink" /><p className="text-xl font-extrabold leading-none">98%<span className="block text-[10px] font-medium opacity-80">Compatibilité</span></p></div>
          <div className="flex items-center gap-2"><Trophy className="text-yellow-300" /><p className="text-xl font-extrabold leading-none">+10K<span className="block text-[10px] font-medium opacity-80">Couples</span></p></div>
          <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-full bg-violet-500 text-[10px] font-extrabold">LIVE</span><p className="text-xl font-extrabold leading-none">LIVE<span className="block text-[10px] font-medium opacity-80">Chaque semaine</span></p></div>
        </motion.div>
      </section>

      <section className="relative flex min-h-screen flex-col items-center overflow-hidden px-6 pb-24 pt-4 text-center md:hidden">
        <div className="relative z-10 flex w-full items-center justify-between text-brand-ink">
          <button aria-label="Retour" onClick={() => go('splash')}><ArrowLeft className="h-6 w-6" /></button>
          <button aria-label="Notifications" onClick={() => go('auth')}><Bell className="h-6 w-6" /></button>
        </div>
        <motion.div variants={container} initial="hidden" animate="show" className="relative z-10 flex flex-col items-center">
          <motion.div variants={item}><BrandLogo className="mt-1 h-24 w-auto" /></motion.div>
          <motion.h1 variants={item} className="mt-4 text-[28px] font-extrabold leading-[1.15] tracking-tight text-[#1e1035] sm:text-3xl">
            Votre couple, votre défi,<br /><span className="whitespace-nowrap">votre victoire !</span>
          </motion.h1>
          <motion.p variants={item} className="mt-3 max-w-xs text-sm text-brand-ink/80">Le rendez-vous des couples qui aiment relever des défis !</motion.p>
          <motion.div variants={item} className="mt-6 w-full max-w-xs"><Button className="w-full" icon={<ArrowRight className="h-4 w-4" />} onClick={() => go('auth')}>Commencer</Button></motion.div>
          <motion.button variants={item} onClick={() => go('auth')} className="mt-6 flex flex-col items-center text-sm font-semibold text-brand-ink">
            Découvrir l’univers<ChevronDown className="h-5 w-5" />
          </motion.button>
        </motion.div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%]">
          <Img src={assets.mobileRoofCouple} alt="Couple sur un toit au crépuscule" className="h-full w-full object-cover object-bottom" />
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#f3e8ff] via-[#f3e8ff]/60 to-transparent" />
        </div>
      </section>
      <BottomNav />
    </div>
  )
}
