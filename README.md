# GridWatch GH - Frontend

## Project Overview
GridWatch GH is a community power outage log for Ghana. This repo is the **frontend** (plain HTML, CSS and JavaScript, no build step). Users register, set their neighborhood and backup power setup, post live power status reports, confirm each other's reports, browse safety tips and read official advisories. Admins moderate reports and publish advisories from an admin dashboard.

Backend repo: `<BACKEND_REPO_LINK>`

## Deployment Links
| Part | Platform | Link |
|---|---|---|
| Frontend | GitHub Pages | `https://<heisjoel>.github.io/gridwatch-gh-frontend/` |
| Backend | Render | `https://gridwatch-gh-backend-xvzx.onrender.com` |

## Login Details
| Role | Email | Password |
|---|---|---|
| Regular user | testuser@example.com | password123 |
| Admin | admin@gridwatch.gh | Admin123! |

## Feature Checklist
- [x] Registration and login
- [x] Profile with city, neighborhood and backup setup; edit profile
- [x] Post power status reports (area, status, duration, notes, timestamp)
- [x] Search and filter by area, status, recency and keyword
- [x] Confirm reports from other users
- [x] Area summary of recent reports
- [x] Safety & energy-saving tips with topic filter, search and bookmarks
- [x] Official advisories page
- [x] Admin dashboard: metrics, verify/remove reports, publish/edit/delete advisories, add tips
- [x] Responsive layout, keyboard accessible, light and dark mode

## Installation Instructions (run locally)
1. Start the backend first (see the backend README) so it runs at `http://localhost:3000`.
2. Open `config.js` and confirm `window.API_URL = 'http://localhost:3000/api'`.
3. Serve this folder with any static server, for example:
   ```bash
   npx serve -l 5500 .
   ```
   or use the VS Code "Live Server" extension, then open `http://localhost:5500`.
   Set `CORS_ORIGIN` in the backend `.env` to that same origin (for example `http://localhost:5500`).

## Deploying on GitHub Pages
1. In `config.js`, change `API_URL` to `https://<your-service>.onrender.com/api`.
2. Push to GitHub, then go to **Settings > Pages**, choose the `main` branch and `/ (root)`.
3. Put the Pages origin (for example `https://username.github.io`) into `CORS_ORIGIN` on Render.

## AI Accountability & Attribution Log
> **Fill this in honestly before you submit.** Replace the template rows with what you really did.

| AI tool | Task | What I modified or verified myself |
|---|---|---|
| Claude | Scaffolded the single-page app and CSS | _e.g. tested every form, changed ..._ |

**Personal reflection (2-3 sentences, in your own words):**
_Describe one bug or design choice you resolved yourself._
