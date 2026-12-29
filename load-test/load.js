/**
 * The load test itself (k6). Start it with "npm run try" or "npm run full", never directly: the runner checks
 * that it points to the test project and signs the pretend users in.
 */
import http from 'k6/http'
import exec from 'k6/execution'
import { sleep } from 'k6'
import { Rate, Trend } from 'k6/metrics'

const session = JSON.parse(open('./.data/session.json'))
const STEPS = JSON.parse(__ENV.STEPS)
const RAMP_SECONDS = 20

/** Time until everything a page asks for has arrived */
const pageTime = new Trend('page_time', true)
/** Pages where at least one request failed */
const pageFailed = new Rate('page_failed')

/** Out of 100 people: mostly jobseekers and visitors, a few PESO staff and employers */
const MIX = [
  ['applicant', 70],
  ['visitor', 14],
  ['mpeso', 9],
  ['employer', 4],
  ['ppeso', 3],
]

const PAGES = [
  'Home page', 'Applicant opens the app', 'Job list', 'Job search', 'Job details', 'Apply to a job', 'My applications', 'Job fairs',
  'MPESO dashboard', 'Applicant registry', 'Registry search', 'Vacancies for the town', 'Matching jobseekers', 'Referrals',
  'GIP interns', 'GIP applicants', 'SPES dashboard', 'SPES applicants', 'TUPAD', 'Program applications', 'Skills demand', 'Skill repository', 'Companies',
  'Employer vacancies', 'Applicants of a vacancy', 'Applicants by fit',
]

const stages = STEPS.flatMap(({ users, seconds }) => [
  { target: users, duration: `${RAMP_SECONDS}s` },
  { target: users, duration: `${seconds}s` },
])

// Naming a group in a threshold is how k6 keeps separate numbers for it; "max>=0" always passes
const keep = (metric, tag, values, rule) => Object.fromEntries(values.map((value) => [`${metric}{${tag}:${value}}`, [rule]]))
const stepNames = [...STEPS.map(({ users }) => String(users)), 'changing']

export const options = {
  scenarios: { everyone: { executor: 'ramping-vus', startVUs: 0, stages, gracefulRampDown: '15s', gracefulStop: '15s' } },
  summaryTrendStats: ['med', 'p(95)', 'max', 'count'],
  thresholds: {
    // Half the pages failing means the limit is found: stop instead of pushing on
    page_failed: [{ threshold: 'rate<0.5', abortOnFail: true, delayAbortEval: '40s' }],
    ...keep('page_time', 'users', stepNames, 'max>=0'),
    ...keep('page_failed', 'users', stepNames, 'rate>=0'),
    ...keep('page_time', 'page', PAGES, 'max>=0'),
    ...keep('page_failed', 'page', PAGES, 'rate>=0'),
  },
}

/** The step running now, or "changing" while people are still being added */
function currentStep() {
  let seconds = (Date.now() - exec.scenario.startTime) / 1000
  for (const step of STEPS) {
    if (seconds < RAMP_SECONDS) return 'changing'
    if (seconds < RAMP_SECONDS + step.seconds) return String(step.users)
    seconds -= RAMP_SECONDS + step.seconds
  }
  return 'changing'
}

const random = (max) => Math.floor(Math.random() * max)
const oneOf = (items) => items[random(items.length)]

function headers(account, schema, extra = {}) {
  const base = { apikey: session.key, 'Accept-Profile': schema, 'Content-Profile': schema, 'Content-Type': 'application/json', 'Accept-Encoding': 'gzip', ...extra }
  // A visitor sends only the publishable key; a local PostgREST knows no keys
  if (account) base.Authorization = `Bearer ${account.token}`
  return base
}
const get = (schema, path, extra) => (account) => ['GET', `${session.url}/rest/v1/${path}`, null, { headers: headers(account, schema, extra), tags: { name: path.split('?')[0] } }]
const rpc = (schema, name, args = {}) => (account) => ['POST', `${session.url}/rest/v1/rpc/${name}`, JSON.stringify(args), { headers: headers(account, schema), tags: { name } }]

let shownErrors = 0

/** Opens a page: its requests go out together, as in the app. Then the person reads for a few seconds. */
function openPage(page, account, requests) {
  const users = currentStep()
  const started = Date.now()
  const replies = http.batch(requests.map((request) => request(account)))
  const tags = { page, users }
  pageTime.add(Date.now() - started, tags)
  const failed = replies.filter((reply) => reply.status < 200 || reply.status >= 300)
  pageFailed.add(failed.length > 0, tags)
  if (failed.length && shownErrors < 2) {
    shownErrors++
    console.warn(`${page} (${users} users): ${failed[0].status || 'no answer'} ${String(failed[0].body || failed[0].error).slice(0, 200)}`)
  }
  sleep(2 + Math.random() * 6)
  return replies
}

const jsonOf = (reply) => {
  try {
    return reply.json()
  } catch {
    return null
  }
}

const SEARCHES = ['santos', 'maria', 'reyes', 'jose', 'garcia', 'mendoza', 'flores', 'rose']
const JOB_SEARCHES = ['cashier', 'driver', 'clerk', 'teacher', 'nurse', 'welder', 'cook']

/** What every signed-in page loads first: the account, the privacy status and the bell */
const appStart = (account) => [
  get('core', `profiles?select=*&id=eq.${account.id}`),
  rpc('core', 'my_privacy_status'),
  get('system', `notifications?select=*&recipient_id=eq.${account.id}&order=created_at.desc&limit=20`),
  get('system', `notifications?select=id&recipient_id=eq.${account.id}&is_read=eq.false&limit=1`, { Prefer: 'count=exact' }),
]

function visitor() {
  openPage('Home page', null, [
    get('system', 'site_contents?select=*&status=eq.published&order=sort_order.asc'),
    get('system', 'landing_program_cards?select=*'),
    get('system', 'landing_municipality_logos?select=*'),
    get('system', 'peso_achievements?select=*&order=created_at.desc'),
    get('system', 'peso_news_posts?select=id,slug,title,summary,cover_path,published_at&status=eq.published&order=published_at.desc&limit=6'),
  ])
}

const jobList = (search, page) => rpc('esmdd', 'search_open_job_vacancies', { p_search: search, p_limit: 12, p_offset: page * 12 })

function applicant(account) {
  openPage('Applicant opens the app', account, [...appStart(account), get('applicants', `applicants?select=*&profile_id=eq.${account.id}`)])
  openPage('Job list', account, [jobList(null, 0)])
  const [found] = openPage('Job search', account, [jobList(oneOf(JOB_SEARCHES), random(3))])
  const jobs = jsonOf(found)
  const job = Array.isArray(jobs) && jobs.length ? oneOf(jobs).id : oneOf(session.vacancies)
  openPage('Job details', account, [
    rpc('esmdd', 'search_open_job_vacancies', { p_job_vacancy_id: job }),
    get('esmdd', `job_vacancies?select=job_description,educational_level,course_shs_strand,work_experience_months,eligibility&id=eq.${job}`),
    get('esmdd', `job_vacancy_skills?select=job_vacancy_id,skill_name,is_required&job_vacancy_id=in.(${job})&order=is_required.desc,created_at.asc`),
    get('esmdd', `job_vacancy_requirements?select=requirement_name,is_required&job_vacancy_id=eq.${job}&order=sort_order.asc`),
    get('esmdd', `job_vacancy_stages?select=id,stage_name,sort_order&job_vacancy_id=eq.${job}&order=sort_order.asc`),
    get('esmdd', `job_vacancy_applications?select=id,stage&job_vacancy_id=eq.${job}&applicant_id=eq.${account.applicantId}`),
    rpc('esmdd', 'my_job_vacancy_fit', { p_job_vacancy_id: job }),
  ])
  if (Math.random() < 0.3) openPage('Apply to a job', account, [rpc('esmdd', 'apply_to_job_vacancy', { p_job_vacancy_id: job })])
  if (Math.random() < 0.5) {
    openPage('My applications', account, [
      get('esmdd', `gip_applicants?select=id,status,status_remarks,created_at,updated_at,gips(id)&applicant_id=eq.${account.applicantId}`),
      get('applicants', `spes_form?select=*&or=(applicant_id.eq.${account.applicantId},profile_id.eq.${account.id})`),
      get('esmdd', `tupad_applicants?select=id,status,status_remarks,created_at,updated_at,tupad(id)&applicant_id=eq.${account.applicantId}`),
      get('esmdd', `job_vacancy_applications?select=id,job_vacancy_id,stage,status_remarks,created_at,updated_at,job_vacancies(position_title),job_vacancy_stages!stage_id(stage_name)&applicant_id=eq.${account.applicantId}`),
    ])
  } else openPage('Job fairs', account, [rpc('esmdd', 'list_job_fair_events', { p_include_past: false })])
}

const registry = (search, page) =>
  rpc('applicants', 'applicant_registry_page', {
    p_search: search, p_gender: 'ALL', p_employment_status: 'ALL', p_program: 'ALL', p_municipality: 'ALL', p_entered_by: 'ALL', p_limit: 10, p_offset: page * 10,
  })

function openRegistry(account) {
  openPage('Applicant registry', account, [registry(null, random(20)), rpc('applicants', 'applicant_registry_stats'), rpc('applicants', 'applicant_registry_municipalities')])
  openPage('Registry search', account, [registry(oneOf(SEARCHES), 0)])
}

const YEAR = new Date().getFullYear()
const PROGRAM_PAGES = {
  'GIP interns': () => [rpc('esmdd', 'gip_interns_page', { p_limit: 8, p_offset: random(5) * 8 }), rpc('esmdd', 'gip_interns_summary')],
  'GIP applicants': () => [rpc('esmdd', 'gip_applicants_page', { p_limit: 8, p_offset: random(5) * 8 }), rpc('esmdd', 'gip_applicants_summary')],
  'SPES dashboard': () => [rpc('esmdd', 'spes_appointments_page', { p_year: YEAR, p_limit: 10 }), rpc('esmdd', 'spes_appointments_summary', { p_year: YEAR })],
  'SPES applicants': () => [rpc('applicants', 'spes_forms_page', { p_document_keys: ['has_resume', 'has_spes_form', 'has_birth_certificate'], p_limit: 10 })],
  TUPAD: () => [
    rpc('esmdd', 'tupad_batches_page', { p_limit: 10 }),
    rpc('esmdd', 'tupad_batches_summary'),
    rpc('esmdd', 'tupad_applicants_page', { p_document_options: ['NSRP Form', 'Valid ID'], p_limit: 10 }),
  ],
}
const openProgram = (account, page) => openPage(page, account, PROGRAM_PAGES[page]())

function mpeso(account) {
  openPage('MPESO dashboard', account, [...appStart(account), rpc('esmdd', 'municipal_peso_dashboard')])
  openRegistry(account)
  openPage('Vacancies for the town', account, [rpc('esmdd', 'municipal_vacancy_supply', { p_supply: 'UNEMPLOYED' })])
  const vacancy = oneOf(session.vacancies)
  openPage('Matching jobseekers', account, [
    rpc('esmdd', 'municipal_vacancy_skill_supply', { p_vacancy_id: vacancy, p_supply: 'UNEMPLOYED' }),
    rpc('esmdd', 'municipal_vacancy_candidates', { p_vacancy_id: vacancy, p_supply: 'UNEMPLOYED' }),
  ])
  openPage('Referrals', account, [rpc('esmdd', 'peso_referrals_page', { p_view: 'received', p_status: 'ALL', p_limit: 10 })])
  openProgram(account, oneOf(Object.keys(PROGRAM_PAGES)))
}

function ppeso(account) {
  openRegistry(account)
  openPage('Program applications', account, [rpc('esmdd', 'program_applications_page', { p_limit: 10, p_offset: random(5) * 10 })])
  openPage('Skills demand', account, [
    rpc('esmdd', 'skills_demand_summary', { p_municipality: null, p_supply: 'UNEMPLOYED' }),
    rpc('esmdd', 'skills_demand_search', { p_supply: 'UNEMPLOYED', p_limit: 10 }),
  ])
  openPage('Skill repository', account, [rpc('applicants', 'skill_repository_summary')])
  openPage('Companies', account, [rpc('employers', 'company_directory_page', { p_limit: 10 }), rpc('employers', 'company_directory_towns')])
  for (const page of Object.keys(PROGRAM_PAGES)) openProgram(account, page)
}

function employer(account) {
  openPage('Employer vacancies', account, [
    ...appStart(account),
    get('esmdd', `job_vacancies?select=id,position_title,status,vacancy_count,created_at&id=in.(${account.vacancies})&order=created_at.desc`, { Prefer: 'count=exact' }),
    rpc('esmdd', 'job_vacancy_application_stats', { p_job_vacancy_ids: account.vacancies }),
  ])
  const vacancy = oneOf(account.vacancies)
  const search = (sort) => rpc('esmdd', 'search_job_vacancy_applications', { p_job_vacancy_id: vacancy, p_limit: 10, p_sort: sort })
  openPage('Applicants of a vacancy', account, [search('newest'), rpc('esmdd', 'job_vacancy_application_stage_counts', { p_job_vacancy_id: vacancy })])
  openPage('Applicants by fit', account, [search('fit')])
}

const JOURNEYS = { visitor, applicant, mpeso, ppeso, employer }

export default function () {
  // Each pretend user keeps one role. Multiplying by 37 spreads the roles evenly, also with few users.
  let place = (exec.vu.idInTest * 37) % 100
  const isTry = STEPS.length === 1
  // The short try has one user of each role, so every page is opened
  const [kind] = isTry ? MIX[exec.vu.idInTest % MIX.length] : MIX.find(([, share]) => (place -= share) < 0)
  const accounts = session.accounts.filter((account) => account.kind === kind)
  JOURNEYS[kind](accounts.length ? accounts[exec.vu.idInTest % accounts.length] : null)
}

export function handleSummary(data) {
  const number = (metric, stat) => data.metrics[metric]?.values[stat]
  const seconds = (value) => (value === undefined ? '-' : `${(value / 1000).toFixed(2)} s`)
  const row = (name, tag) => {
    const count = number(`page_time{${tag}}`, 'count')
    if (!count) return null
    return {
      name,
      count,
      middle: number(`page_time{${tag}}`, 'med'),
      slow: number(`page_time{${tag}}`, 'p(95)'),
      failed: number(`page_failed{${tag}}`, 'rate') ?? 0,
    }
  }
  const line = (item, first) =>
    [item.name.padEnd(first), String(item.count).padStart(8), seconds(item.middle).padStart(10), seconds(item.slow).padStart(12), `${(item.failed * 100).toFixed(1)}%`.padStart(9)].join('')
  const head = (title, first) => [title.padEnd(first), 'pages'.padStart(8), 'usual'.padStart(10), 'slowest 5%'.padStart(12), 'failed'.padStart(9)].join('')

  const steps = STEPS.map(({ users }) => row(`${users} users`, `users:${users}`)).filter(Boolean)
  const changing = row('While users are added', 'users:changing')
  const pages = PAGES.map((page) => row(page, `page:${page}`)).filter(Boolean).sort((a, b) => b.slow - a.slow)
  // Good: 95 of 100 pages within 2 seconds and under 1% failing
  const good = steps.filter((step, i) => steps.slice(0, i + 1).every((item) => item.slow <= 2000 && item.failed < 0.01))
  const verdict = good.length
    ? `Comfortable up to ${good.at(-1).name} at the same time${good.length === STEPS.length ? ' (the most this test tried)' : ''}.`
    : 'Not comfortable even at the first step.'

  const report = [
    '', `LOAD TEST  ${session.url}`, '', verdict, '',
    head('Users at the same time', 30), ...steps.map((item) => line(item, 30)), ...(changing ? [line(changing, 30)] : []), '',
    head('Page (slowest first)', 30), ...pages.map((item) => line(item, 30)), '',
  ].join('\n')
  return { stdout: report, './.data/last-result.txt': report }
}
