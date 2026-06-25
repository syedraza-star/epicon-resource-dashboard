const http = require('http');
const fs   = require('fs');
const path = require('path');
const url  = require('url');

const PORT       = process.env.PORT || 3000;
const DASH_DATA  = path.join(__dirname, 'dash_data.json');
const STORE_FILE = path.join(__dirname, 'projects_store.json');
const PUBLIC_DIR = path.join(__dirname);

function readStore() {
  try { return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')); }
  catch(e) { return { projects: [], allocations: [] }; }
}
function writeStore(data) {
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2));
}

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript',
  '.css': 'text/css', '.json': 'application/json',
  '.ico': 'image/x-icon'
};

// Headers that allow embedding in Notion, Teams, SharePoint, iframes
const EMBED_HEADERS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'X-Frame-Options':              'ALLOWALL',
  'Content-Security-Policy':      "frame-ancestors *"
};

function json(res, data, status=200) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...EMBED_HEADERS });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch(e) { reject(e); }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const parsed   = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const method   = req.method;

  // CORS preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, EMBED_HEADERS);
    return res.end();
  }

  // ── API ROUTES ──────────────────────────────────────────────

  if (pathname === '/api/dashboard' && method === 'GET') {
    const dashData = JSON.parse(fs.readFileSync(DASH_DATA, 'utf8'));
    const store    = readStore();
    dashData.summary.custom_projects = store.projects.length;
    return json(res, dashData);
  }

  if (pathname === '/api/projects' && method === 'GET') {
    return json(res, readStore().projects);
  }

  if (pathname === '/api/projects' && method === 'POST') {
    try {
      const body  = await parseBody(req);
      const store = readStore();
      body.id        = Date.now().toString();
      body.createdAt = new Date().toISOString();
      body.status    = body.status || 'active';
      store.projects.push(body);
      writeStore(store);
      return json(res, { success: true, project: body }, 201);
    } catch(e) { return json(res, { error: 'Invalid JSON' }, 400); }
  }

  if (pathname.startsWith('/api/projects/') && method === 'PUT') {
    const id = pathname.split('/')[3];
    try {
      const body  = await parseBody(req);
      const store = readStore();
      const idx   = store.projects.findIndex(p => p.id === id);
      if (idx === -1) return json(res, { error: 'Not found' }, 404);
      store.projects[idx] = { ...store.projects[idx], ...body, id };
      writeStore(store);
      return json(res, { success: true, project: store.projects[idx] });
    } catch(e) { return json(res, { error: 'Invalid JSON' }, 400); }
  }

  if (pathname.startsWith('/api/projects/') && method === 'DELETE') {
    const id    = pathname.split('/')[3];
    const store = readStore();
    store.projects = store.projects.filter(p => p.id !== id);
    writeStore(store);
    return json(res, { success: true });
  }

  if (pathname === '/api/allocations' && method === 'GET') {
    return json(res, readStore().allocations);
  }

  if (pathname === '/api/allocations' && method === 'POST') {
    try {
      const body  = await parseBody(req);
      const store = readStore();
      body.id        = Date.now().toString();
      body.createdAt = new Date().toISOString();
      store.allocations.push(body);
      writeStore(store);
      return json(res, { success: true, allocation: body }, 201);
    } catch(e) { return json(res, { error: 'Invalid JSON' }, 400); }
  }

  if (pathname.startsWith('/api/allocations/') && method === 'DELETE') {
    const id    = pathname.split('/')[3];
    const store = readStore();
    store.allocations = store.allocations.filter(a => a.id !== id);
    writeStore(store);
    return json(res, { success: true });
  }

  if (pathname === '/api/export/csv' && method === 'GET') {
    const store   = readStore();
    const headers = [
      'Employee','Division','Squad','Position','Primary Capability',
      'Client','Jira Code','Project Name','Category','Booking Type',
      'Start Date','End Date','Days Total','Days ETC','Allocation %','Created At'
    ];
    const rows = [headers];
    store.allocations.forEach(a => {
      (a.resources || []).forEach(r => {
        rows.push([
          r.employee, a.division, a.squad, r.role, r.capability,
          a.client, a.code, a.name, a.category, a.bookingType,
          a.startDate, a.endDate, a.daysTotal, a.daysETC,
          r.allocationPct + '%', a.createdAt
        ]);
      });
    });
    const csv = rows.map(r => r.map(c => '"'+(String(c||'').replace(/"/g,'""'))+'"').join(',')).join('\n');
    res.writeHead(200, {
      'Content-Type':        'text/csv',
      'Content-Disposition': 'attachment; filename="epicon_allocations.csv"',
      ...EMBED_HEADERS
    });
    return res.end(csv);
  }

  // ── STATIC FILES ────────────────────────────────────────────
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(PUBLIC_DIR, filePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext  = path.extname(filePath);
    const mime = MIME[ext] || 'text/plain';
    res.writeHead(200, { 'Content-Type': mime, ...EMBED_HEADERS });
    return res.end(fs.readFileSync(filePath));
  }

  // SPA fallback
  const indexPath = path.join(PUBLIC_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.writeHead(200, { 'Content-Type': 'text/html', ...EMBED_HEADERS });
    return res.end(fs.readFileSync(indexPath));
  }

  json(res, { error: 'Not found' }, 404);
});

server.listen(PORT, () => {
  console.log(`Epicon Resource Dashboard running at http://localhost:${PORT}`);
});
