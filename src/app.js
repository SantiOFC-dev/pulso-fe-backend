import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { corsOrigins, env } from './config/env.js';
import { requestId } from './middleware/request-id.js';
import { notFound, errorHandler } from './middleware/errors.js';
import { systemRouter } from './routes/system.js';
import { prayersRouter } from './routes/prayers.js';
import { testimonialsRouter } from './routes/testimonials.js';
import { academiesRouter } from './routes/academies.js';
import { analyticsRouter } from './routes/analytics.js';

export const app = express();
app.disable('x-powered-by');
if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);
app.use(requestId);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
const isTrustedOrigin = (origin) => {
  if (!origin) return true;
  if (corsOrigins.includes(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  if (/^capacitor:\/\/localhost$/i.test(origin)) return true;
  if (/^https:\/\/([a-z0-9-]+\.)?pulsodefe\.org$/i.test(origin)) return true;
  return false;
};

const isPublicReadRoute = (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') return false;
  return (
    req.path === '/' ||
    req.path === '/health' ||
    req.path === '/catalog' ||
    req.path === '/docs' ||
    req.path === '/docs.js' ||
    req.path === '/api/health' ||
    req.path === '/api/catalog' ||
    req.path === '/api/v1/docs' ||
    req.path.startsWith('/api/v1/health') ||
    req.path.startsWith('/api/v1/catalog') ||
    req.path.startsWith('/api/v1/prayers') ||
    req.path.startsWith('/api/v1/testimonials') ||
    req.path.startsWith('/api/v1/academies')
  );
};

app.use((req, res, next) => {
  const origin = req.get('Origin');
  if (isPublicReadRoute(req)) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Request-Id');
    if (req.method === 'OPTIONS') return res.status(204).end();
    return next();
  }
  if (origin && !isTrustedOrigin(origin)) {
    return res.status(403).json({ error: 'CORS_FORBIDDEN', message: 'Origen no permitido.' });
  }
  next();
});
app.use(cors({
  origin(origin, callback) { callback(null, isTrustedOrigin(origin)); },
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  maxAge: 86400
}));
app.use(express.json({ limit: '32kb', strict: true }));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  skip: (req) => req.path.startsWith('/api/v1/analytics'),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'RATE_LIMITED', message: 'Demasiadas solicitudes. Intenta más tarde.' }
}));

app.get('/', (_req, res) => res.json({ name: 'Pulso de Fe API', version: 'v1', docs: '/docs', catalog: '/api/v1/catalog' }));
app.get(['/docs', '/api/v1/docs'], (_req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>Pulso de Fe API — Documentación</title>
  <style>
    body{margin:0;background:#020617;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;line-height:1.6}
    main{max-width:860px;margin:0 auto;padding:36px 20px}
    h1{color:#fbbf24;margin:0 0 8px}
    .card{background:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:16px;margin:14px 0}
    .row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
    code{background:#020617;padding:3px 8px;border-radius:6px;color:#38bdf8;font-size:13px}
    button{background:#f59e0b;color:#020617;border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer}
    pre{background:#020617;border:1px solid #1e293b;border-radius:10px;padding:12px;overflow:auto;max-height:240px;font-size:12px;color:#a7f3d0;display:none}
    a{color:#fbbf24}
  </style>
</head>
<body>
  <main>
    <h1>Pulso de Fe API (v1)</h1>
    <p>Endpoints públicos y de consulta de <strong>api.pulsodefe.org</strong>. También puedes consultar la API abierta de contenido en <a href="https://pulsodefe.org/api/public/info" target="_blank">pulsodefe.org/api/public/info</a>.</p>
    <div id="endpoints">
      <div class="card"><div class="row"><div><code>GET /api/v1/health</code> — Estado de la API y base de datos</div><button data-url="/api/v1/health">Probar</button></div><pre></pre></div>
      <div class="card"><div class="row"><div><code>GET /api/v1/catalog</code> — Catálogo de recursos</div><button data-url="/api/v1/catalog">Probar</button></div><pre></pre></div>
      <div class="card"><div class="row"><div><code>GET /api/v1/prayers</code> — Peticiones públicas aprobadas</div><button data-url="/api/v1/prayers">Probar</button></div><pre></pre></div>
      <div class="card"><div class="row"><div><code>GET /api/v1/testimonials</code> — Testimonios aprobados</div><button data-url="/api/v1/testimonials">Probar</button></div><pre></pre></div>
      <div class="card"><div class="row"><div><code>GET /api/v1/academies/courses</code> — Cursos de academias</div><button data-url="/api/v1/academies/courses">Probar</button></div><pre></pre></div>
    </div>
  </main>
  <script src="/docs.js"></script>
</body>
</html>`);
});
app.get('/docs.js', (_req, res) => {
  res.type('application/javascript').send(`document.addEventListener('click', async function (e) {
  var btn = e.target && e.target.closest('button[data-url]');
  if (!btn) return;
  var pre = btn.closest('.card').querySelector('pre');
  pre.style.display = 'block';
  pre.textContent = 'Consultando...';
  try {
    var r = await fetch(btn.getAttribute('data-url'));
    var t = await r.text();
    try { pre.textContent = JSON.stringify(JSON.parse(t), null, 2); }
    catch (_) { pre.textContent = t; }
  } catch (err) {
    pre.textContent = 'Error: ' + err.message;
  }
});`);
});
app.use('/', systemRouter);
app.use('/api', systemRouter);
app.use('/api/v1', systemRouter);
app.use('/api/v1/prayers', prayersRouter);
app.use('/api/v1/testimonials', testimonialsRouter);
app.use('/api/v1/academies', academiesRouter);
app.use('/api/v1/analytics', analyticsRouter);
app.use(notFound);
app.use(errorHandler);
