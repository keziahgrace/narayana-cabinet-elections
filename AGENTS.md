# AGENTS.md — Narayana Techno Schools Cabinet Elections 2026–27

## Project Overview

Pure static site (HTML/CSS/JS) deployed on Netlify. All persistent data lives in an external Google Sheet accessed via a Google Apps Script Web App. No Node.js server, no build process, no npm dependencies in the deployed output.

## Directory Structure

```
/
├── index.html          Student voting portal
├── admin.html          Admin dashboard (password-gated)
├── results.html        Results landing page (password-gated, display-focused)
├── style.css           Single shared stylesheet (all pages)
├── app.js              Student voting logic
├── admin.js            Admin dashboard logic
├── results.js          Results landing page logic
├── candidates.json     Branch + position + candidate configuration
├── assets/
│   └── narayana-logo.jpeg  School logo (used in all page headers)
├── Code.gs             Google Apps Script backend (NOT deployed to Netlify)
├── netlify.toml        Netlify headers config
├── README.md           Human setup guide
└── AGENTS.md           This file
```

## Key Architecture Decisions

### No Backend on Netlify
The site is 100% static. All data operations go directly to Google Apps Script via CORS-compatible GET requests. This avoids Netlify Functions billing and keeps the stack simple for school IT staff to maintain.

### All API Calls as GET Requests
Google Apps Script's CORS handling for POST requests is unreliable across browsers. All state-changing operations (vote submission, lock/unlock, reset) use GET requests with URL parameters. This is an intentional trade-off for reliability.

### Admission Number Deduplication
Duplicate vote prevention is enforced **server-side** in the Apps Script (`handleVote` performs a full linear scan). The client-side check (`handleCheckVote`) is a pre-check UX optimisation, not a security guarantee. Both checks must pass for a vote to be recorded.

### Candidate Name Resolution
`candidates.json` stores only the branch list and position list. Candidate names default to `[BranchName] A/B/C/D` at runtime in `app.js`. Schools override specific branch+position combinations in the `customCandidates` object without touching JavaScript.

### Admin Authentication
Password is stored in the Google Sheet's `Config` tab (not in frontend code). The admin password is sent as a URL parameter to the Apps Script on every admin API call. It is never stored client-side beyond `adminState.adminPassword` in memory.

## Coding Conventions

- **No framework** — plain DOM manipulation throughout
- **No comments on obvious code** — only non-obvious constraints are commented
- **CSS custom properties** — all design tokens in `:root` in `style.css`
- **`escapeHtml` / `escHtml`** — all user-supplied data rendered via these before inserting into DOM
- **`setButtonLoading(btn, bool)`** — shared pattern for all async button states

## Design Tokens

```css
--navy: #1D3557       /* Primary brand colour */
--orange: #E76F24     /* CTA / accent colour */
--bg: #F4F6FB         /* Page background */
--font-display: 'DM Serif Display'
--font-body: 'Outfit'
```

## Google Apps Script API

All endpoints are `GET` against the deployed Web App URL:

| Endpoint | Auth | Description |
|----------|------|-------------|
| `?action=getStatus` | None | Check if voting is locked |
| `?action=checkVote&admissionNo=X` | None | Duplicate vote check |
| `?action=vote&name=...` | None | Submit a vote |
| `?action=getStats&pwd=X` | Admin password | Dashboard statistics |
| `?action=getResults&pwd=X` | Admin password | Full vote records |
| `?action=lock&pwd=X` | Admin password | Lock voting |
| `?action=unlock&pwd=X` | Admin password | Unlock voting |
| `?action=reset&pwd=X` | Admin password | Delete all votes |

## Extending the Project

**Add a branch**: append to `branches` array in `candidates.json`

**Add a position**: append to `positions` array in `candidates.json` AND add corresponding parameter handling in `handleVote()` in `Code.gs` AND in the `params` object in `app.js` `handleSubmitVote()`

**Custom candidate names**: add to `customCandidates` in `candidates.json`

**Change admin password**: update the `adminPassword` row in the Google Sheet Config tab (no redeployment needed)

## Demo Mode

If `SCRIPT_URL` still contains `YOUR_SCRIPT_ID_HERE`, the app enters demo mode:
- Voting page accepts submissions without contacting Google Sheets
- Admin dashboard logs in with password `admin`
- No data is actually persisted

This allows UI testing before the Google Apps Script is deployed.
