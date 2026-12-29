/** Signs the pretend users in, then starts k6. "try" is 5 users for a minute; "full" goes up to 300. */
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ACCOUNTS, accountPassword } from './accounts.mjs'
import { DATA_DIR, HERE, loadTestProject, stop } from './config.mjs'

const PLANS = {
  try: [{ users: 5, seconds: 60 }],
  full: [20, 50, 100, 200, 300].map((users) => ({ users, seconds: 100 })),
}
const plan = PLANS[process.argv[2]]
if (!plan) stop('use "npm run try" or "npm run full".')
if (spawnSync('k6', ['version'], { stdio: 'ignore' }).status !== 0) stop('k6 is not installed (https://grafana.com/docs/k6/latest/set-up/install-k6/).')

const project = loadTestProject()
const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))

async function signIn(account) {
  for (let attempt = 1; ; attempt++) {
    const reply = await fetch(`${project.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: project.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: accountPassword() }),
    }).catch((error) => stop(`can't reach the test project: ${error.cause?.message ?? error.message}`))
    const body = await reply.json().catch(() => ({}))
    if (reply.ok) return { ...account, id: body.user.id, token: body.access_token }
    if (reply.status !== 429 || attempt === 6) stop(`${account.email} can't sign in: ${body.msg ?? body.message ?? reply.status}`)
    console.log('Supabase limits how fast accounts sign in. Waiting a minute…')
    await wait(60)
  }
}

async function read(schema, path, account) {
  const reply = await fetch(`${project.url}/rest/v1/${path}`, { headers: { apikey: project.key, Authorization: `Bearer ${account.token}`, 'Accept-Profile': schema } })
  const body = await reply.json().catch(() => ({}))
  if (!reply.ok) {
    if (reply.status === 406 || body.code === 'PGRST106') stop('the API doesn\'t serve every schema yet. In the TEST project open Project Settings > Data API > Exposed schemas and add: core, applicants, employers, esmdd, system.')
    stop(`the test project answered ${reply.status}: ${body.message ?? ''}`)
  }
  return body
}

console.log('Signing in the pretend users…')
const accounts = []
for (const account of ACCOUNTS) accounts.push(await signIn(account))

for (const account of accounts.filter((item) => item.kind === 'applicant')) {
  const [record] = await read('applicants', `applicants?select=id&profile_id=eq.${account.id}`, account)
  if (!record) stop(`${account.email} has no jobseeker record. Run "npm run setup" again on an empty project.`)
  account.applicantId = record.id
}
for (const account of accounts.filter((item) => item.kind === 'employer')) {
  const [company] = await read('employers', `companies?select=id&profile_id=eq.${account.id}`, account)
  const [establishment] = await read('employers', `establishments?select=id&company_id=eq.${company?.id}`, account)
  account.vacancies = (await read('esmdd', `job_vacancies?select=id&establishment_id=eq.${establishment?.id}&limit=10`, account)).map((row) => row.id)
  if (!account.vacancies.length) stop(`${account.email} has no vacancies. Run "npm run setup" again on an empty project.`)
}
const vacancies = (await read('esmdd', 'job_vacancies?select=id&status=eq.open&limit=200', accounts[0])).map((row) => row.id)

writeFileSync(join(DATA_DIR, 'session.json'), JSON.stringify({ url: project.url, key: project.key, accounts, vacancies }))

const minutes = Math.ceil(plan.reduce((total, step) => total + step.seconds + 20, 0) / 60)
console.log(`Starting: up to ${plan.at(-1).users} users, about ${minutes} minute(s). Press Ctrl+C to stop.\n`)
// The working folder is this one, so k6 gets no path with spaces
const { status } = spawnSync('k6', ['run', '--quiet', '-e', `STEPS=${JSON.stringify(plan)}`, 'load.js'], { cwd: HERE, stdio: 'inherit' })
if (status === 99) console.log('k6 stopped early or a limit was passed: see the "failed" column.')
