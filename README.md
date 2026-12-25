# Huggins Iser Downey Cup

FC27 family competition tracker: 7-player round-robin league (3 pts win / 1 draw / 0 loss),
then a top-4 knockout (1st v 4th, 2nd v 3rd, final).

- Static page: `index.html` (vanilla JS, PWA)
- Shared results: `api/results.js` (Vercel serverless function) stores `results.json` on the
  `data` branch of this repo via the GitHub API. Anyone can view; only people with the password can enter scores.
- Editing needs the password in Vercel env var `EDIT_PASSWORD`; without it the site is read-only.
- Vercel env vars: `EDIT_PASSWORD`, `GITHUB_TOKEN`, `DATA_REPO` (owner/repo), `DATA_BRANCH` (default `data`).
- Pushes to `data` do not trigger deploys (see `vercel.json`).

## Local dev
```
npx vercel dev
```
