import { Router } from 'express';
import { pool } from '../db/pool.js';

export const systemRouter = Router();

systemRouter.get('/health', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, service: 'pulso-de-fe-api', version: 'v1', database: 'connected' });
  } catch (err) { next(err); }
});

systemRouter.get('/catalog', (_req, res) => {
  res.json({
    service: 'Pulso de Fe API',
    version: 'v1',
    resources: [
      { name: 'prayers', path: '/api/v1/prayers' },
      { name: 'testimonials', path: '/api/v1/testimonials' },
      { name: 'academies', path: '/api/v1/academies/courses' }
    ]
  });
});
