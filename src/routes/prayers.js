import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { validateBody } from '../middleware/validate.js';

export const prayersRouter = Router();
const writeLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'RATE_LIMITED', message: 'Has enviado varias solicitudes. Intenta más tarde.' } });
const prayerSchema = z.object({
  name: z.string().trim().max(100).optional().default('Un hermano/a en la fe'),
  city: z.string().trim().max(100).optional().default(''),
  reason: z.string().trim().max(80).optional().default('General'),
  message: z.string().trim().min(5).max(5000),
  publishConsent: z.boolean().optional().default(false)
});

prayersRouter.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
    const { rows } = await pool.query(
      `SELECT id, display_name AS name, city, reason, message, created_at
       FROM prayers WHERE publish_consent = TRUE AND status = 'approved'
       ORDER BY created_at DESC LIMIT $1`, [limit]
    );
    res.json({ items: rows, limit });
  } catch (err) { next(err); }
});

prayersRouter.post('/', writeLimiter, validateBody(prayerSchema), async (req, res, next) => {
  try {
    const p = req.validatedBody;
    const { rows } = await pool.query(
      `INSERT INTO prayers (display_name, city, reason, message, publish_consent, status)
       VALUES ($1,$2,$3,$4,$5,'received')
       RETURNING id, status, created_at`,
      [p.name, p.city, p.reason, p.message, p.publishConsent]
    );
    res.status(201).json({ ok: true, prayer: rows[0], message: 'Tu petición fue recibida.' });
  } catch (err) { next(err); }
});
