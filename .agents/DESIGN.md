# AGSURJOBS — Design System Agent

> **Purpose**: This document is the authoritative reference for the AGSURJOBS visual design system.
> Any AI agent creating or modifying UI must follow these rules to maintain visual consistency.

---

## 1. Design Philosophy & UI/UX Core Principles

AGSURJOBS is a **government job portal** for the Province of Agusan del Sur, Philippines.
The design must be:

- **Professional & trustworthy** — befitting a government LGU platform
- **Accessible** — usable by applicants across varying digital literacy levels
- **Role-aware** — 5 roles share a design system but have distinct navigation and layout contexts
- **Dark-mode native** — every component must work seamlessly in both light and dark themes

### 1.1 UI/UX Guiding Principles

Every component, page, and interaction must follow these principles. They are **non-negotiable**.

| Principle                   | Meaning                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Visual hierarchy**        | The most important element on screen should be the most visually prominent. Use size, weight, and contrast — not icons or color quantity — to establish hierarchy. |
| **Whitespace is structure**  | Generous spacing between groups creates scannable sections. Cramming elements together harms readability.  |
| **Reduce cognitive load**    | Show only what the user needs at each step. Hide complexity behind progressive disclosure (`Accordion`, `Collapsible`, `Sheet`). |
| **Consistency over creativity** | Every similar action should look and behave the same way across all roles and pages.                    |
| **Text communicates, decoration does not** | Labels, headings, and descriptions carry meaning. Decorative icons, colored badges for non-status info, and ornamental borders add noise. |
| **Feedback is immediate**    | Every user action (click, submit, delete) must produce visible feedback within 100ms — use loading states, disabled buttons, or `Skeleton` placeholders. |
| **Content density must be intentional** | Dense UIs (data tables, dashboards) are acceptable. Dense forms and dialogs are not — space out form fields and use clear section breaks. |

> [!CAUTION]
> **Before adding ANY visual element** (icon, badge, border, color, shadow, animation), ask:
> 1. Does this help the user **complete their task faster**?
> 2. Does this **communicate information** that isn't already conveyed by text or layout?
> 3. If I removed this, would the user **lose any understanding**?
>
> If the answer to all three is "no", **do not add it**.

> [!NOTE]
> Design **taste skills** are installed for public-facing and marketing work. See **Section 17** for when to use them and how they yield to this document.

---

## 2. Color System — oklch Design Tokens

All colors are defined as **CSS custom properties** using the `oklch()` color space in [`src/style.css`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/style.css).

### Light Mode Palette (`:root`)

| Token                      | oklch Value                         | Purpose                          |
| -------------------------- | ----------------------------------- | -------------------------------- |
| `--background`             | `oklch(1 0 0)`                      | Page background (white)          |
| `--foreground`             | `oklch(0.147 0.004 49.3)`           | Primary text                     |
| `--primary`                | `oklch(0.55 0.17 142)`              | Brand accent (green): buttons, checkboxes, switches, links, progress, active sidebar |
| `--primary-foreground`     | `oklch(0.982 0.018 155.826)`        | Text on primary surfaces         |
| `--secondary`              | `oklch(0.967 0.001 286.375)`        | Secondary surface                |
| `--muted`                  | `oklch(0.96 0.002 17.2)`            | Muted backgrounds                |
| `--muted-foreground`       | `oklch(0.547 0.021 43.1)`           | Secondary/hint text              |
| `--destructive`            | `oklch(0.577 0.245 27.325)`         | Error / danger states            |
| `--success`                | `oklch(0.596 0.145 163.225)`        | Positive status (Approved, Active, Valid) |
| `--warning`                | `oklch(0.666 0.179 58.318)`         | Attention status (Pending, Expiring, Needs Check) |
| `--info`                   | `oklch(0.588 0.158 241.966)`        | Informational status (Hired)     |
| `--border`                 | `oklch(0.922 0.005 34.3)`           | Default borders                  |
| `--button`                 | `oklch(58.862% 0.18554 139.497)`    | Legacy green CTA (superseded by `--primary`) |
| `--buttonTwo`              | `oklch(43.895% 0.12656 148.166)`    | Legacy dark green CTA (superseded by `--primary`) |
| `--sidebar`                | `oklch(0.986 0.002 67.8)`           | Sidebar background               |
| `--sidebar-primary`        | `oklch(0.55 0.17 142)`              | Active sidebar item              |

### Dark Mode Palette (`.dark`)

Dark tokens mirror light but shift toward `oklch` values with lower lightness. Key differences:
- `--background`: `oklch(0.147 0.004 49.3)` (near black with warm undertone)
- `--border`: `oklch(1 0 0 / 10%)` (translucent white borders)
- `--input`: `oklch(1 0 0 / 15%)` (subtle translucent inputs)
- `--card`: `oklch(0.214 0.009 43.1)` (elevated surfaces)
- `--primary`: `oklch(0.627 0.194 149.214)` (lighter green) with dark `--primary-foreground` `oklch(0.145 0.02 150)`, so green text stays readable on dark surfaces

### Rules

> [!CAUTION]
> 1. **NEVER hard-code colors** like `bg-white`, `text-black`, `#333`, `rgb(...)`.
> 2. **ALWAYS use semantic tokens**: `bg-background`, `text-foreground`, `bg-primary`, `text-muted-foreground`, etc.
> 3. **NEVER use inline `style="color: ..."`** — use Tailwind utility classes with design tokens.
> 4. **Charts use** `--chart-1` through `--chart-5` tokens.
> 4a. **Status badges** use `--success` / `--warning` / `--info` / `--destructive` with the pattern `bg-{token}/10 text-{token} border-{token}/30` (e.g. `getGipStatusBadgeClass()` in `gipHelper.ts`). Never use raw palette colors like `amber-500` or `emerald-600`.
> 5. **Sidebar uses** dedicated `--sidebar-*` tokens for all sidebar-scoped colors.

---

## 3. Typography

| Property      | Value                                                |
| ------------- | ---------------------------------------------------- |
| **Font Family** | `Nunito Sans Variable`, sans-serif                 |
| **Import**     | Google Fonts CDN in `style.css`                     |
| **Weights**    | 400 (regular), 500 (medium), 600 (semi-bold), 700 (bold) |
| **Heading Font** | Same as body (`--font-heading: var(--font-sans)`) |

### Rules

> [!IMPORTANT]
> 1. **DO NOT add or import additional fonts.** Nunito Sans is the only permitted font.
> 2. Use Tailwind's `font-sans` class, which maps to the Nunito Sans family.
> 3. Heading hierarchy must use proper `<h1>` through `<h6>` tags — one `<h1>` per page.

### 3.1 Dates — MM/DD/YYYY — MANDATORY

> [!IMPORTANT]
> Every date shown in the frontend reads **MM/DD/YYYY** (e.g. `10/30/2026`), and a date with time reads
> **MM/DD/YYYY h:mm a** (e.g. `10/30/2026 2:05 PM`). This is the users' preference.
>
> 1. Format through `src/helpers/common/dateFormatHelper.ts`: `formatDisplayDate(value, fallback)`,
>    `formatDisplayDateTime(value, fallback)`, or `format(date, DISPLAY_DATE_FORMAT)` with date-fns.
> 2. **Never** use month names or other orders for a date (`'MMM d, yyyy'`, `toLocaleDateString(...)`, "Oct 30").
>    A weekday may lead the date: `Monday, 11/03/2026`. Times alone (`2:05 PM`), relative times ("5m ago") and
>    chart axes grouped by month are not dates and stay as they are.
> 3. **Display only.** The database keeps its own types (`date`, `timestamptz`), payloads send ISO strings
>    (`yyyy-MM-dd`), `<input type="date">` values stay ISO, and generated file names keep `yyyy-MM-dd`.
> 4. Text the app saves and reads back (e.g. a GIP deployment period) is written MM/DD/YYYY and its parser
>    still accepts the older formats already stored.
> 5. Date **inputs** use `src/components/DatePickerField.vue` (shows MM/DD/YYYY, binds an ISO day, takes
>    `min` / `max`), not `<Input type="date">` — a native date input shows the browser's locale order
>    (e.g. dd/mm/yyyy) and can't be changed.

---

## 4. Border Radius System

Defined via CSS custom properties and mapped to Tailwind:

| Tailwind Class | CSS Variable                        | Computed Value |
| -------------- | ----------------------------------- | -------------- |
| `rounded-sm`   | `--radius-sm: calc(var(--radius) - 4px)` | `6.25px - 4 = 2.25px` |
| `rounded-md`   | `--radius-md: calc(var(--radius) - 2px)` | `4.25px`       |
| `rounded-lg`   | `--radius-lg: var(--radius)`        | `0.625rem` (10px) |
| `rounded-xl`   | `--radius-xl: calc(var(--radius) + 4px)` | `14px`         |

Base `--radius` = `0.625rem`.

---

## 5. Component Library — shadcn-vue

### Configuration ([`components.json`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/components.json))

| Setting        | Value           |
| -------------- | --------------- |
| Style          | `reka-vega`     |
| Font           | `nunito-sans`   |
| Base color     | `taupe`         |
| Icon library   | `lucide`        |
| TypeScript     | `true`          |
| CSS Variables  | `true`          |

### Installed Primitives (40 components)

Located in [`src/components/ui/`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/components/ui):

`accordion` · `alert` · `alert-dialog` · `attachment` · `avatar` · `badge` · `breadcrumb` · `button` · `calendar` · `card` · `chart` · `checkbox` · `collapsible` · `combobox` · `dialog` · `dot-field` · `drawer` · `dropdown-menu` · `empty` · `form` · `hover-card` · `input` · `input-group` · `label` · `native-select` · `popover` · `progress` · `radio-group` · `select` · `separator` · `sheet` · `skeleton` · `sidebar` · `sonner` · `stepper` · `switch` · `table` · `textarea` · `tooltip` · `variable-proximity`

### Rules

> [!CAUTION]
> 1. **NEVER manually edit** files inside `src/components/ui/`. They are shadcn-vue managed.
> 2. To add new primitives: `npx shadcn-vue@latest add <component-name>`
> 3. **DO NOT install** Vuetify, Element Plus, Quasar, PrimeVue, or any other component library.
> 4. Custom shared components live **outside** `ui/` at the `src/components/` root or role subdirectories.

### 5.1 Component Usage — Use Installed Primitives, Don't Create Wrappers

The project has **40 shadcn-vue primitives** already installed. When you need a dialog, drawer, alert, dropdown, popover, tooltip, or any other standard UI pattern, **use the installed shadcn-vue component directly** in your template. **DO NOT create a new `.vue` wrapper file** for something that shadcn-vue already provides.

> [!CAUTION]
> **HARD STOP — no modal / overlay files.** Never create a `.vue` file whose template root is `Dialog`, `AlertDialog`,
> `Sheet` or `Drawer`, whatever it is called (`*Dialog.vue`, `*Modal.vue`, `*Sheet.vue`, `*Drawer.vue`, `*Popup.vue`).
> The overlay goes **inline in the page that opens it**; its state and logic live in that page's composable.
> Before creating **any** new `.vue` file, ask: "Is its root a shadcn overlay?" If yes, stop and write it inline instead.
> An existing file that breaks this rule is not a precedent. Passing the overlay's content to a child is fine only when
> the child is a plain content component (below) that does not know it is inside an overlay.
>
> **Viewing a record's full details is a page, not a modal.** A vacancy, an intern or any record with more than a few
> fields opens on its own route (like `GipInternDetails.vue`), with a Back button that returns to the list. The
> read-only content is a **reusable detail component**: props in, no overlay, no data fetching of its own, so any page
> (PESO, employer, applicant) can render the same record the same way. Example: `JobVacancyDetails.vue`.

#### UI Need → shadcn-vue Component Mapping

| UI Need                          | Use This Component(s)                                | ❌ Do NOT Create                     |
| -------------------------------- | ---------------------------------------------------- | ------------------------------------ |
| Modal / confirmation popup       | `Dialog`, `AlertDialog`                              | `ConfirmModal.vue`, `MyDialog.vue`   |
| Side panel / overlay form        | `Sheet`, `Drawer`                                    | `SidePanel.vue`, `SlideOver.vue`     |
| Dropdown actions / context menu  | `DropdownMenu`                                       | `ActionMenu.vue`, `ContextMenu.vue`  |
| Inline expandable content        | `Collapsible`, `Accordion`                           | `ExpandSection.vue`                  |
| Tooltip / info hover             | `Tooltip`, `HoverCard`                               | `InfoPopup.vue`, `HoverInfo.vue`     |
| Floating content / picker        | `Popover`                                            | `FloatingPanel.vue`                  |
| Selection dropdown               | `SearchSelect` (see 5.2)                             | `CustomSelect.vue`, raw `Select` / `NativeSelect` |
| Notifications / feedback         | `useToastAlert()` (wraps `Sonner`)                   | `NotificationBanner.vue`             |
| Destructive confirmation         | `AlertDialog`                                        | `DeleteConfirm.vue`                  |
| Step-by-step flow                | `Stepper`                                            | `WizardStepper.vue`                  |
| Loading placeholder              | `Skeleton`                                           | `LoadingPlaceholder.vue`             |
| Empty state                      | `Empty`                                              | `NoDataFound.vue`                    |
| Progress indicator               | `Progress`                                           | `ProgressBar.vue`                    |

#### Add / Edit Forms — Dialog or Sheet?

A long add or edit form goes in a `Sheet` (side drawer), never a `Dialog`. A form is **long** when any of these is true:

- It has **more than 5 fields**, or a checklist / repeated rows.
- It has fields that **appear based on another field** (e.g. a schedule shown only for Approved).
- It **scrolls** at a normal laptop height.

Short forms (a few fields that always fit) and confirmations stay in a `Dialog` / `AlertDialog`.

> **Exception: GIP appointment renewal is a full page, not a sheet.** Renewing or concluding a GIP intern's appointment (`GipRenewAppointment.vue`, route `provincial-peso-gip-renew` at `/gip/details/:id/renew`) shows the current appointment, its history and the decision form side by side, which is too much for a drawer. Open it with `router.push`, carrying the details page's query so Back / Cancel / Save return to the same filtered list. The intern comes from the route id, so the page also works after a reload or from a shared link. It still has the older layout: a header with a Back button, then `Card`s, with the form actions in a normal footer row (section 12.1 applies when it is reworked). Pick-one fields on this page, such as the concluding status, use a dropdown (5.2), not radio cards. The renewed term's start date cannot be before the day after the intern's latest term ends (enforced by the calendar's `min-value` and the form schema).
>
> **Job fair forms are full pages, not dialogs or sheets:** Add / Edit Employer (`JobFairEmployerForm.vue`), Add / Edit Attendee (`JobFairAttendeeForm.vue`) and Record / Edit Hire (`JobFairHireForm.vue`) and an employer's Add / Edit Vacancy (`JobFairVacancyForm.vue`). One page serves both modes: the `…/new` route adds, the `…/:id/edit` route edits, and the record comes from the route, so the page works after a reload or from a shared link. The page's composable loads what it needs, and saving or Cancel returns where the form was opened from: the job fair page on the same tab (`?tab=`, via `jobFairSectionRoute`), or the employer's vacancies. Layout: a Back link, then the standard form layout (section 12.1). The `.vue` files only render: field lists, options and formatting come from the composable.
>
> **Viewing a GIP intern is a full page too, not a dialog:** `GipInternDetails.vue`, route `provincial-peso-gip-intern` at `/gip/details/:id` (Renew Appointment is nested under it). It holds the read-only deployment details, documents and the inline edit form; the registry's pencil button opens it with `?edit=1`, which starts edit mode and is then dropped from the URL.

Every form sheet uses the layout of Add New Account (`AuthorizedAccounts.vue`): a fixed header, a body that scrolls on its own, and a footer with the actions that stays put.

```vue
<Sheet :open="isOpen" @update:open="onOpenChange">
  <SheetContent class="flex h-full flex-col p-0 sm:max-w-lg">
    <SheetHeader class="shrink-0 px-6 pt-6 pb-2">
      <SheetTitle>Edit GIP Applicant</SheetTitle>
      <SheetDescription>Juan Dela Cruz · GIP-APP-2026-1A2B</SheetDescription>
    </SheetHeader>

    <form class="contents" @submit="save">
      <!-- Scrolling body; grid-cols-1 makes long one-line rows truncate instead of widening the sheet -->
      <div class="grid flex-1 grid-cols-1 content-start gap-5 overflow-y-auto px-6 py-4">
        <!-- fields -->
      </div>

      <!-- Sticky footer -->
      <div class="flex shrink-0 justify-end gap-3 border-t border-border px-6 py-4">
        <Button type="button" variant="outline" @click="close">Cancel</Button>
        <Button type="submit">Save Changes</Button>
      </div>
    </form>
  </SheetContent>
</Sheet>
```

#### Correct Pattern — Inline Composition

Compose shadcn-vue primitives **directly in the parent component's template**:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

const open = ref(false)
</script>

<template>
  <Button @click="open = true">Open Dialog</Button>

  <Dialog v-model:open="open">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Confirm Action</DialogTitle>
        <DialogDescription>Are you sure you want to proceed?</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" @click="open = false">Cancel</Button>
        <Button @click="handleConfirm">Confirm</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
```

#### When Is a Custom Component Justified?

Only create a new `.vue` component when you are composing **significant business logic or role-specific layout** that goes beyond what a single shadcn-vue primitive provides — for example, a `UserAccountsTable.vue` that wires up `@tanstack/vue-table` with column definitions, search, pagination, and row actions. Simple structural wrappers around a single primitive (like a "ConfirmDialog" that just wraps `<AlertDialog>`) are **NOT justified**.

> [!CAUTION]
> 1. **DO NOT create new `.vue` files** that merely wrap a single shadcn-vue primitive (Dialog, Sheet, Drawer, AlertDialog, Popover, etc.).
> 2. **Compose primitives inline** in the parent component's `<template>` where they are used.
> 3. If the same dialog/sheet pattern is reused across **3+ unrelated components**, extract it — but import and extend the shadcn-vue primitive, never re-implement its functionality.
> 4. **Always check the installed primitives list** (Section 5) before building any UI pattern from scratch.

### 5.2 Dropdowns — `SearchSelect`, No Search Bar for 5 or Fewer Options — MANDATORY

Every single-choice dropdown uses [`SearchSelect.vue`](file:///src/components/SearchSelect.vue), the same searchable `Combobox` pattern as the PSGC pickers (region / province / city / barangay). It replaces `Select` and `NativeSelect` everywhere: above 5 options a type-to-filter box is always at the top, and **at most 50 matches render at once** (`SEARCH_SELECT_RENDER_LIMIT`), with a "N more, type to narrow the list" line under them. Long data (municipalities, barangays, applicants, vacancies, years) never renders in full.

| Rule | Detail |
| ---- | ------ |
| **Component** | `<SearchSelect>` from `@/components/SearchSelect.vue`. Don't use `Select`, `SelectTrigger`, `SelectItem`, `NativeSelect` or a hand-built `Combobox` for a pick list. |
| **5 or fewer options — no search bar** | A search box is useless when every choice is already on screen, so `SearchSelect` renders a plain shadcn-vue `Select` (no search bar) when it has 5 or fewer options (`SEARCH_SELECT_SHORT_LIST_MAX`), counting a filter's `'all'` option. It switches back to the searchable list by itself when the options grow past 5. Nothing to do in the page: keep using `SearchSelect`, never hand-build a `Select` for a short list. |
| **Options** | `options` takes `{ value, label, description?, group?, disabled? }[]`, or plain strings / numbers when the label is the value. Data-driven options are built in the composable or helper; a short fixed list (e.g. Male / Female) may be an inline array literal. `group` replaces `SelectGroup` / `SelectLabel`. |
| **Binding** | `v-model` for local state; `v-bind="componentField"` inside `<FormControl>` for vee-validate. Numbers and numeric strings match each other, so a year or page size works either way. |
| **Placeholder / filters** | `placeholder` for the empty state; filter dropdowns keep their `'all'` option (`{ value: 'all', label: 'All Statuses' }`) as the first option. |
| **Sizing** | Width and height go on `class` (e.g. `class="w-full sm:w-40"`), `size="sm"` for compact toolbars, `content-class` for the popup width. |
| **Long lists** | Keep the default `limit`. Pass a larger `limit` only when the list is fixed and short enough to scan. |
| **Exceptions** | `ReferencePicker` (religions, courses: adds an "Others, please specify" box) is built on the same pattern and stays. Multi-select lists use checkboxes, not this component. |

```vue
<!-- Toolbar filter -->
<SearchSelect
  v-model="selectedMunicipality"
  :options="municipalityFilterOptions"
  placeholder="Municipality"
  search-placeholder="Search municipality..."
  class="w-full sm:w-48"
/>

<!-- vee-validate field -->
<FormField v-slot="{ componentField }" name="office">
  <FormItem>
    <FormLabel>Office</FormLabel>
    <FormControl>
      <SearchSelect v-bind="componentField" :options="officeOptions" placeholder="Select office" class="w-full" />
    </FormControl>
    <FormMessage />
  </FormItem>
</FormField>
```

---

## 6. Icons — Lucide Vue (Use Sparingly)

| Setting        | Value                |
| -------------- | -------------------- |
| Package        | `@lucide/vue`        |
| Default size   | `class="size-4"`     |
| Stroke width   | Lucide default (2px) |

### 6.1 Icon Philosophy — Less Is More

Icons should **aid comprehension**, not decorate every element. Overusing icons creates visual noise, slows scanning, and makes the interface feel cluttered rather than professional. Before adding an icon, ask: **"Does this icon communicate something that the text alone does not?"** If the answer is no, omit the icon.

### 6.2 When to Use Icons

| ✅ Use Icons Here                         | Why                                                            |
| ----------------------------------------- | -------------------------------------------------------------- |
| **Sidebar navigation items**              | Icons help users scan and recognize sections quickly           |
| **Icon-only buttons** (e.g., theme toggle, close) | No text label — the icon IS the label                   |
| **Status indicators** (success ✓, error ✕, warning ⚠) | Reinforces meaning alongside color for accessibility |
| **Empty states**                          | A single illustration-style icon sets the tone                 |
| **Primary action buttons** (1 per toolbar max) | Draws attention to the main CTA                          |
| **Breadcrumb separators / chevrons**      | Structural navigation cue                                      |

### 6.3 When NOT to Use Icons

| ❌ Avoid Icons Here                       | Why                                                            |
| ----------------------------------------- | -------------------------------------------------------------- |
| **Every button in a button group**        | Text labels are sufficient; icons add clutter                  |
| **Dialog / sheet titles**                 | The title text is clear enough on its own                      |
| **Section headers / labels inside forms** | `<FormLabel>` text is self-explanatory                         |
| **Every Badge**                           | Badges are already visually distinct via color/shape           |
| **List item prefixes** (e.g., before every name) | Avatar or initials already identify the item            |
| **Repeated icons in table rows**          | If every row has the same icon, it adds no information         |
| **Secondary / outline action buttons**    | Text-only buttons keep secondary actions visually subordinate  |
| **Inline text labels** (e.g., `<Globe class="h-3 w-3" /> Overseas Locations`) | The label text already says what it is |

### 6.4 Before / After Example

❌ **Over-decorated (avoid)**:
```vue
<DialogTitle class="flex items-center gap-2">
  <Briefcase class="size-4 text-primary" />
  Bulk GIP Deployment
</DialogTitle>
<!-- ... -->
<Button @click="deploy">
  <Briefcase class="size-4" />
  Deploy Selected (5)
</Button>
<span class="flex items-center gap-1">
  <Globe class="h-3 w-3 text-primary" />
  Preferred Overseas Locations
</span>
```

✅ **Clean and readable (preferred)**:
```vue
<DialogTitle>Bulk GIP Deployment</DialogTitle>
<!-- ... -->
<Button @click="deploy">Deploy Selected (5)</Button>
<span class="text-muted-foreground text-[11px] font-semibold">
  Preferred Overseas Locations
</span>
```

### 6.5 Usage Pattern

```vue
<script setup lang="ts">
import { Sun, Moon, ChevronRight } from '@lucide/vue'
</script>

<template>
  <!-- Icon-only button — icon IS the label -->
  <Button variant="ghost" size="icon">
    <Sun class="size-4 shrink-0" />
  </Button>
</template>
```

### Rules

> [!IMPORTANT]
> 1. **Lucide icons ONLY.** Do not add Heroicons, FontAwesome, Material Icons, or any other icon library.
> 2. Import icons individually — never import the entire library.
> 3. Apply `shrink-0` when icons are inside flex containers to prevent unwanted shrinking.
> 4. **Do NOT add icons to dialog/sheet titles, form labels, or text-labeled buttons by default.** Only add an icon when it communicates meaning that the text cannot.
> 5. **Maximum 1 icon per button.** If a button has a text label, the icon is optional — prefer text-only for secondary actions.
> 6. **Never prefix every item in a list or table column with the same icon** — it adds visual weight without information.

---

## 7. Layout Architecture

Every role follows the same shell pattern, defined in [`src/layouts/`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/layouts):

```
┌──────────────────────────────────────────────────────────┐
│ SidebarProvider (default-open, persisted via storage-key)│
│ ┌──────────────┬───────────────────────────────────────┐ │
│ │  RoleSidebar │  <main>                               │ │
│ │  (collapsible│  ┌──────────────────────────────────┐ │ │
│ │   navigation)│  │ <header> (sticky, z-50)          │ │ │
│ │              │  │  SidebarTrigger + Breadcrumbs     │ │ │
│ │              │  │  + Theme Toggle (ml-auto)         │ │ │
│ │              │  ├──────────────────────────────────┤ │ │
│ │              │  │ Content area: <RouterView/>      │ │ │
│ │              │  │ (p-4 sm:p-6)                     │ │ │
│ │              │  └──────────────────────────────────┘ │ │
│ └──────────────┴───────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

### Header Pattern

```html
<header class="sticky top-0 z-50 flex h-16 shrink-0 items-center gap-2
  border-b border-sidebar-border/40 px-3 sm:px-4
  bg-background/95 backdrop-blur
  supports-backdrop-filter:bg-background/60 transition-colors duration-200">
```

Key features:
- **Sticky** with `backdrop-blur` glassmorphism
- **z-50** to stay above content
- **h-16** fixed height (64px)
- Theme toggle button in the far right (`ml-auto`)

### Content Area

```html
<div class="flex-1 p-4 sm:p-6 bg-background text-foreground
  transition-colors duration-200 overflow-x-hidden">
  <RouterView/>
</div>
```

### Layouts by Role

| Layout File                    | Sidebar Component         |
| ------------------------------ | ------------------------- |
| `AdminLayout.vue`              | `AdminSidebar.vue`        |
| `ApplicantLayout.vue`          | _(no sidebar — top nav `ApplicantHeader.vue`)_ |
| `EmployerLayout.vue`           | `EmployerSidebar.vue`     |
| `ProvincialPesoLayout.vue`     | `ProvincialPesoSidebar.vue` |
| `MunicipalPesoLayout.vue`      | `MunicipalPesoSidebar.vue`  |
| `ProgramPortalLayout.vue`      | `ProgramPortalSidebar.vue` _(applicant program portals, §7.1)_ |
| `AuthLayout.vue`               | _(no sidebar — public)_   |

### 7.1 Applicant Program Portals — one per PESO program

Each PESO program has its own section of the applicant side with its own sidebar, instead of living
under `ApplicantHeader`. Status as of 11/09/2026: **GIP, TUPAD and SPES have been moved. FNPLP still uses `ApplicantLayout`.**

| Piece | File | Role |
| --- | --- | --- |
| Layout | `src/layouts/ProgramPortalLayout.vue` | Same shell as the staff layouts (sidebar + sticky header with breadcrumbs, bell, theme toggle). `meta.fullWidth` pages get no padding (overview heroes). |
| Sidebar | `src/components/sidebars/ProgramPortalSidebar.vue` | One sidebar for every program: header with the program's name, the program's own pages only (no links to the rest of AGSURJOBS; the header and Overview lead back to the program page), and an account menu. Rendering only. |
| Config | `src/helpers/applicant/programPortalHelper.ts` | `PROGRAM_PORTALS`: one entry per program (title, icon, sidebar items). Items with a `hash` link to a section of a page. |
| Logic | `src/composables/applicant/useProgramPortal.ts` | `useProgramPortalLayout()` / `useProgramPortalSidebar()`: current program from `meta.program`, active item, mobile close, theme. |
| Routes | `src/router/routes/Applicant/applicant.ts` | A parent record at `/app/programs/<key>` with `component: ProgramPortalLayout` and `meta: { requiresAuth, role: 'applicant', program: '<key>' }`. |

**When an applicant enters a portal:** only from an existing application. The program page
(`/app/gip-application`, `gip-application`) and the Apply wizard (`/app/gip-application/form`, `gip-application-form`)
**stay in `ApplicantLayout`**, so the top-nav "GIP" link and "Apply now" never open the portal. The portal opens from
**"View my application"** (LandingGip), the Application Tracker, and the sidebar. Its route is `/app/programs/gip/application`
(`gip-my-application`, the same `ApplicantGipApplicationForm` component). `useGipApplicationForm` moves the applicant from the
wizard route to `gip-my-application` once they have an application (right after submitting, or from an old link).

**Who sees which item:** items with `requiresEnrollment: true` are hidden until the applicant is enrolled
in the program. Each program defines "enrolled" in the `enrollment` map of `useProgramPortalSidebar()`, read
from that program's store (no extra fetch, because the portal pages already load it). GIP counts as enrolled once
the applicant has an appointment, and TUPAD once PESO has added them to a batch (`engagements`). Until then the
group shows only **My Application**.

**TUPAD routes (as built):** `tupad-application` and `tupad-application-form` stay in `ApplicantLayout`.
The portal is `/app/programs/tupad/application` (`tupad-my-application`, the `ApplicantTupadApplicationForm` component), with `tupadLogo.png`.

**SPES routes (as built):** `spes-application` and `spes-application-form` stay in `ApplicantLayout`. The portal has
`/app/programs/spes/application` (`spes-my-application`, `ApplicantSpesApplicationForm`) and `/app/programs/spes/details`
(`spes-details`, My SPES Details, moved from `/app/spes-application/details`, which redirects). Enrolled = any SPES appointment
(`myAppointments`). "Apply again" (`isReapplying`) runs inside the portal. No SPES logo yet, so the sidebar shows the `BookMarked` icon.

**To move another program (FNPLP):**
1. Add its key to `ProgramPortalKey` and its entry to `PROGRAM_PORTALS` (`home`, then items: Overview, Requirements as `#<program>-requirements`, My Application, plus pages it has, like SPES "My SPES Details"). Mark items only enrolled applicants need with `requiresEnrollment`, and add the program's rule to the `enrollment` map.
2. Keep its program page and Apply form under `/app` (ApplicantLayout). Add a `/app/programs/<key>` parent record with an `application` child named `<key>-my-application` that renders the same form/details component (plus any enrolled-only pages). The parent sets `breadcrumb: '<SHORT>'` and `breadcrumbTo` the program page, and its `''` child redirects to `<key>-my-application`.
3. Point "View my application" on its landing page and its entry in `applicationStatusHelper.ts` at `<key>-my-application`. In its form composable, `router.replace` from the Apply route to `<key>-my-application` once `hasApplied` is true (pass `route.query` through).
4. Make sure the requirements section on its landing page has the `id` the sidebar hash uses, plus `scroll-mt-20`.
5. Notifications that link to the application should use `<key>-my-application`.
6. Update the status line above.

Rules: portals are **applicant-only** (staff keep their role sidebars). Don't copy the layout or sidebar per program; add config instead.
Program-specific logic stays in that program's own composables (`useGipApplicationForm`, …).

---

## 8. Dark Mode

| Setting          | Value                                       |
| ---------------- | ------------------------------------------- |
| Implementation   | `@vueuse/core` → `useColorMode()`           |
| Variant          | `@custom-variant dark (&:is(.dark *))`       |
| Toggle           | Button in each layout header                 |
| Persistence      | Automatic via `useColorMode()` (localStorage)|

### Rules

> [!IMPORTANT]
> 1. **Every component must work in dark mode.** Use semantic tokens that have dark variants defined.
> 2. When a specific dark-only override is needed, use `dark:` prefix: `dark:bg-accent`.
> 3. **Test both modes** when creating new components.

---

## 9. Animation System

### Technologies

| Library            | Usage                                           |
| ------------------ | ----------------------------------------------- |
| `@vueuse/motion`   | Declarative motion directives (`v-motion`)       |
| `tw-animate-css`   | Tailwind-compatible CSS animation utilities      |
| Vue `<transition>` | Route transitions, enter/leave animations        |

### Route Transition

Defined in [`style.css`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/style.css#L199-L207):

```css
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.18s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
```

Applied in [`App.vue`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/App.vue):

```vue
<RouterView v-slot="{ Component }">
  <transition name="fade" mode="out-in">
    <component :is="Component" />
  </transition>
</RouterView>
```

### Shared Visual Effect Components

- [`Aurora.vue`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/components/Aurora.vue) — Animated aurora background effect
- [`Plasma.vue`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/components/Plasma.vue) — Plasma visual effect
- [`SpotLightCard.vue`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/components/SpotLightCard.vue) — Spotlight hover card

---

## 10. Sidebar Active State Styling

Active navigation links in sidebars are styled via CSS in [`style.css`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/style.css#L212-L219):

```css
.group\/sidebar-menu-button .router-link-active,
.group\/sidebar-menu-button .router-link-exact-active {
  @apply bg-sidebar-accent text-sidebar-accent-foreground font-medium;
}

.router-link-active span {
  @apply text-sidebar-accent-foreground;
}
```

These use sidebar-specific semantic tokens, not hardcoded colors.

---

## 11. Responsive Design

| Breakpoint | Tailwind Prefix | Usage                              |
| ---------- | --------------- | ---------------------------------- |
| Mobile     | _(default)_     | `p-3 px-3`                        |
| Small+     | `sm:`           | `sm:p-4 sm:px-4 sm:p-6`           |
| Medium+    | `md:`           | Layout adjustments                 |
| Large+     | `lg:`           | Full desktop layouts               |

### Rules

> [!IMPORTANT]
> 1. All layouts must be mobile-first (default classes = mobile).
> 2. Sidebar collapses on mobile via `SidebarProvider` built-in behavior.
> 3. Content must use `overflow-x-hidden` and `min-w-0` to prevent horizontal overflow.
> 4. **Data tables become swipeable cards below `xl`** (beside the sidebar, a table needs a laptop's width) — never a sideways-scrolling table on a phone. See Section 13.2. The bulk action bar (Section 13.1) stays above both views.
> 5. **Touch targets are at least 40px tall** on mobile (buttons, row actions, pagination).
> 6. **Toolbars stack on mobile**: `flex flex-col gap-2 sm:flex-row`, with search and filters `w-full sm:w-auto`.
> 7. **Dialogs fit the screen**: `max-h-[90vh] overflow-y-auto`, and multi-column form grids collapse to one column (`grid gap-4 sm:grid-cols-2`).
> 8. **Media scales, never crops content away**: images and videos use `w-full h-auto` with a height cap per breakpoint instead of a fixed height.
> 9. **Check every screen at 360px wide** before calling it done — no horizontal page scroll, no clipped text.
> 10. **Sheets go full width on phones** (`SheetContent` with `sm:max-w-*` only) and keep the sticky footer of §5.1, so the
>     Save button is always reachable above the keyboard.
> 11. **Form inputs stay at 16px text on phones** (`text-base md:text-sm`, as the shadcn `Input` does) — smaller text makes
>     iOS zoom in on focus. Use `type="tel"` / `inputmode="numeric"` / `type="email"` so phones show the right keyboard.
> 12. **Long lists page on the server** (BACKEND.md §19) — a phone on mobile data must never download a whole table.
>     Show a skeleton while a page loads and keep pagination controls at least 40px tall.
> 13. **Multi-step forms show the step title on phones** when the stepper hides its labels: the standard form
>     layout (section 12.1) makes the step's name the title.

---

## 12. Form Design Pattern

Forms use **vee-validate** + **zod** for validation with shadcn-vue form components:

```vue
<FormField v-slot="{ componentField }" name="email">
  <FormItem>
    <FormLabel>Email</FormLabel>
    <FormControl>
      <Input v-bind="componentField" placeholder="Enter email" />
    </FormControl>
    <FormMessage />
  </FormItem>
</FormField>
```

### Rules

> [!IMPORTANT]
> 1. **Always use** `<FormField>`, `<FormItem>`, `<FormLabel>`, `<FormControl>`, `<FormMessage>` from shadcn-vue.
> 2. **Validation schemas** use `zod` and are connected via `@vee-validate/zod`.
> 3. Form error messages are rendered by `<FormMessage/>` — never build custom error displays.

### 12.1 Standard Form Layout — MANDATORY

Every fillable form that has its own page (sign-up, profile, application, survey, registration, a staff add / edit page)
uses the layout of the sign-up page and Complete NSRP Profile. Copy from these, don't invent another one:

- `src/components/SignupForm.vue`: a multi-step form with step bars only.
- `src/components/applicant/Profile/ApplicantCompleteProfile.vue`: the same with a numbered stepper.
- `src/components/peso/ProvincialPeso/Common/ApplicantNewEntry.vue`: a staff form beside a sidebar.
- `src/components/applicant/Profile/Nsrp/NsrpFieldGroup.vue`: one section (heading beside its fields).

From top to bottom:

| Part | How |
| ---- | --- |
| **Page** | `FORM_PAGE_CLASS` (`src/helpers/common/formLayoutHelper.ts`: `max-w-4xl`, a `@container`, 44px phone inputs), directly on the page background. **No `Card` around the form or its sections.** |
| **Progress** (2+ steps only) | Phones: one bar per step (`grid auto-cols-fr grid-flow-col gap-2`, `border-t-3`, `border-primary` up to the current step), step names `sr-only`. From `sm`: the numbered `Stepper` with step names; a finished step can be clicked. A short form everyone knows, like sign-up, may keep the bars at every width. |
| **Title** | `mt-4 mb-8 sm:mt-10`. The current step's name, `text-2xl font-bold tracking-tight sm:text-3xl`. The form's own name goes above it in `text-xs sm:text-sm text-muted-foreground` when the step name doesn't say it. A one-step form shows its own name as the title. |
| **Section** | `NsrpFieldGroup` under a `border-t pt-8 pb-10` line (`@2xl:grid-cols-[11rem_1fr] @2xl:gap-10`; the form's own width decides, since staff pages have a sidebar): heading (`text-sm font-semibold`) on the left, fields on the right; stacked when narrow. A section's Add button sits under its heading. |
| **Fields** | 1 column on phones (2 for short pairs like Middle name / Suffix), 2 from `@md`, 3 from `@3xl` (container sizes), `gap-x-3 sm:gap-x-4`, `gap-y-8` when errors sit in the gap, else `gap-y-6 sm:gap-y-4`. |
| **Repeated entries** (schools, jobs) | The only boxes in the form: `rounded-lg border p-4` each, with its number and a remove button. |
| **Actions** | One row under a line: Back / Cancel on the left, the main button on the right (`ml-auto px-6`). A staff form that can be saved early has an outline Save beside Next. Phones: `sticky bottom-0 bg-background border-t` with the safe-area padding, `h-11`, main button `flex-1`. No Back on the first step. |

Rules:

- Required fields have a red `*` after the label. An error shows under its field and doesn't push the form around
  (`SignupForm.vue` places it in the row gap).
- Phones: inputs and pickers `h-11` with 16px text (section 11).
- Anything with a fixed list of answers is a dropdown (5.2); yes / no is a `Switch`; several answers are checkbox rows.
- Keep about 2 to 4 sections per step. A step that needs much more is two steps.
- Section headings carry the grouping: no icons, no colored panels, and no description unless it passes section 16.6.
- **Not covered:** a short dialog form or a long side-sheet form (5.1), login and password pages, and toolbar filters.
  In a sheet, keep the plain sections split by lines and the pinned footer, stacked instead of side by side.
- Older form pages still in cards move to this layout when they are reworked, or when the user asks. Moving one changes
  the layout only: fields, validation and what is saved stay the same.

---

## 13. Data Table Design

Tables use **@tanstack/vue-table** with shadcn-vue `<Table>` components:

- Column definitions live in the **composable** (e.g., `useUserAccounts.ts`), NOT the component
- Use `<Table>`, `<TableHeader>`, `<TableRow>`, `<TableHead>`, `<TableBody>`, `<TableCell>` from shadcn-vue
- Row actions use `<DropdownMenu>` or `<Button>` variants
- Empty/loading rows span the full table with `:colspan="columns.length"`, never a hard-coded number

### 13.1 Bulk Selection & Bulk Delete — MANDATORY

Every data table **must** support selecting multiple rows and deleting them in one action. No exceptions for new tables; existing tables are brought into compliance whenever they are modified.

#### Required pieces

| Layer                   | Requirement                                                                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Columns** (composable) | First column is `id: 'select'` rendering shadcn-vue `<Checkbox>`. Header checkbox toggles all rows **on the current page** and shows `'indeterminate'` for a partial selection. `enableSorting: false`, `enableHiding: false`. |
| **Table state** (composable) | `rowSelection` ref wired via `onRowSelectionChange` + `state.rowSelection`. Use `getRowId: (row) => row.id` so selection survives sorting, filtering, and refetches. |
| **Derived values** (composable) | Expose `selectedRows` / `selectedIds` (`computed` from `table.getSelectedRowModel()`) and `clearSelection()`.                                                        |
| **Store**               | `deleteManyXxx(ids: string[])` action with its own `isBulkDeleting` flag. Removes deleted rows from local state on success.                                                  |
| **Service**             | One request: `.delete().in('id', ids)` — never loop single deletes from the client. Must respect RLS (see `SECURITY.md`).                                                    |
| **Component**           | Bulk action bar shown **only** when `selectedIds.length > 0`. Bulk delete always goes through an `<AlertDialog>` confirmation.                                               |

#### Select column pattern

```ts
import { Checkbox } from '@/components/ui/checkbox'

{
  id: 'select',
  enableSorting: false,
  enableHiding: false,
  header: ({ table }) =>
    h(Checkbox, {
      modelValue: table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate'),
      'onUpdate:modelValue': (value: boolean | 'indeterminate') => table.toggleAllPageRowsSelected(!!value),
      'aria-label': 'Select all rows',
    }),
  cell: ({ row }) =>
    h(Checkbox, {
      modelValue: row.getIsSelected(),
      'onUpdate:modelValue': (value: boolean | 'indeterminate') => row.toggleSelected(!!value),
      'aria-label': 'Select row',
    }),
},
```

#### Bulk action bar pattern

```vue
<div v-if="selectedIds.length > 0" class="flex items-center justify-between gap-4 rounded-md border bg-muted/50 px-4 py-2">
  <span class="text-sm text-muted-foreground">{{ selectedIds.length }} selected</span>
  <div class="flex items-center gap-2">
    <Button variant="ghost" size="sm" @click="clearSelection">Clear</Button>
    <Button variant="destructive" size="sm" :disabled="isBulkDeleting" @click="isBulkDeleteDialogOpen = true">
      Delete selected
    </Button>
  </div>
</div>
```

#### Rules

> [!CAUTION]
> 1. **Every data table has a `select` checkbox column** as its first column.
> 2. **Bulk delete must be confirmed** with an `<AlertDialog>` that states the exact count (e.g., "Delete 4 job fairs?") and that the action cannot be undone.
> 3. **Clear the selection** after a successful bulk delete, after a refetch, and when filters change.
> 4. **Report the outcome** with `useToastAlert()` — success with the count, or error with the message. On failure, keep the selection so the user can retry.
> 5. **Disable the bulk delete button and dialog actions** while `isBulkDeleting` is true.
> 6. **Keep per-row delete** in row actions; bulk selection is in addition to it, not a replacement.
> 7. **Clicking a checkbox must not trigger row navigation** — if rows are clickable, stop propagation in the select cell.
> 8. Read-only tables whose records must never be deleted (e.g., audit logs) are the only exemption, and the exemption must be stated in a comment above the column definitions.

### 13.2 Mobile Card View with `SwipeRow` — MANDATORY

Below `xl` (1280px), every data table renders as a **list of cards** using [`SwipeRow`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/components/SwipeRow.vue). The user swipes a card left to reveal **View** and **Delete** (plus Edit or other row actions when the table has them). From `md` up, the normal `<Table>` is shown.

#### How it fits together

| Layer                     | Requirement                                                                                                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **One data source**       | Both views loop over `table.getRowModel().rows`, so search, filters, sorting, pagination, and selection are shared. Never fetch or filter separately for mobile.                       |
| **Swipe actions** (composable) | `getRowSwipeActions(row): SwipeAction[]` lives in the composable next to the column definitions and calls the **same handlers** as the desktop row actions. Not in the `.vue` file. |
| **Component**             | Table wrapped in `hidden xl:block`; card list in `xl:hidden`. A small table without a card list uses `class="table-stack"` with a `data-label` on every cell but the title. Pagination and the bulk action bar sit outside both, so they're shared.                                               |

#### Action rules

> [!CAUTION]
> 1. **Delete is the first action** in the array (the primary one, at the outer edge), with `dismiss: false`, and it opens the same `<AlertDialog>` as desktop. A cancelled delete must leave the card in place.
> 2. **Always set `:full-swipe="false"`** — a full swipe commits the primary action and collapses the card *before* the confirmation, which skips the `<AlertDialog>`.
> 3. **View / Edit use `dismiss: false`** — they're not destructive, so the card stays.
> 4. **Colors are design tokens with explicit text colors** — `SwipeRow` can only auto-pick text contrast for hex, so always pass the `*-text-color` props (see the pattern below).
> 5. **No buttons, links, or checkboxes inside the `SwipeRow` slot.** It captures the pointer for dragging, so taps inside it never reach nested controls. Put the selection `Checkbox` **beside** the card, outside `SwipeRow`.
> 6. **Card content is 2 lines max**: the record's main name (truncate), then one line of key details or status. Pick a `:height` that fits it (usually `68`–`76`). Everything else goes in the View dialog.
> 7. **Add a one-line hint** above the list: "Swipe left on a row for actions." (Section 16.6 applies.)
> 8. **Loading and empty states** mirror desktop: `Skeleton` cards of the same height while loading, the same `Empty` component when there are no rows.

#### Selection on mobile — hidden until asked for

Row checkboxes are **hidden by default** on mobile cards; only the select-all checkbox (next to the hint) shows. It cycles through three states:

| Click | Result                                                                 |
| ----- | ---------------------------------------------------------------------- |
| 1st   | Row checkboxes appear beside every card; nothing is selected yet.      |
| 2nd   | Every row on the page is selected.                                     |
| 3rd   | The selection is cleared and the row checkboxes hide again.            |

> [!IMPORTANT]
> 1. **Use `SwipeCardList`** — it implements this via [`useSelectionCycle`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/composables/common/useSelectionCycle.ts). Pass `is-selected`, `all-selected`, `@toggle` and `@toggle-all`; never re-implement the cycle in a page.
> 2. **A selection is never hidden**: if rows are already selected (e.g. on desktop before resizing), the row checkboxes show automatically.
> 3. **Deselecting rows one by one, or clearing after a bulk action, returns to step 1's state** (checkboxes visible), so the next click selects all again.
> 4. The select-all checkbox's `aria-label` / `title` says what the next click does ("Show selection checkboxes", "Select all rows on page", "Clear selection and hide checkboxes").
> 5. Desktop tables are unchanged: their checkbox column is always visible (Section 13.1).

#### Swipe actions pattern (composable)

```ts
import { Eye, Trash2 } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'

/** Delete first (primary edge). Neither collapses the card: delete is confirmed, view is not destructive. */
function getRowSwipeActions(row: JobFairRow): SwipeAction[] {
  return [
    { id: 'delete', label: 'Delete', icon: Trash2, dismiss: false, onSelect: () => requestDelete(row) },
    { id: 'view', label: 'View', icon: Eye, dismiss: false, onSelect: () => openViewDialog(row) },
  ]
}
```

#### Use `SwipeCardList` (preferred)

[`SwipeCardList`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/components/SwipeCardList.vue) already applies every rule above: token colors, `:full-swipe="false"`, checkboxes beside the cards, hint, skeletons, and an `#empty` slot. The composable exposes `getRowCard(row): SwipeCard` (`{ title, subtitle }`) and `getRowSwipeActions(row)`; tables using `renderRowActions` get the swipe actions from `toSwipeActions()` with the same handlers.

```vue
<SwipeCardList
  class="xl:hidden"
  :items="table.getRowModel().rows"
  :item-key="(row) => row.id"
  :card="(row) => getRowCard(row.original)"
  :actions="(row) => getRowSwipeActions(row.original)"
  :loading="isLoading && rows.length === 0"
  :is-selected="(row) => row.getIsSelected()"
  :all-selected="table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')"
  @toggle="(row, value) => row.toggleSelected(value)"
  @toggle-all="(value) => table.toggleAllPageRowsSelected(value)"
>
  <template #empty>…</template>
</SwipeCardList>
```

Use `primary-tone="primary"` when the outer-edge action isn't destructive (e.g. Deploy, View). Read-only tables pass no `actions`: the cards still replace the table, without swipe.

#### Card list pattern (raw `SwipeRow`, for custom card content)

```vue
<!-- Desktop -->
<div class="hidden overflow-x-auto rounded-md border md:block">
  <Table><!-- ... --></Table>
</div>

<!-- Mobile -->
<div class="grid gap-2 xl:hidden">
  <p class="text-xs text-muted-foreground">Swipe left on a row for actions.</p>
  <div v-for="row in table.getRowModel().rows" :key="row.id" class="flex items-center gap-3">
    <Checkbox
      :model-value="row.getIsSelected()"
      aria-label="Select row"
      @update:model-value="(value) => row.toggleSelected(!!value)"
    />
    <SwipeRow
      class-name="min-w-0 flex-1"
      :label="row.original.name"
      :actions="getRowSwipeActions(row.original)"
      :full-swipe="false"
      :height="72"
      :radius="10"
      row-color="var(--card)"
      text-color="var(--card-foreground)"
      action-color="var(--destructive)"
      action-text-color="var(--background)"
      drawer-color="var(--secondary)"
      drawer-text-color="var(--secondary-foreground)"
    >
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium">{{ row.original.name }}</p>
        <p class="truncate text-xs text-muted-foreground">{{ row.original.municipality }} · {{ row.original.status }}</p>
      </div>
    </SwipeRow>
  </div>
</div>
```

> [!NOTE]
> Existing tables are converted whenever they are modified, the same as Section 13.1.

---

## 14. Toast / Notification Design

Toast notifications use the custom [`useToastAlert()`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/composables/common/useToastAlert.ts) composable, rendered by the global [`ToastAlert.vue`](file:///c:/Users/Denmark%20B.%20Rivera/OneDrive/Documents/Work/vue-agsurjobs/src/components/ToastAlert.vue) in `App.vue` via `<Teleport to="body">`.

### Rules

> [!CAUTION]
> 1. **NEVER import `sonner` or `vue-sonner` directly** in components.
> 2. **Always use** `useToastAlert()` — it wraps sonner with project-specific styling.
> 3. Toast calls: `toastAlert.success(title, description)`, `.error()`, `.info()`.

---

## 15. Styling Rules — Summary

> [!CAUTION]
> 1. **NO `<style>` blocks** in `.vue` components. All styling via Tailwind utility classes.
> 2. **NO new CSS files.** All custom styles go in `src/style.css`.
> 3. **NO inline styles** (`style="..."`) — use Tailwind classes.
> 4. **NO hardcoded colors** — use design tokens.
> 5. **Component files** use `PascalCase.vue` naming.
> 6. **Always support dark mode** via semantic tokens or `dark:` prefix.
> 7. **Chart components** use `@unovis/vue` + `@unovis/ts` — no other charting libraries.
> 8. **Map components** use `mapbox-gl` — no other mapping libraries.

---

## 16. UI/UX Design Rules — Strict Compliance

This section defines **mandatory UI/UX patterns** that all agents must follow when creating or modifying any component, dialog, page, or layout.

### 16.1 Visual Hierarchy

- **Page title** (`<h1>` or equivalent): largest, boldest text on the page. One per view.
- **Section headings**: use `font-semibold text-base` or `text-lg` — never the same weight/size as body text.
- **Body text**: `text-sm text-foreground` for primary content, `text-sm text-muted-foreground` for secondary.
- **Hint/help text**: `text-xs text-muted-foreground`.
- **Hierarchy is achieved through font size and weight** — not through adding icons, colored backgrounds, or borders to every heading.

### 16.2 Spacing & Density

| Context                  | Spacing Pattern                                    |
| ------------------------ | -------------------------------------------------- |
| Between page sections    | `space-y-6` or `gap-6`                             |
| Between cards in a grid  | `gap-4` or `gap-6`                                 |
| Inside a `Card`          | Use `CardHeader` + `CardContent` (built-in padding)|
| Between form fields      | `space-y-4` minimum                                |
| Between items in a list  | `divide-y` on the container, or `space-y-2`        |
| Inside a dialog          | `DialogHeader` → content → `DialogFooter` (no extra wrappers) |
| Inline label + value     | `flex justify-between` or `grid grid-cols-2`       |

> [!IMPORTANT]
> **Do NOT pack elements tightly.** If a section feels visually cramped, add spacing — don't add borders or backgrounds to "separate" things. Use `Separator` from shadcn-vue when a visual divider is truly needed.

### 16.3 Information Density — Progressive Disclosure

Not all information needs to be visible at once. Use installed shadcn-vue components to manage complexity:

| Scenario                                  | Use This Pattern                                                    |
| ----------------------------------------- | ------------------------------------------------------------------- |
| Long list of details (10+ fields)         | Group into `Card` sections with clear headings, or use `Accordion`  |
| Optional/advanced settings                | Hide in a `Collapsible` or `Sheet` — show a "More options" trigger  |
| Bulk actions on selected rows             | Show action bar only when `selectedIds.length > 0` (see Section 13.1) |
| Supplementary context (history, metadata) | Place in a `Sheet` (side panel) triggered by a link or button       |
| Viewing full record details               | Dedicated route page with a reusable detail component (5.1) — never a modal file, never everything inline in a list |
| Tooltips for field explanations            | Use `Tooltip` with concise text, not a paragraph                    |

### 16.4 Content Layout Patterns

**Key-value detail views** (e.g., applicant profile, deployment details):
```vue
<!-- Preferred: clean grid, no icons on labels -->
<div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
  <div>
    <span class="text-xs text-muted-foreground">Full Name</span>
    <p class="text-sm font-medium">{{ record.fullName }}</p>
  </div>
  <div>
    <span class="text-xs text-muted-foreground">Municipality</span>
    <p class="text-sm font-medium">{{ record.municipality }}</p>
  </div>
</div>
```

**Grouped sections** inside a detail view:
```vue
<!-- Use Card for visual grouping, Separator between sections -->
<Card>
  <CardHeader>
    <CardTitle class="text-base">Personal Information</CardTitle>
  </CardHeader>
  <CardContent>
    <!-- key-value grid here -->
  </CardContent>
</Card>

<Card>
  <CardHeader>
    <CardTitle class="text-base">Employment Preferences</CardTitle>
  </CardHeader>
  <CardContent>
    <!-- content -->
  </CardContent>
</Card>
```

### 16.5 Interactive Feedback & Loading States

| State                | Implementation                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------- |
| Page loading         | `Skeleton` placeholders matching the layout shape (not a spinner)                           |
| Button submitting    | Disable button + show `Loader2` (spin icon) + change label to gerund ("Saving...")          |
| Data fetching        | `Skeleton` rows in tables, `Skeleton` cards in grids                                        |
| Empty result         | `Empty` component with a clear message and optional action button                           |
| Destructive action   | `AlertDialog` with explicit consequence description — never a bare `window.confirm()`       |
| Success feedback     | `useToastAlert().success()` — brief, auto-dismissing                                        |
| Error feedback       | `useToastAlert().error()` — includes actionable message when possible                       |
| Progress (uploads)   | `Progress` bar with percentage — not just a spinner                                         |

### 16.6 Descriptions & Microcopy — Short and On-Point

Every description in the UI (page header subtitles, `CardDescription`, `DialogDescription`, `AlertDialog` text, form hints, empty states, toasts, tooltips) must be **short and on-point**. Say what the user needs to know or do, then stop.

**Default: write none.** New descriptions are checked by `.claude/hooks/check-descriptions.mjs` (see CLAUDE.md, "No redundant descriptions").

| Element                          | Limit                         | Example                                                    |
| -------------------------------- | ----------------------------- | ---------------------------------------------------------- |
| Page / card / dialog description | **None by default**; a few words if they add something new | "Built-in slides show until one is published." |
| Form hint (`FormDescription`)    | A short phrase                | "JPG, PNG or WebP, up to 5MB."                             |
| `AlertDialog` (destructive)      | 1 sentence: the consequence   | "This slide and its file will be permanently deleted."     |
| Toast description                | 1 short sentence              | "\"Job Fair 2026\" has been created."                      |
| Empty state                      | 1 sentence + optional action  | "No slides yet."                                           |
| Tooltip                          | A few words                   | "Edit slide"                                               |

**Rules:**

1. **No restating the title.** A dialog titled "Delete slide" doesn't need "You are about to delete this slide."
2. **No filler.** Drop "Here you can…", "This section allows you to…", "Please note that…", "Easily…".
3. **No explaining the obvious.** Don't describe what a clearly labelled field or button already says.
4. **No implementation details.** Users don't need to know about storage buckets, RLS, or caching.
5. **One idea per description.** If it needs two sentences, split it into a hint on the right field — or cut it.
6. **Omit when it adds nothing.** A description is optional; a missing one beats a redundant one.
7. **Use `FormDescription` sparingly.** Most fields need only a clear label and placeholder. Add a `FormDescription` only when the user would otherwise get it wrong: a format or file limit ("JPG or PNG, up to 5MB."), a non-obvious rule ("Must match your valid ID."), or a consequence ("Shown publicly on your job post."). Keep it to one short, precise phrase. Never add one just to fill space or to repeat the label.

| ❌ Too long                                                                                                                     | ✅ Short and on-point                              |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| "Here you can manage all of the content that appears in the hero carousel on the public landing page, including drafts and scheduled slides." | *(none: the page is titled "Carousel Slides")*     |
| "Please upload an image or a video that will be displayed as the background of this slide. Photos can be up to 5MB."            | "JPG, PNG, WebP (5MB) or MP4, WebM (50MB)."        |
| "Are you sure you want to delete this? This action cannot be undone and the record will be removed permanently."                | "This slide will be permanently deleted."          |

### 16.7 Common Anti-Patterns — DO NOT DO THESE

| ❌ Anti-Pattern                                      | ✅ Correct Approach                                                |
| ---------------------------------------------------- | ------------------------------------------------------------------ |
| Icon on every label, heading, and button              | Icons only where they add meaning (see Section 6)                  |
| Colored badge for every piece of metadata             | Badges for **status values only** (Approved, Pending, Rejected)    |
| Deep nesting of `div > div > div` for spacing         | Use `space-y-*`, `gap-*`, or `Card`/`Separator` for structure     |
| Custom-built modal/dialog component                   | Use shadcn `Dialog` or `AlertDialog` inline (see Section 5.1)     |
| `window.confirm()` or `window.alert()`                | Use `AlertDialog` for confirms, `useToastAlert()` for feedback     |
| A form page inside a `Card`, or one card per section  | The standard form layout (see Section 12.1)                        |
| Showing all 20+ fields in a flat list                 | Group with `Card` sections or `Accordion`, use progressive disclosure |
| Spinner for everything                                | `Skeleton` for content, `Loader2` for buttons, `Progress` for uploads |
| Hardcoded `bg-orange-500/10 text-orange-700` colors   | Define a semantic token or use existing design tokens              |
| Creating a `<style scoped>` block for one-off styling | Use Tailwind utility classes exclusively                           |
| Adding `border` + `rounded` + `shadow` to everything  | Use `Card` when elevation is needed; plain containers otherwise    |
| Avatar/initials on every list item in a dialog        | Only use Avatars in primary lists (member lists, profiles)         |
| Multi-sentence descriptions, filler, restating titles | One short, on-point sentence — or none (see Section 16.6)          |
| Sideways-scrolling `<Table>` on a phone               | Swipeable `SwipeRow` cards below `xl` (see Section 13.2)           |
| Pills on every value, count, or tag                   | Plain text; a pill only where it earns its place (see Section 16.8) |

> [!CAUTION]
> **Every UI decision must be justifiable by a UX principle from Section 1.1.** If you cannot explain which principle a visual element serves, remove it.

### 16.8 Pills — Use Sparingly

A pill is any rounded chip: a `Badge`, or a `span` with `rounded-full` plus a background or border. Too many pills make
a screen noisy and hide the ones that matter.

| ✅ Use a pill for                                     | ❌ Use plain text for                                              |
| ----------------------------------------------------- | ------------------------------------------------------------------ |
| A record's **status** (Approved, Pending, Rejected)   | Counts and numbers ("12 applicants", "3 vacancies")                |
| A filter that can be removed (with an ✕)              | Names, places, dates, categories, types                            |
| One short flag that needs attention ("New", "Expired") | Lists of skills, courses, or tags: join them with commas or `·`   |

**Rules:**

1. **At most one pill per row, card, or list item**, normally its status.
2. **No pills in headers, titles, or stat cards** to show a count or label. Write it as text.
3. **No lists of pills.** Show the first few items as text and put "+N more" or the full list in a `Tooltip` or the View dialog.
4. **Pills use status tokens** (Section 2, rule 4a). Never color a pill only to decorate.

```vue
<!-- ❌ Avoid -->
<Badge variant="secondary">Bayugan City</Badge> <Badge variant="outline">12 applicants</Badge>
<Badge v-for="skill in skills" :key="skill">{{ skill }}</Badge>

<!-- ✅ Prefer -->
<p class="text-sm text-muted-foreground">Bayugan City · 12 applicants</p>
<p class="truncate text-sm">{{ skills.join(', ') }}</p>
```

---

## 17. Taste Skills — Art Direction for Public-Facing Pages

The **taste-skill** pack ([`Leonxlnx/taste-skill`](https://github.com/Leonxlnx/taste-skill)) is installed as agent skills. These skills give art direction and catch "AI-made" generic output. They were written for marketing sites, **not** for this app's dashboards, so they are **scoped and subordinate to this document**.

### 17.1 Installation

```bash
npx skills add Leonxlnx/taste-skill
```

Skills install globally to `~/.agents/skills/` (symlinked into `~/.claude/skills/`). They are **not committed to this repo**. Each developer or agent environment must run the command above.

### 17.2 Installed Skills & When to Use Them

| Skill                     | Purpose                                                                                                   | Use In AGSURJOBS For                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `design-taste-frontend`   | tasteskill v2. Researched art directions, a strict no-slop house style, and a screenshot look-and-fix loop | Public landing page, `AuthLayout` pages (login/signup), program info pages (GIP, SPES, Job Fair promos) |
| `high-end-visual-design`  | Agency-level spacing, shadows, card structure, and motion guidance                                        | Spacing and polish ideas for public pages only. Not used for its font, icon, or navbar rules            |
| `gpt-taste`               | Layout variance, AIDA page structure, GSAP scroll motion                                                  | AIDA structure for a public landing page only. **Do not add GSAP** (see 17.4)                           |
| `brandkit`                | Brand-guidelines boards and logo system **image generation**                                              | AGSURJOBS / PESO branding visuals and presentation boards. Does not produce code                        |
| `imagegen-frontend-web`   | One design-reference **image** per page section                                                           | Mockup references before building a public page. Does not produce code                                  |

### 17.3 Scope — Where Taste Skills Do NOT Apply

> [!CAUTION]
> **Do NOT invoke taste skills for authenticated app screens.** This includes everything under `/admin`, `/app`, `/employer`, `/provincial-peso`, and `/municipal-peso`: dashboards, data tables, forms, dialogs, sheets, steppers, and sidebars. Those screens follow Sections 1–16 only. Section 1.1 ("Consistency over creativity") wins there.

### 17.4 Conflict Resolution — This Document Always Wins

When a taste skill rule conflicts with DESIGN.md or AGENTS.md, **the project rule wins**. Known conflicts:

| Taste Skill Says                                                    | AGSURJOBS Rule (Overrides)                                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Ban Lucide; use Phosphor / Remix icons                              | **Lucide only** (Section 6)                                                                |
| Use Geist / Satoshi / Clash Display / serif display fonts           | **Nunito Sans only** (Section 3)                                                           |
| Use GSAP / ScrollTrigger                                             | **`@vueuse/motion`, `tw-animate-css`, Vue `<transition>` only.** No new animation libraries |
| Hex values (`#050505`, `#FDFBF7`), raw `rgba()` shadows             | **Semantic `oklch` tokens only** (Section 2). Add new tokens to `src/style.css` if needed  |
| `style={{ backgroundImage }}` inline styles, `<style>` blocks       | **Tailwind utilities only**, no inline styles (Section 15)                                 |
| Custom pill buttons, double-bezel cards built from scratch          | **Compose shadcn-vue primitives** (`Button`, `Card`) with Tailwind classes (Section 5.1)    |
| Floating pill navbar, avoid sticky edge-to-edge headers             | App shells keep the sticky header in Section 7. Public pages may vary                      |
| React / JSX examples (`className`, `@gsap/react`)                   | Translate to **Vue 3 `<script setup lang="ts">`** and `class`                              |
| Dark-only or light-only palettes                                    | **Must work in both modes** (Section 8)                                                    |
| `scripts/assets.mjs` external images                                | Store and serve images through the project's media/storage services (see BACKEND.md). Credit sources |

### 17.5 What to Take From Them

Even within the project's constraints, these skill ideas are worth using on public pages:

- **Subject-first concepts.** Ground visuals in Agusan del Sur itself: its municipalities, its PESO programs, and real program numbers. Avoid generic "job portal" imagery.
- **No-slop checks.** Avoid centered hero + three icon cards + soft gradient defaults, meaningless eyebrow labels ("SECTION 01"), and dead cells in bento grids (use `grid-flow-dense`).
- **Hero headings limited to 2–3 lines.** Use wide containers.
- **Look-and-fix loop.** Screenshot at mobile, tablet, and desktop widths in both themes, then fix and re-check.
- **Reduced motion.** Respect `prefers-reduced-motion` for any entrance or scroll animation.
