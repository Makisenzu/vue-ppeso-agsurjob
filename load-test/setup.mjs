/** Builds the test project: the copied structure, made-up data and the test accounts. Needs an EMPTY project. */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'
import { accountPassword } from './accounts.mjs'
import { DATA_DIR, SCHEMAS, loadTestProject, stop } from './config.mjs'
import { seed } from './seed.mjs'
import { structureStatements } from './structure-sql.mjs'

const project = loadTestProject({ database: true })
const structureFile = join(DATA_DIR, 'structure.json')
if (!existsSync(structureFile)) stop('run "npm run copy-structure" first.')
const structure = JSON.parse(readFileSync(structureFile, 'utf8'))

const isLocal = project.ref === '127.0.0.1'
const client = new pg.Client({ connectionString: project.databaseUrl, ssl: isLocal ? false : { rejectUnauthorized: false } })
await client.connect().catch((error) => stop(`can't connect to the test database: ${error.message}`))

/** Runs statements 100 at a time. A refused group is split until only the refused statements are left. */
async function runAll(statements) {
  const refused = []
  const run = async (group) => {
    try {
      await client.query(group.join(';\n'))
    } catch (error) {
      if (group.length === 1) return void refused.push({ sql: group[0], message: error.message })
      const half = Math.ceil(group.length / 2)
      await run(group.slice(0, half))
      await run(group.slice(half))
    }
  }
  for (let i = 0; i < statements.length; i += 100) await run(statements.slice(i, i + 100))
  return refused
}

try {
  const { rows } = await client.query(`select to_regclass('applicants.applicants') is not null as built`)
  if (rows[0].built) stop('this project already has the AGSURJOBS tables. Use a new, empty project (or reset this one in Supabase).')

  await client.query(`set check_function_bodies = off; set statement_timeout = 0; set client_min_messages = warning; set search_path = public, extensions`)
  console.log('Building the tables, functions and access rules…')
  const parts = structureStatements(structure)
  const problems = await runAll(parts.base)
  let waiting = parts.objects
  for (let round = 1; waiting.length && round <= 6; round++) {
    const refused = await runAll(waiting)
    if (refused.length === waiting.length || round === 6) problems.push(...refused)
    waiting = refused.length === waiting.length ? [] : refused.map((item) => item.sql)
  }
  problems.push(...(await runAll(parts.details)))

  console.log('Adding the reference lists…')
  for (const [table, rows] of Object.entries(structure.reference)) {
    const columns = structure.tables.find((item) => item.name === table).columns.filter((column) => !column.generated && rows.length && column.name in rows[0])
    if (!columns.length) continue
    const names = columns.map((column) => `"${column.name}"`).join(', ')
    await client.query(`insert into ${table} (${names}) overriding system value select ${names} from jsonb_populate_recordset(null::${table}, $1::jsonb)`, [JSON.stringify(rows)])
    for (const column of columns.filter((item) => item.identity || /nextval/.test(item.default ?? ''))) {
      await client.query(`select setval(pg_get_serial_sequence('${table}', '${column.name}'), (select max("${column.name}") from ${table}))`)
    }
  }

  problems.push(...(await runAll([...parts.links, ...parts.triggers, ...parts.security])))
  if (problems.length) {
    console.error(`\n${problems.length} statement(s) could not be copied:`)
    for (const problem of problems.slice(0, 20)) console.error(` - ${problem.message}  <<  ${problem.sql.replace(/\s+/g, ' ').slice(0, 110)}`)
    stop('the copy is not complete, so the results would be wrong. Send the lines above to Claude.')
  }

  console.log('Adding made-up people and records…')
  await seed(client, accountPassword())

  // The API only serves the schemas it is told to
  await client.query(`alter role authenticator set pgrst.db_schemas = '${SCHEMAS.join(', ')}'; notify pgrst, 'reload config'; notify pgrst, 'reload schema'`)
  const { rows: size } = await client.query(`select pg_size_pretty(pg_database_size(current_database())) as size`)
  console.log(`\nDone. The test database is ${size[0].size}. Next: npm run try`)
} catch (error) {
  console.error(error.where ?? '')
  stop(error.message)
} finally {
  await client.end()
}
