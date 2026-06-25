# Epicon Resource Dashboard

A self-contained Node.js web application — no npm install required.

## Start the server

```bash
node server.js
```

Then open http://localhost:3000 in your browser.

## What's included

### Dashboard (/)
- KPI strip: headcount, FY billable days, clients, projects, bench count
- Monthly billable utilisation % trend vs 80% target
- Division utilisation stacked bar chart
- Top 12 clients by billable days
- Time category donut (billable / non-billable / leave / training)

### Employee utilisation
- All 161 employees with billable % for last 8 weeks
- Filter by division, status (bench / low / on track / high), or name search

### Project register
- All projects submitted via the intake form
- Delete individual entries

### Form: New project
- Capture project name, code, client, category, booking type
- Timeline, scope notes, division/squad/sub-team

### Form: Resource allocation
- Link to an existing project (auto-prefills)
- Add multiple resources with role, capability, allocation %, individual dates
- Live FTE/duration/projected days calculation

### Form: Change request
- Link to an existing project (loads current state)
- Change type, priority, description
- Before/after timeline comparison
- Impact assessment and approval tracking

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/dashboard | Dashboard data from EPICON spreadsheet |
| GET | /api/projects | All saved projects |
| POST | /api/projects | Create new project |
| PUT | /api/projects/:id | Update project |
| DELETE | /api/projects/:id | Delete project |
| GET | /api/allocations | All allocation records |
| POST | /api/allocations | Save allocation or change request |
| DELETE | /api/allocations/:id | Delete allocation |
| GET | /api/export/csv | Download all allocations as CSV |

## Files

- `server.js` — Node.js HTTP server (zero dependencies)
- `dash_data.json` — pre-processed spreadsheet data
- `projects_store.json` — writable store for new entries (auto-created)
- `public/index.html` — single-page frontend

## Production deployment

For Azure App Service or internal server:
- Set PORT environment variable (defaults to 3000)
- Add Azure AD middleware before the route handlers
- Replace file-based store with a proper database connection
