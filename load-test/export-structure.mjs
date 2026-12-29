/**
 * Copies the STRUCTURE of the linked (real) database into load-test/.data/structure.json, so the test project
 * can be built like it. Read-only. The only rows read are reference lists (skills, courses, barangays…):
 * never applicants, companies, accounts or any other record about a person.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DATA_DIR, HERE, SCHEMAS } from './config.mjs'

const REFERENCE_TABLES = [
  'public.regions', 'public.provinces', 'public.municipalities', 'public.barangays', 'core.skills', 'core.skill_aliases', 'core.eligibilities',
  'core.languages', 'core.courses', 'core.occupations', 'core.religions', 'core.countries',
]

const inSchemas = (column) => `${column} in (select oid from pg_namespace where nspname in (${SCHEMAS.map((s) => `'${s}'`)}))`
const notFromExtension = (oid) => `not exists (select 1 from pg_depend d where d.objid = ${oid} and d.deptype = 'e')`
const name = (alias, column) => `format('%I.%I', ${alias}.nspname, ${column})`
/** One GRANT target per role and privilege; a null ACL means the owner's defaults */
const grants = (acl, kind, owner) => `(select json_agg(json_build_object('p', g.privilege_type, 'r', case when g.grantee = 0 then 'public' else g.grantee::regrole::text end))
  from aclexplode(coalesce(${acl}, acldefault('${kind}', ${owner}))) g
  where g.grantee = 0 or g.grantee::regrole::text in ('anon', 'authenticated', 'service_role'))`

const QUERIES = {
  extensions: `select extname as name, n.nspname as schema from pg_extension e join pg_namespace n on n.oid = e.extnamespace`,
  schemas: `select nspname as name, ${grants('nspacl', 'n', 'nspowner')} as grants from pg_namespace where nspname in (${SCHEMAS.map((s) => `'${s}'`)})`,
  enums: `select ${name('n', 't.typname')} as name, (select json_agg(enumlabel order by enumsortorder) from pg_enum where enumtypid = t.oid) as labels
    from pg_type t join pg_namespace n on n.oid = t.typnamespace where t.typtype = 'e' and ${inSchemas('t.typnamespace')} and ${notFromExtension('t.oid')}`,
  otherTypes: `select ${name('n', 't.typname')} as name, t.typtype as kind from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where ${inSchemas('t.typnamespace')} and ${notFromExtension('t.oid')} and (t.typtype in ('d', 'r') or (t.typtype = 'c' and exists (select 1 from pg_class c where c.oid = t.typrelid and c.relkind = 'c')))`,
  sequences: `select ${name('n', 'c.relname')} as name, format_type(s.seqtypid, null) as type, ${grants('c.relacl', 's', 'c.relowner')} as grants,
    exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'i') as identity
    from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_sequence s on s.seqrelid = c.oid where ${inSchemas('c.relnamespace')}`,
  tables: `select ${name('n', 'c.relname')} as name, c.relkind as kind, c.relrowsecurity as rls, ${grants('c.relacl', 'r', 'c.relowner')} as grants,
    (select json_agg(json_build_object('name', a.attname, 'type', format_type(a.atttypid, a.atttypmod), 'notnull', a.attnotnull, 'identity', a.attidentity,
       'generated', a.attgenerated, 'default', pg_get_expr(ad.adbin, ad.adrelid),
       'grants', case when a.attacl is not null then ${grants('a.attacl', 'c', 'c.relowner')} end) order by a.attnum)
     from pg_attribute a left join pg_attrdef ad on ad.adrelid = a.attrelid and ad.adnum = a.attnum where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columns
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'p') and ${inSchemas('c.relnamespace')} and ${notFromExtension('c.oid')}`,
  constraints: `select ${name('n', 'c.relname')} as table, k.conname as name, k.contype as kind, pg_get_constraintdef(k.oid) as def
    from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace where ${inSchemas('c.relnamespace')} and k.contype in ('p', 'u', 'c', 'f', 'x')`,
  indexes: `select pg_get_indexdef(i.indexrelid) as def from pg_index i join pg_class c on c.oid = i.indrelid
    where ${inSchemas('c.relnamespace')} and c.relkind = 'r' and not exists (select 1 from pg_constraint k where k.conindid = i.indexrelid and k.contype in ('p', 'u', 'x'))`,
  views: `select ${name('n', 'c.relname')} as name, c.relkind as kind, c.reloptions as options, pg_get_viewdef(c.oid) as def, ${grants('c.relacl', 'r', 'c.relowner')} as grants
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('v', 'm') and ${inSchemas('c.relnamespace')} and ${notFromExtension('c.oid')}`,
  functions: `select p.oid::regprocedure::text as name, p.prokind as kind, pg_get_functiondef(p.oid) as def, ${grants('p.proacl', 'f', 'p.proowner')} as grants
    from pg_proc p where p.prokind in ('f', 'p') and ${inSchemas('p.pronamespace')} and ${notFromExtension('p.oid')}`,
  aggregates: `select p.oid::regprocedure::text as name from pg_proc p where p.prokind not in ('f', 'p') and ${inSchemas('p.pronamespace')} and ${notFromExtension('p.oid')}`,
  triggers: `select t.tgrelid::regclass::text as table, pg_get_triggerdef(t.oid) as def, t.tgenabled as enabled from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where not t.tgisinternal and (${inSchemas('c.relnamespace')} or t.tgrelid = 'auth.users'::regclass)`,
  policies: `select p.polrelid::regclass::text as table, p.polname as name, p.polcmd as command, p.polpermissive as permissive,
    (select json_agg(case when r = 0 then 'public' else r::regrole::text end) from unnest(p.polroles) r) as roles,
    pg_get_expr(p.polqual, p.polrelid) as using, pg_get_expr(p.polwithcheck, p.polrelid) as check
    from pg_policy p join pg_class c on c.oid = p.polrelid where ${inSchemas('c.relnamespace')}`,
}

/** Runs several SELECTs in one request; the connection sometimes drops, so a failed one is tried again */
function queryAll(queries) {
  const file = join(DATA_DIR, 'query.sql')
  const parts = Object.entries(queries).map(([key, sql]) => `'${key}', (select coalesce(json_agg(x), '[]') from (${sql}) x)`)
  writeFileSync(file, `select json_build_object(${parts.join(',\n')}) as result`)
  for (let attempt = 1; ; attempt++) {
    try {
      const text = execFileSync('npx', ['supabase', 'db', 'query', '--linked', '--output', 'json', '--file', `"${file}"`], {
        cwd: join(HERE, '..'), encoding: 'utf8', shell: true, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
      })
      const reply = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
      return reply.rows[0].result
    } catch (error) {
      if (attempt === 3) throw new Error(String(error.stderr || error.message).slice(0, 600))
      console.log('The connection failed, trying again…')
    }
  }
}

mkdirSync(DATA_DIR, { recursive: true })
console.log('Reading the structure…')
const structure = queryAll(QUERIES)
const tables = new Map(structure.tables.map((table) => [table.name, table]))

console.log('Reading the reference lists…')
// Who added a word to a list is an account of the real system: only the other columns are read
const referenceQueries = REFERENCE_TABLES.filter((table) => tables.has(table)).map((table) => {
  const columns = tables.get(table).columns.map((column) => column.name).filter((column) => !/_by$/.test(column))
  return [table, `select ${columns.map((column) => `"${column}"`)} from ${table}`]
})
structure.reference = queryAll(Object.fromEntries(referenceQueries))

for (const [key, rows] of [...Object.entries(structure), ...Object.entries(structure.reference)]) {
  if (Array.isArray(rows)) console.log(' ', key.padEnd(24), rows.length)
}
writeFileSync(join(DATA_DIR, 'structure.json'), JSON.stringify(structure))
rmSync(join(DATA_DIR, 'query.sql'))
console.log('Saved load-test/.data/structure.json')
