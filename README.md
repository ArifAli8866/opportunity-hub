# Wayfind — opportunity aggregator

One feed of internships, jobs, research programs, hackathons, scholarships, courses and coding contests,
ranked against each user's resume.

**Stack:** Next.js 16 (App Router) · Supabase (Auth, Postgres, Storage) · Gemini (resume parsing + AI fit) ·
Tailwind v4 · Motion · deployable on Vercel.

## Architecture

```
src/
  proxy.ts                      Session refresh + route protection (/dashboard, /onboarding)
  app/
    page.tsx                    Landing page
    (auth)/login, signup        Email/password + Google + GitHub
    auth/callback               OAuth / email-confirm code exchange
    onboarding/                 Resume upload (Gemini autofill) OR manual setup
    dashboard/                  For you · 7 category tabs · Saved · Notifications · Profile
    api/resume/analyze          In-memory .pdf/.doc/.docx text extraction -> Gemini -> structured profile (no file saved)
    api/profile                 Save profile + recompute matches + notifications
    api/opportunities/[id]/insight   Gemini "how well do I fit" (cached, 5/day on free plan)
    api/sync                    Cron: fetch all sources -> upsert -> rematch every user
  lib/
    sources/                    One fetcher per platform (add new ones in sources/index.ts)
    matching.ts                 0–100 score: skills, categories, location/remote, deadline, level
    sync.ts                     Ingestion + per-user match/notification refresh
    gemini.ts                   Resume + insight prompts with JSON schemas
supabase/migrations/0001_init.sql   Tables, RLS, profile trigger, private "resumes" bucket
```

### Data sources

Every scraper goes through `src/lib/sources/polite.ts`: it identifies itself as `WayfindBot`,
reads robots.txt before crawling (and honours Crawl-delay), waits at least 2 s between requests
to a host, and stops on bot protection instead of trying to get around it. Sites whose terms
forbid scraping (LinkedIn, LeetCode, CodeChef, Coursera, Rozee.pk, …) are never fetched.

| Category | Source | How |
| --- | --- | --- |
| Jobs / Internships / Research roles | Remotive, Arbeitnow | Official public APIs (titles classified into intern/research/job) |
| Hackathons | Devpost | Public listing JSON; global + Pakistan in-person (location verified, junk titles dropped) |
| Hackathons | MLH | Season page (Inertia JSON); university hackathons |
| Hackathons | Unstop | `/api/public/*` (allowed by robots); only listings in Pakistan or that state worldwide eligibility |
| Events / Hackathons | Google Developer Groups | Chapter sitemap → 7 Pakistani city chapters + GDG on Campus at Pakistani universities (Crawl-delay 2) |
| Coding contests | Codeforces | Official API |
| Coding contests | LeetCode, CodeChef, AtCoder | Official CLIST API (needs `CLIST_USERNAME` / `CLIST_API_KEY`) |
| Coding contests | Kaggle | Official API (needs `KAGGLE_API_TOKEN`, or legacy `KAGGLE_USERNAME` / `KAGGLE_KEY`) |
| Courses | Microsoft Learn | Official Catalog API (free learning paths) |
| Scholarships, research, courses, events | Curated list in `src/lib/sources/curated.ts` | Hand-checked official pages (HEC, Chevening, Commonwealth, PIAIC, NAVTTC, ICPC Asia Topi, SOFTEC, …); every link checked |

## Setup

1. **Supabase project** → SQL editor → run `supabase/migrations/0001_init.sql`.
2. **Auth providers** (Supabase → Authentication → Providers):
   - Google: create an OAuth client in Google Cloud Console, redirect URI `https://<project>.supabase.co/auth/v1/callback`.
   - GitHub: GitHub → Settings → Developer settings → OAuth Apps, same callback URL.
   - Authentication → URL Configuration: Site URL `http://localhost:3000`, add redirect
     `http://localhost:3000/auth/callback` (and your Vercel URL later).
3. `cp .env.example .env.local` and fill in the keys.
4. `npm install && npm run dev`
5. Load opportunities once:
   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/sync
   ```
   On Vercel, `vercel.json` runs this daily at 06:00 UTC (set `CRON_SECRET` in project env vars).

## Later

- Email alerts: `notifications.emailed_at` and `profiles.email_notifications` are already in the schema; add a
  cron that sends unsent notifications (e.g. Resend) and stamps `emailed_at`.
- Pro billing: `profiles.plan` is read-only to users via RLS; flip it from a payment webhook.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md): work on a branch, open a Pull Request, and the owner merges it with **Create a merge commit** so Vercel deploys it.
