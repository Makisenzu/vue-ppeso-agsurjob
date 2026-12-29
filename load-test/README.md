# Load test

Pretends many people use AGSURJOBS at the same time and shows when it slows down. It runs only on a separate Supabase **test** project with made-up people. It stops if the settings point to the real project.

## Once

1. Install [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/), then run `npm install` in this folder.
2. Create a new, empty Supabase project, in the same region as the real one.
3. Copy `.env.example` to `.env` and fill it in with the **test** project's values.
4. `npm run copy-structure` copies the real database's tables, functions and access rules, and its reference lists (skills, courses, barangays). It only reads, and copies no records about people.
5. `npm run setup` builds the test project and adds 10,000 made-up jobseekers.

## Each test

- `npm run try`: 5 users for about a minute, one per role. Run this first.
- `npm run full`: 20, 50, 100, 200, then 300 users, about 10 minutes.

The result is also saved in `.data/last-result.txt`. "Comfortable" means 95 of 100 pages open within 2 seconds and fewer than 1% fail.

After a new migration, run `copy-structure` again and `setup` on a new empty project.

## What it doesn't test

- How fast the app draws on a slow phone.
- File uploads, sign-up emails, the live notification connections and Edge Functions.
- The home page's pictures and the website's own hosting.
- Above a few hundred users, this computer's internet can be the limit instead of Supabase.
