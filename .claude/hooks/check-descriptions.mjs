// Enforces "No redundant descriptions" (CLAUDE.md, .agents/DESIGN.md 16.6). Runs when Claude is about to finish
// (Stop hook in .claude/settings.json): every description in src/ that is not in approved-descriptions.json is
// sent back to be removed, or kept on purpose.
//
//   node .claude/hooks/check-descriptions.mjs --list                       new descriptions, for a manual check
//   node .claude/hooks/check-descriptions.mjs --keep "<text>" "<reason>"   approve one that tells something new
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const APPROVED = path.join(HERE, 'approved-descriptions.json')

const COMPONENTS = 'CardDescription|EmptyDescription|FormDescription|DialogDescription|SheetDescription|AlertDialogDescription'
const clean = (text) => text.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
/** Words written by hand: all of the text outside {{ }}, and the quoted strings inside it */
const words = (text) => {
  const quoted = [...text.matchAll(/\{\{([\s\S]*?)\}\}/g)].flatMap((m) => m[1].match(/'[^']*'|"[^"]*"|`[^`]*`/g) ?? [])
  return `${text.replace(/\{\{[\s\S]*?\}\}/g, ' ')} ${quoted.join(' ')}`.match(/[A-Za-z’']{2,}/g) ?? []
}

function describe(source, isVue) {
  const found = []
  // Not descriptions: short labels, and plain states ("No posts match the search.", "Loading applicants...")
  const isState = (text) => /^(No|Loading)\b/.test(text) && words(text).length <= 6
  const add = (text, minWords) => words(text).length >= minWords && !isState(text) && found.push(text)
  if (isVue) {
    const template = source.replace(/<script[\s\S]*?<\/script>/g, '')
    for (const m of template.matchAll(new RegExp(`<(${COMPONENTS})\\b([^>]*)>([\\s\\S]*?)</\\1>`, 'g'))) {
      if (!m[2].includes('sr-only')) add(clean(m[3]), 3)
    }
    // Grey helper text: subtitles, hints, notes
    for (const m of template.matchAll(/<(p|span)\b((?:"[^"]*"|[^>"])*)>([\s\S]*?)<\/\1>/g)) {
      if (m[2].includes('text-muted-foreground') && !m[2].includes('sr-only')) add(clean(m[3]), 4)
    }
    for (const m of template.matchAll(/\s(?:description|subtitle)="([^"]+)"/g)) add(clean(m[1]), 3)
  }
  for (const m of source.matchAll(/\b(?:description|subtitle|hint)\s*:\s*(?:'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`([^`]*)`)/g)) {
    add(clean(m[1] ?? m[2] ?? m[3]), 3)
  }
  return found
}

/** text → the files it is in, once per use */
function scan() {
  const uses = new Map()
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(file)
      else if (/\.(vue|ts)$/.test(entry.name) && entry.name !== 'database.types.ts') {
        for (const text of describe(fs.readFileSync(file, 'utf8'), entry.name.endsWith('.vue'))) {
          uses.set(text, [...(uses.get(text) ?? []), path.relative(ROOT, file).replace(/\\/g, '/')])
        }
      }
    }
  }
  walk(path.join(ROOT, 'src'))
  return uses
}

const uses = scan()
const load = () => (fs.existsSync(APPROVED) ? JSON.parse(fs.readFileSync(APPROVED, 'utf8')) : { kept: {}, existing: {} })
const save = (data) => {
  const sort = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))
  fs.writeFileSync(APPROVED, JSON.stringify({ kept: sort(data.kept), existing: sort(data.existing) }, null, 2) + '\n')
}
const approved = load()
// Counted, so moving a text to another file is fine but repeating it on one more page is not
const added = [...uses].filter(([text, files]) => !approved.kept[text] && files.length > (approved.existing[text] ?? 0))
const lines = added.map(([text, files]) => `- "${text}" (${[...new Set(files)].slice(0, 3).join(', ')})`)

const [mode, text, reason] = process.argv.slice(2)
if (mode === '--init') {
  if (fs.existsSync(APPROVED)) throw new Error('approved-descriptions.json already exists')
  save({ kept: {}, existing: Object.fromEntries([...uses].map(([t, files]) => [t, files.length])) })
} else if (mode === '--keep') {
  if (!uses.has(text)) throw new Error('No such description in src/. Copy its text exactly from --list.')
  if (!reason?.trim()) throw new Error('Say what it tells the user that the screen does not already show.')
  approved.kept[text] = reason.trim()
  // Texts since removed must be approved again if they come back
  for (const key of Object.keys(approved.existing)) {
    const count = Math.min(approved.existing[key], uses.get(key)?.length ?? 0)
    if (count) approved.existing[key] = count
    else delete approved.existing[key]
  }
  for (const key of Object.keys(approved.kept)) if (!uses.has(key)) delete approved.kept[key]
  save(approved)
} else if (mode === '--list') {
  console.log(lines.join('\n') || 'No new descriptions.')
} else if (added.length) {
  let input = {}
  try {
    input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}')
  } catch {
    // Run without hook input
  }
  // Already sent back once this turn: let Claude finish, and tell the user instead of looping
  if (input.stop_hook_active) {
    console.log(JSON.stringify({ systemMessage: `New descriptions left unreviewed:\n${lines.join('\n')}` }))
  } else {
    console.log(JSON.stringify({
      decision: 'block',
      reason: `New description text in the UI. The user does not want descriptions that are obvious or repeat the screen, and has had to say so many times (CLAUDE.md "No redundant descriptions").

${lines.join('\n')}

For each one: remove it. Only if it tells the user something the title, labels, columns and buttons don't (a limit, a rule, a consequence), cut it to a few plain words and approve it:
node .claude/hooks/check-descriptions.mjs --keep "<exact text>" "<what it tells that the screen doesn't>"
If unsure, remove it. Texts the user wrote or asked for may be kept.`,
    }))
  }
}
