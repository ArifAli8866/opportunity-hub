# Wayfind

All the internships, jobs, hackathons, scholarships, research programs, courses and coding contests in one feed, ranked against your resume.

**Live:** https://opportunity-hub-taupe.vercel.app

## Features

- **Resume matching.** Upload a resume and every listing gets a 0–100 fit score.
- **AI fit insight.** Gemini explains why a listing suits you and what's missing.
- **One feed, 7 categories.** Listings come from official APIs and hand-checked pages, refreshed several times a day.
- **Alerts.** In-app notifications for new strong matches.
- **Quick actions.** Save a listing, add it to your calendar (Google or .ics), or share it.
- **Installable.** Works as an app on phones (PWA).

## Stack

Next.js 16 · Supabase (Auth, Postgres, Storage) · Gemini · Tailwind v4 · Motion · Vercel

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in Supabase + Gemini keys
npm run dev
```

Then open http://localhost:3000. To run without a real Supabase project, see [LOCAL_SETUP.md](LOCAL_SETUP.md).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm test` | Unit tests |
| `npm run lint` | Lint |

## Project structure

```
src/app/          Pages and API routes (landing, auth, onboarding, dashboard, api/*)
src/lib/          Matching, sync, Gemini, sources/ (one fetcher per platform)
src/components/   UI
supabase/         SQL migrations
```

## Data sources

Wayfind only uses official APIs and pages that allow crawling. The crawler respects `robots.txt` and rate limits. It never fetches sites whose terms forbid scraping.

## Deploying

Every push to `main` deploys to production through GitHub Actions. Pull requests get a preview link. Database migrations in `supabase/migrations` are applied the same way.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
