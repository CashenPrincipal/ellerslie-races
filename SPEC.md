# Ellerslie Boxing Day Races — GitHub Pages Site Spec

## Goal
A mobile-friendly GitHub Pages site for the Ellerslie Boxing Day races.
Internal test. No login required.

## Repo
- Owner: CashenPrincipal
- Repo name: ellerslie-races
- Branch: main
- Pages URL: https://cashenprincipal.github.io/ellerslie-races

## Pages / Sections

### 1. Race Schedule
- List of races for Boxing Day at Ellerslie
- Race number, name, distance, start time
- Source: TAB NZ public race data or mock JSON

### 2. Fields (Runners)
- Per race: horse name, barrier, jockey, trainer, weight
- Tap a race to expand its field

### 3. Odds
- Current win/place odds per runner
- Last updated timestamp
- Refresh button to re-fetch

### 4. Past Performance
- Last 5 runs per horse: date, track, distance, finish position, margin
- Expandable per horse

### 5. News & Tips
- Static or scraped tips section
- Link out to TAB NZ / NZ Racing Board for live news

## Data Sources
- **Primary**: TAB NZ API (https://www.tab.co.nz/api/)
  - Requires API key for some endpoints
  - Public endpoints available for race fields and results
- **Fallback / Test**: Local mock JSON files in `/data/`

## Tech Stack
- Pure HTML + CSS + vanilla JS (no build step)
- GitHub Pages (static hosting)
- Fetch API for data calls
- Mobile-first responsive layout

## File Structure
```
ellerslie-races/
├── index.html          # Main page
├── css/
│   └── style.css       # Mobile-first styles
├── js/
│   └── app.js          # Data fetch + render logic
├── data/
│   ├── races.json      # Mock race schedule
│   ├── fields.json     # Mock runner fields
│   └── odds.json       # Mock odds
└── SPEC.md             # This file
```

## Mobile UX
- Large tap targets (min 44px)
- Tab bar: Schedule | Fields | Odds | Form | News
- Works in Safari iOS and Chrome Android
- No install required — open URL in browser

## Phase 1 (this build)
- Static mock data
- Full page layout and navigation
- Working odds refresh (from mock)
- Past performance expandable cards

## Phase 2 (future)
- Wire up live TAB NZ API
- Auto-refresh odds every 60s
- Push notifications for scratches
