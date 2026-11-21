# Contributing

The live site deploys from `main` on Vercel's free (Hobby) plan. On that plan Vercel only
deploys commits **made by the repo owner**, so a direct push to `main` from anyone else shows
a red ✗ "Deployment was blocked". The fix is a simple branch + Pull Request flow.

## For collaborators

1. Get the latest code and make a branch for your change:
   ```bash
   git checkout main
   git pull
   git checkout -b feat/short-description
   ```
2. Commit your work, then push the branch (not `main`):
   ```bash
   git push -u origin feat/short-description
   ```
3. Open a Pull Request on GitHub into `main` and ask the owner to merge it.

Don't push straight to `main`.

## For the owner (merging)

On the Pull Request, open the merge button's dropdown and choose **Create a merge commit**,
then confirm. That merge commit is yours, so Vercel deploys it to production automatically.

Don't use "Squash and merge" or "Rebase and merge": those keep the collaborator as the commit
author and Vercel blocks the deploy again.

If a collaborator pushed to `main` by mistake, any new commit from the owner on top of it
(or the Vercel dashboard → Deployments → Redeploy) deploys it.

## Local setup

1. `npm install`
2. Ask the owner for the values in `.env.example` and put them in `.env.local`
   (never commit that file).
3. `npm run dev` → http://localhost:3000
4. Before opening a PR: `npx tsc --noEmit && npm run lint`

## Database changes

Never edit the database by hand in Supabase. Add a new numbered file in
`supabase/migrations/` (e.g. `0003_add_x.sql`). When it reaches `main`, the
"Supabase migrations" GitHub Action applies it automatically.
