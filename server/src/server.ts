import './env.js'
import { makePool } from './db/pool.js'
import { systemClock } from './engine/clock.js'
import { createServices } from './services.js'
import { supabaseVerifier } from './auth.js'
import { buildApp } from './app.js'
const pool = makePool()
const verify = supabaseVerifier(process.env.SUPABASE_URL ?? '', process.env.SUPABASE_ANON_KEY ?? '')
buildApp(createServices(pool, systemClock, verify)).listen(Number(process.env.PORT ?? 3001), () => console.log('BDL API up'))
