import { makePool, migrate } from './db/pool.js'
import { systemClock } from './engine/clock.js'
import { createServices } from './services.js'
import { buildApp } from './app.js'
const pool = makePool(); await migrate(pool)
buildApp(createServices(pool, systemClock)).listen(Number(process.env.PORT ?? 3001), () => console.log('BDL API up'))
