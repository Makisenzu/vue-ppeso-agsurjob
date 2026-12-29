import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DATA_DIR } from './config.mjs'

const TOWNS = ['San Francisco', 'Bayugan', 'Prosperidad', 'Trento', 'Bunawan']

/** The accounts the pretend users sign in with. Kept under 30: Supabase limits sign-ins per 5 minutes. */
export const ACCOUNTS = [
  ...[1, 2].map((n) => ({ key: `ppeso${n}`, kind: 'ppeso', role: 'provincial_peso', town: null })),
  ...TOWNS.map((town, i) => ({ key: `mpeso${i + 1}`, kind: 'mpeso', role: 'municipal_peso', town })),
  ...[1, 2].map((n) => ({ key: `employer${n}`, kind: 'employer', role: 'company_owner', town: null, number: n })),
  ...Array.from({ length: 16 }, (_, i) => ({ key: `applicant${i + 1}`, kind: 'applicant', role: 'applicant', town: null, number: i + 1 })),
].map((account) => ({ ...account, email: `${account.key}@example.com` }))

/** One random password for all of them, made once and kept only on this computer */
export function accountPassword() {
  const file = join(DATA_DIR, 'password')
  if (!existsSync(file)) {
    mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(file, randomBytes(18).toString('base64url'))
  }
  return readFileSync(file, 'utf8')
}
