import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = join(HERE, '.data')
export const SCHEMAS = ['public', 'core', 'applicants', 'employers', 'esmdd', 'system', 'jobs']

function readEnv(path) {
  if (!existsSync(path)) return {}
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/))
      .filter(Boolean)
      .map(([, key, value]) => [key, value.replace(/^(["'])(.*)\1$/, '$2')]),
  )
}

export function stop(message) {
  console.error(`\nSTOPPED: ${message}\n`)
  process.exit(1)
}

/** The project the app and the Supabase CLI use: the load test must never touch it */
function realProjectRefs() {
  const refs = new Set()
  const fromUrl = readEnv(join(HERE, '..', '.env')).VITE_SUPABASE_URL?.match(/https:\/\/([a-z0-9]+)\./)?.[1]
  if (fromUrl) refs.add(fromUrl)
  const linked = join(HERE, '..', 'supabase', '.temp', 'project-ref')
  if (existsSync(linked)) refs.add(readFileSync(linked, 'utf8').trim())
  return refs
}

/** Settings of the TEST project from load-test/.env. Stops when they are missing or point to the real project. */
export function loadTestProject({ database = false } = {}) {
  const env = readEnv(join(HERE, '.env'))
  const url = env.TEST_SUPABASE_URL?.replace(/\/+$/, '')
  if (!url || !env.TEST_SUPABASE_KEY) stop('fill in load-test/.env first (copy load-test/.env.example).')
  // A database on this computer is allowed too: it can't be the real project
  const isLocal = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)
  const ref = isLocal ? '127.0.0.1' : url.match(/^https:\/\/([a-z0-9]+)\.supabase\.co$/)?.[1]
  if (!ref) stop('TEST_SUPABASE_URL must look like https://abcdefgh.supabase.co')

  const real = realProjectRefs()
  if (real.size === 0) stop("can't tell which project is the real one (no .env and no linked project), so nothing is safe to run.")
  if (real.has(ref)) stop('TEST_SUPABASE_URL is your REAL project. Create a separate project for the load test.')

  if (database) {
    const db = env.TEST_DATABASE_URL
    if (!db) stop('TEST_DATABASE_URL is missing in load-test/.env.')
    if ([...real].some((item) => db.includes(item))) stop('TEST_DATABASE_URL is your REAL database.')
    if (!db.includes(ref)) stop('TEST_DATABASE_URL and TEST_SUPABASE_URL are two different projects.')
    if (db.includes('[YOUR-PASSWORD]')) stop('put the test database password in TEST_DATABASE_URL.')
  }
  return { url, ref, key: env.TEST_SUPABASE_KEY, databaseUrl: env.TEST_DATABASE_URL }
}
