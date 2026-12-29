/**
 * Fills the test project with made-up people and records, about the size of the whole province.
 * Every name, address and email is invented ("Maria 17 M3 Santos 17", load123@example.com).
 */
import { ACCOUNTS } from './accounts.mjs'

/** SEED_SCALE=0.1 makes a tenth of the records, for a quick check on a slow computer */
const SCALE = Number(process.env.SEED_SCALE ?? 1)
const APPLICANTS = 10_000 * SCALE
const ONLINE = 4_000 * SCALE
const VACANCIES = 600
const COMPANIES = 200

/** San Francisco and Bayugan twice: bigger towns have more jobseekers */
const TOWNS = [
  'San Francisco', 'San Francisco', 'Bayugan', 'Bayugan', 'Prosperidad', 'Trento', 'Bunawan', 'Esperanza', 'Loreto',
  'La Paz', 'Rosario', 'Santa Josefa', 'Sibagat', 'Talacogon', 'Veruela', 'San Luis',
]

/** While filling, only the triggers that work out a stored value run; the ones that notify or check a reviewer don't */
const KEEP_TRIGGERS = [
  'sync_applicant_skill_index', 'sr_on_applicant_change', 'set_highest_education', 'set_municipality_key', 'set_search_text',
  'sync_applicant_skill_index_from_profile_skill', 'sr_on_skill_change', 'job_vacancies_default_stages', 'link_job_vacancy_skill',
]

const text = (value) => (value === null ? 'null' : `'${String(value).replace(/'/g, "''")}'`)
const list = (values) => `(array[${values.map(text)}])`
/** A repeatable id, so filling can be checked and linked without asking the database */
const id = (kind, number) => `md5('${kind}' || (${number})::int)::uuid`
const pick = (values, number) => `${list(values)}[1 + (${number}) % ${values.length}]`
const town = (number) => `${list(TOWNS)}[1 + abs(hashint4((${number})::int)) % ${TOWNS.length}]`
const word = (table, number) => `(select name from seed_${table} where n = (${number}) % (select count(*) from seed_${table}))`

export async function seed(client, password) {
  const { rows: columnRows } = await client.query(
    `select a.attrelid::regclass::text as t, a.attname as c, format_type(a.atttypid, a.atttypmod) as type from pg_attribute a join pg_class k on k.oid = a.attrelid
     where a.attnum > 0 and k.relkind = 'r' and k.relnamespace::regnamespace::text in ('core', 'applicants', 'employers', 'esmdd', 'auth')`,
  )
  const types = new Map(columnRows.map((row) => [`${row.t}.${row.c}`, row.type]))

  /** Inserts `count` rows; `i` is the row number inside each expression */
  async function fill(table, columns, count) {
    const names = Object.keys(columns)
    const values = names.map((column) => {
      const type = types.get(`${table}.${column}`)
      if (!type) throw new Error(`${table}.${column} doesn't exist`)
      return `(${columns[column]})::${type}`
    })
    const started = Date.now()
    const { rowCount } = await client.query(
      `insert into ${table} (${names.map((column) => `"${column}"`)}) select ${values} from generate_series(1, ${count}) i on conflict do nothing`,
    )
    console.log(' ', table.padEnd(34), String(rowCount).padStart(6), `${((Date.now() - started) / 1000).toFixed(1)} s`)
  }

  const { rows: triggers } = await client.query(
    `select t.tgrelid::regclass::text as table, t.tgname as name, p.proname as fn from pg_trigger t join pg_proc p on p.oid = t.tgfoid join pg_class c on c.oid = t.tgrelid
     where not t.tgisinternal and c.relnamespace::regnamespace::text in ('core', 'applicants', 'employers', 'esmdd')`,
  )
  const paused = triggers.filter((trigger) => !KEEP_TRIGGERS.includes(trigger.fn))
  const toggle = (action) => client.query(paused.map((item) => `alter table ${item.table} ${action} trigger "${item.name}"`).join(';'))

  await client.query(`set timezone = 'Asia/Manila'; set statement_timeout = 0;
    create temp table seed_skill as select row_number() over (order by id) - 1 as n, name from core.skills where is_active;
    create temp table seed_barangay as select row_number() over (order by id) - 1 as n, name from public.barangays;
    create temp table seed_course as select row_number() over (order by id) - 1 as n, name from core.courses;
    create temp table seed_eligibility as select row_number() over (order by id) - 1 as n, name from core.eligibilities;
    create temp table seed_language as select row_number() over (order by id) - 1 as n, name from core.languages`)
  await toggle('disable')

  try {
    // ── The accounts the pretend users sign in with
    for (const account of ACCOUNTS) {
      const key = `(select md5('login' || ${text(account.key)})::uuid)`
      await client.query(`
        insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
          confirmation_token, recovery_token, email_change_token_new, email_change)
        values ('00000000-0000-0000-0000-000000000000', ${key}, 'authenticated', 'authenticated', ${text(account.email)}, extensions.crypt(${text(password)}, extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
        insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
        select gen_random_uuid(), ${key}::text, ${key}, jsonb_build_object('sub', ${key}::text, 'email', ${text(account.email)}, 'email_verified', true), 'email', now(), now(), now();
        insert into core.profiles (id, role, status, geographic, firstname, lastname)
        values (${key}, ${text(account.role)}, 'approved', ${text(account.town)}, 'Load test', ${text(account.key)})
        on conflict (id) do update set role = excluded.role, status = excluded.status, geographic = excluded.geographic`)
    }

    // ── Jobseekers
    const applicantLogins = ACCOUNTS.filter((account) => account.kind === 'applicant').length
    await fill('auth.users', { id: id('person', 'i'), email: `'load' || i || '@example.com'`, aud: `'authenticated'`, role: `'authenticated'` }, ONLINE)
    await fill('core.profiles', { id: id('person', 'i'), role: `'applicant'`, status: `'approved'`, firstname: `'F' || i`, lastname: `'L' || i` }, ONLINE)
    await fill('applicants.applicants', {
      id: id('applicant', 'i'),
      profile_id: `case when i <= ${applicantLogins} then md5('login' || 'applicant' || i)::uuid when i <= ${ONLINE} then ${id('person', 'i')} end`,
      surname: `${pick(['Dela Cruz', 'Santos', 'Reyes', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Ramos'], 'i')} || ' ' || i % 997`,
      first_name: `${pick(['Maria', 'Jose', 'Juan', 'Ana', 'Mark', 'Rose', 'Paul', 'Grace'], 'i / 8')} || ' ' || i % 313`,
      middle_name: `'M' || i % 26`,
      date_of_birth: `date '1970-01-01' + (i * 37) % 13000`,
      age: '20 + i % 40',
      sex: pick(['Male', 'Female'], 'i'),
      civil_status: `'Single'`,
      email: `'load' || i || '@example.com'`,
      address: `jsonb_build_object('province', 'Agusan del Sur', 'municipality', ${town('i')}, 'barangay', ${word('barangay', 'i')})`,
      employment_status: pick(['Unemployed', 'Unemployed', 'Unemployed', 'Employed'], 'i'),
      other_skills: `array[${word('skill', 'i')}, ${word('skill', 'i * 3 + 1')}]`,
      educational_background: `jsonb_build_array(jsonb_build_object('level', ${pick(['College', 'Senior High School', 'Vocational', 'College Graduate'], 'i')}, 'course', ${word('course', 'i')}, 'year_graduated', '2018'))`,
      work_experiences: `case when i % 2 = 0 then jsonb_build_array(jsonb_build_object('position', 'Clerk', 'number_of_months', (i % 60)::text)) else '[]' end`,
      eligibilities: `case when i % 4 = 0 then jsonb_build_array(jsonb_build_object('eligibility_title', ${word('eligibility', 'i')})) else '[]' end`,
      language_proficiencies: `jsonb_build_array(jsonb_build_object('language', 'English', 'speak', true), jsonb_build_object('language', ${word('language', 'i')}, 'understand', true))`,
      referred_programs: `case i % 5 when 0 then array['GIP'] when 1 then array['TUPAD'] when 2 then array['SPES'] end`,
      is_4ps_beneficiary: 'i % 6 = 0',
      has_disability: 'i % 50 = 0',
      entered_by: `case when i <= ${ONLINE} then 'applicant' when i % 9 = 0 then 'provincial_peso' else 'municipal_peso' end`,
      entered_by_office: `case when i > ${ONLINE} and i % 9 > 0 then core.normalize_place(${town('i')}) end`,
      created_at: `now() - (i % 1500) * interval '1 day'`,
    }, APPLICANTS)
    await client.query(`insert into applicants.applicant_offices (office_key, applicant_id) select municipality_key, id from applicants.applicants
      where municipality_key is not null and entered_by = 'municipal_peso' on conflict do nothing`)

    // ── Companies and vacancies
    const employers = ACCOUNTS.filter((account) => account.kind === 'employer').length
    await fill('employers.companies', {
      id: id('company', 'i'), profile_id: `case when i <= ${employers} then md5('login' || 'employer' || i)::uuid end`,
      company_name: `'Company ' || i`, verification_status: `'approved'`,
    }, COMPANIES)
    await fill('employers.establishments', {
      id: id('establishment', 'i'), company_id: id('company', 'i'), business_name: `'Business ' || i`, employer_category: `'Private'`, private_employer_type: `'Direct Hire'`,
      city_municipality: town('i'), province: `'Agusan del Sur'`, status: `'Verified'`,
    }, COMPANIES)
    // A municipal office sees only the companies it registered: half of them
    await client.query(`insert into employers.establishment_offices (office_key, establishment_id, added_via)
      select town_key, id, 'encoded' from employers.establishments where get_byte(uuid_send(id), 0) % 2 = 0 on conflict do nothing`)
    await fill('esmdd.job_fairs', {
      id: id('fair', 'i'), title: `'Job Fair ' || i`, location: `${town('i')} || ' Gymnasium'`, municipality: town('i'),
      start_date: `now() + (i - 10) * interval '3 days'`, end_date: `now() + (i - 10) * interval '3 days' + interval '8 hours'`,
    }, 30)
    await fill('esmdd.job_fair_participants', { id: id('fairco', 'i'), job_fair_id: id('fair', '1 + i % 30'), establishment_id: id('establishment', 'i'), status: `'Confirmed'` }, COMPANIES)
    await fill('esmdd.job_vacancies', {
      id: id('vacancy', 'i'), establishment_id: id('establishment', `1 + i % ${COMPANIES}`),
      position_title: `${pick(['Cashier', 'Driver', 'Office Clerk', 'Teacher', 'Nurse', 'Welder', 'Cook', 'Sales Staff'], 'i')} || ' ' || i % 50`,
      job_description: `repeat('Serves customers and keeps records. ', 8)`, place_of_work: `${town('i')} || ', Agusan del Sur'`, vacancy_count: '1 + i % 9', status: `'open'`,
      educational_level: pick(['College Graduate', 'Senior High School Graduate', 'High School Graduate'], 'i'), work_experience_months: '(i % 4) * 6',
      eligibility: `case when i % 5 = 0 then ${word('eligibility', 'i')} end`, language_dialect_spoken: `array['English']`,
      posting_date: 'current_date - i % 60', valid_until: 'current_date + 60', created_at: `now() - i * interval '1 hour'`,
    }, VACANCIES)
    await client.query(`insert into esmdd.job_vacancy_skills (job_vacancy_id, skill_name, is_required)
      select v.id, s.name, k <= 3 from (select id, row_number() over (order by id) r from esmdd.job_vacancies) v cross join generate_series(1, 4) k
      join seed_skill s on s.n = (v.r * 7 + k * 13) % (select count(*) from seed_skill) on conflict do nothing`)
    // One vacancy gets many applicants, as a popular one does
    await fill('esmdd.job_vacancy_applications', {
      id: id('jobapp', 'i'), job_vacancy_id: id('vacancy', `case when i <= ${1000 * SCALE} then 200 else 1 + i % ${VACANCIES} end`), applicant_id: id('applicant', `17 + (i * 13) % ${APPLICANTS - 17}`),
      stage: pick(['applied', 'applied', 'rejected'], 'i'), status_remarks: `case when i % 3 = 2 then 'Position filled' end`, created_at: `now() - i * interval '1 minute'`,
    }, 8_000 * SCALE)

    // ── GIP, SPES and TUPAD
    const created = `now() - (i % 1200) * interval '1 day'`
    await fill('esmdd.gip_applicants', {
      id: id('gipapp', 'i'), applicant_id: id('applicant', 'i * 3'), status: pick(['Pending', 'Approved', 'Approved', 'Rejected'], 'i'),
      office_municipality: `case when i % 2 > 0 then ${town('i')} end`, created_at: created,
    }, 1_200 * SCALE)
    await fill('esmdd.gips', {
      id: id('gip', 'i'), application_id: id('gipapp', 'i'), status: pick(['Active', 'Completed', 'Active', 'Resigned'], 'i'),
      remarks: `${pick(['[PGAS] Provincial Office', '[DOLE] Field Office'], 'i')} || ' | Supervisor: Ms. X'`, created_at: created,
    }, 700 * SCALE)
    await fill('esmdd.gip_appointments', {
      id: id('gipterm', 'i'), gip_id: id('gip', 'i'), term_number: '1', appointment_code: `'GIP-' || i`, program: pick(['PGAS', 'DOLE'], 'i'), assigned_office: `'Office ' || i % 20`,
      start_date: 'current_date - i % 400', end_date: 'current_date - i % 400 + 180', status: pick(['Active', 'Active', 'Completed'], 'i'),
    }, 700 * SCALE)
    await fill('applicants.spes_form', {
      id: id('spesform', 'i'), applicant_id: id('applicant', 'i * 5'), surname: `'Santos ' || i % 997`, first_name: `'Ana ' || i % 313`, middle_name: `'B'`, date_of_birth: `date '2006-01-01' + i % 900`,
      status: pick(['Approved', 'Approved', 'Pending', 'Rejected'], 'i'), municipality: town('i'), office_municipality: `case when i % 3 > 0 then ${town('i')} end`, created_at: created,
    }, 1_200 * SCALE)
    await fill('esmdd.spes', { id: id('spes', 'i'), application_id: id('spesform', 'i'), status: `'Active'`, created_at: created }, 800 * SCALE)
    await fill('esmdd.spes_appointments', {
      id: id('spesterm', 'i'), spes_id: id('spes', `1 + (i - 1) % ${800 * SCALE}`), spes_year: `extract(year from current_date)::int - (i - 1) / ${800 * SCALE}`, status: pick(['Active', 'Completed'], 'i'),
      appointment_code: `'SPES-' || i`, assigned_municipality: town('i'), days_duration: '20', start_date: 'current_date - i % 60', end_date: 'current_date - i % 60 + 30',
    }, 1_600 * SCALE)
    await fill('esmdd.tupad_applicants', {
      id: id('tupadapp', 'i'), applicant_id: id('applicant', 'i * 2'), status: pick(['Pending', 'Approved'], 'i'), office_municipality: `case when i % 3 > 0 then ${town('i')} end`,
      monthly_income: 'i % 9000', doc_submitted: `array['NSRP Form', 'Valid ID']`, created_at: created,
    }, 3_000 * SCALE)
    await fill('esmdd.tupad_batch', { id: id('batch', 'i'), edl_number: `'EDL-' || i`, status: pick(['Pending', 'Ongoing', 'Completed'], 'i'), municipality: `case when i % 2 > 0 then ${town('i')} end` }, 200 * SCALE)
    await fill('esmdd.tupad', { id: id('tupad', 'i'), batch_id: id('batch', `1 + i % ${200 * SCALE}`), tupad_applicant_id: id('tupadapp', 'i'), days_duration: '10', status: pick(['Active', 'Completed'], 'i') }, 2_400 * SCALE)
    await fill('esmdd.peso_endorsements', {
      id: id('referral', 'i'), kind: `'applicant'`, program: `'GIP'`, applicant_id: id('applicant', 'i'), municipality: `case when i % 4 > 0 then ${town('i + 1')} end`, to_municipality: `case when i % 3 > 0 then ${town('i')} end`, status: `'pending'`, created_at: `now() - i * interval '1 hour'`,
    }, 500 * SCALE)
  } finally {
    await toggle('enable')
  }
  await client.query('analyze')
}
