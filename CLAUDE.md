## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## Province-wide scale and fast runtime

The system serves all of Agusan del Sur (thousands of users). Every new function, page or feature must stay fast at that scale; never a design that only works while tables are small.

Rules:
- Lists come from the database a page at a time: search, filter, sort, count and paginate in SQL (an RPC returning rows plus `count(*) over()` as the total, or PostgREST `.range()` with `count: 'exact'`). Never `fetchAllPages` / `fetchAllInChunks` a table that grows with users or applicants. Follow `search_applicant_registry`, `esmdd.tupad_applicants_page`, `esmdd.gip_applicants_page`, `applicants.spes_forms_page` and `core.admin_directory_page`.
- Stats, charts, counts and filter options are computed in SQL (summary RPCs, `head: true` counts, `DISTINCT` option lists), not by loading rows into the browser.
- Pickers and comboboxes search the server (debounced ~300 ms, limit 50–200). A record not on the current page (details opened by URL, a selection from another page) is loaded by id.
- Load a whole table only when it is inherently bounded or must be complete (the barangays reference list, a random draw's pool, slot-capped beneficiaries), and say why in a comment.
- Index every foreign key and every filtered or sorted column. Use a pg_trgm GIN index for `ILIKE '%…%'` search, and keep derived search/filter columns up to date with triggers instead of computing them per row at query time.
- RLS: call auth and helper functions as `( SELECT fn() )` so they run once per query, and avoid per-row joins in policies. Page RPCs are SECURITY INVOKER so RLS still applies.
- Frontend: lazy-load route components, `import()` heavy libraries (xlsx, jsPDF, html2canvas, pdf.js) where they are used, and keep heavy WebGL off public pages.
- Realtime uses private Broadcast channels (`realtime.send` plus a `realtime.messages` policy), not Postgres Changes.
- Paged fetches use a sequence counter so an older response can't overwrite a newer one.
- When moving a client-side calculation into SQL, check its results field by field against the existing JS on live data (read-only) before shipping.
- Logic stays in composables, stores and services (`.vue` files render only), and performance work never changes how anything looks.

## No redundant descriptions

**Default: write none.** The user has had to repeat this many times. A description (page subtitle, CardDescription, field hint, text on a card, dialog, choice or empty state) is added only when it tells the user something the screen doesn't already show, in a few plain words.

Rules:
- Ask before writing one: would the user do something wrong without it? If not, leave it out. A new page gets a title and no subtitle.
- Never explain how a feature works on the page itself; explain it to the user in the reply.
- A Stop hook (`.claude/hooks/check-descriptions.mjs`) sends every new description back for review. Remove it; approve one with `--keep "<text>" "<reason>"` only when it states a limit, rule or consequence. Never approve in bulk, edit `approved-descriptions.json` by hand, or bypass the hook.
- Being in `approved-descriptions.json` under `existing` only means the text was there before the check. Remove redundant ones when working on that page.
- Leave it out when it repeats the title, a label, a legend, a column header, or what the controls already make obvious. "Applicants by Sex" needs no "Male and female applicants registered in the period."; a list titled "Reports" needs no "Pick a report to generate."
- When one is needed, keep it to a few plain words, and don't restate the town or office the page already names.
- Keep what is new information: what a confirm dialog deletes or skips and that it can't be undone, what to do on an empty state, and definitions or notes under a report (how something is counted).
- Don't add a `description` field to a data type (a report, a catalog entry, a card) just to fill a slot in the layout.

## Table columns centered, name column left

Every data table centers each column's header and its content together, so they line up; only the name column is left-aligned, header and content.

Rules:
- Center the header and every cell of a column (text, numbers, dates, badges, scores, checkboxes, Actions). Never a centered header over left content or the reverse.
- `TableHead` / `TableCell` in `src/components/ui/table` center by default and `renderRowActions` centers its buttons. Flex content in a cell needs `justify-center` (a row) or `items-center` (a column), and a box with a max width needs `mx-auto`.
- The main name column (the person, company or title that identifies the row, often with a second line under it) is left-aligned: `text-left` on its header and its cells; in TanStack column defs wrap the header in `leftAligned()` from `src/helpers/common/tableAlignHelper.ts`. Long free text (descriptions, notes, addresses) is left-aligned the same way.

## Responsive on every screen

Every page works on a phone, a tablet and a desktop. Many applicants only have a phone. The full rules are in `.agents/DESIGN.md` section 11 (tables on phones: section 13.2); read them before building or changing a screen.

Rules:
- Mobile-first: default classes are for phones, then `sm:`, `md:`, `lg:`.
- Check every new or changed screen at 360px wide, and on desktop, before calling it done: no sideways scrolling (the page or a table inside it), nothing cut off or overlapping.
- Data tables become swipeable cards below `xl`; a small table without a card list uses `class="table-stack"` with a `data-label` on each cell.
- Buttons, checkbox rows and other touch targets are at least 40px tall on phones, and input text is 16px so iOS doesn't zoom in.
- Toolbars stack, form grids collapse to one column, dialogs fit the screen, and sheets are full width on phones.

## One layout for every form page

Every fillable form with its own page (sign-up, profile, application, survey, registration, staff add / edit pages) looks like the sign-up page and Complete NSRP Profile. The user chose it as the standard. The full spec is `.agents/DESIGN.md` section 12.1; read it before building or changing a form.

Rules:
- Copy from `SignupForm.vue` (step bars), `ApplicantCompleteProfile.vue` (numbered stepper) and `NsrpFieldGroup.vue` (one section).
- No card around the form or its sections: sections are split by a thin line, with the heading on the left and the fields on the right (stacked on phones).
- The step's name is the big title. Several steps get the numbered stepper from `sm` up and one bar per step on phones.
- Back on the left and the main button on the right, under a line; on phones they stick to the bottom of the screen.
- Dialogs and side sheets keep their own rules (section 5.1). Older form pages move to this layout when they are reworked or when the user asks, without changing their fields or validation.

## Redeploy Edge Functions after changing them

A change to an Edge Function is not done until it is deployed: the user doesn't want to redeploy by hand.

Rules:
- After changing anything under `supabase/functions/<name>/` (the API in `public-api` included), deploy that function once the change is finished and checked, without asking: `npx supabase functions deploy <name>`, adding `--no-verify-jwt` for the functions called without a Supabase session: `public-api` and `registration-link`. `process-ocr` and `invite-company-member` keep JWT checks (no flag).
- Deploy once at the end of the change, not after every edit, so a half-done function never goes live.
- Report the deploy result. If it fails, say so with the error; don't claim the change is live.
- A function change that needs a new migration: say which migration must be run first, since deploying doesn't apply it.
