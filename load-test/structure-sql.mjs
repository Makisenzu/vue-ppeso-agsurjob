/** SQL statements that rebuild the copied structure in an empty Supabase project, in the order they must run */

const ident = (value) => `"${value.replace(/"/g, '""')}"`
const text = (value) => `'${value.replace(/'/g, "''")}'`
const ROLES = 'public, anon, authenticated, service_role'
/** A new project gives its own default access: replace it with the copied one */
const access = (target, grants) => [
  `revoke all on ${target} from ${ROLES}`,
  ...Object.entries(Object.groupBy(grants ?? [], (grant) => grant.r)).map(
    ([role, items]) => `grant ${[...new Set(items.map((item) => item.p))].join(', ')} on ${target} to ${role}`,
  ),
]

const COMMANDS = { r: 'select', a: 'insert', w: 'update', d: 'delete', '*': 'all' }
const NOT_NEEDED = ['plpgsql', 'pg_cron', 'supabase_vault', 'vector']

export function structureStatements(structure) {
  const columnSql = (column) =>
    [
      ident(column.name),
      column.type,
      column.identity ? `generated ${column.identity === 'a' ? 'always' : 'by default'} as identity` : '',
      column.generated ? `generated always as (${column.default}) stored` : '',
      column.notnull ? 'not null' : '',
    ].join(' ')
  const constraints = (...kinds) =>
    structure.constraints
      .filter((item) => kinds.includes(item.kind))
      .map((item) => `alter table ${item.table} add constraint ${ident(item.name)} ${item.def}`)

  return {
    base: [
      ...structure.extensions.filter((item) => !NOT_NEEDED.includes(item.name)).map((item) => `create extension if not exists ${ident(item.name)} with schema ${item.schema}`),
      ...structure.schemas.filter((item) => item.name !== 'public').map((item) => `create schema if not exists ${item.name}`),
      ...structure.enums.map((item) => `create type ${item.name} as enum (${item.labels.map(text)})`),
      ...structure.sequences.filter((item) => !item.identity).map((item) => `create sequence ${item.name} as ${item.type}`),
    ],
    // Tables, functions and views use one another: the runner repeats what isn't possible yet
    objects: [
      ...structure.tables.map((table) => `create table ${table.name} (${table.columns.map(columnSql).join(', ')})`),
      ...structure.functions.map((item) => item.def),
      ...structure.views.map(
        (view) => `create ${view.kind === 'm' ? 'materialized ' : ''}view ${view.name} ${view.options ? `with (${view.options.join(', ')})` : ''} as ${view.def}`,
      ),
    ],
    details: [
      ...structure.tables.flatMap((table) =>
        table.columns
          .filter((column) => column.default && !column.generated)
          .map((column) => `alter table ${table.name} alter column ${ident(column.name)} set default ${column.default}`),
      ),
      ...constraints('p', 'u', 'x'),
      ...constraints('c'),
      ...structure.indexes.map((item) => item.def),
    ],
    // After the reference lists, which point to one another
    links: constraints('f'),
    security: [
      ...structure.schemas.flatMap((item) => access(`schema ${item.name}`, item.grants)),
      ...structure.tables.flatMap((item) => access(`table ${item.name}`, item.grants)),
      ...structure.tables.flatMap((table) =>
        table.columns.flatMap((column) => (column.grants ?? []).map((grant) => `grant ${grant.p} (${ident(column.name)}) on ${table.name} to ${grant.r}`)),
      ),
      ...structure.views.flatMap((item) => access(`table ${item.name}`, item.grants)),
      ...structure.sequences.flatMap((item) => access(`sequence ${item.name}`, item.grants)),
      ...structure.functions.flatMap((item) => access(`${item.kind === 'p' ? 'procedure' : 'function'} ${item.name}`, item.grants)),
      ...structure.tables.filter((table) => table.rls).map((table) => `alter table ${table.name} enable row level security`),
      ...structure.policies.map((policy) =>
        [
          `create policy ${ident(policy.name)} on ${policy.table} as ${policy.permissive ? 'permissive' : 'restrictive'}`,
          `for ${COMMANDS[policy.command]} to ${policy.roles.join(', ')}`,
          policy.using ? `using (${policy.using})` : '',
          policy.check ? `with check (${policy.check})` : '',
        ].join(' '),
      ),
    ],
    triggers: structure.triggers.flatMap((item) => (item.enabled === 'D' ? [] : [item.def])),
  }
}
