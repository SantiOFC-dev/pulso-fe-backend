import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { validateBody } from '../middleware/validate.js';

export const testimonialsRouter = Router();
const writeLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'RATE_LIMITED', message: 'Has enviado varias solicitudes. Intenta más tarde.' } });
const schema = z.object({
  name: z.string().trim().min(2).max(100),
  city: z.string().trim().max(100).optional().default(''),
  title: z.string().trim().max(150).optional().default(''),
  message: z.string().trim().min(10).max(5000),
  publishConsent: z.literal(true)
});

testimonialsRouter.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, display_name AS name, city, title, message, created_at
       FROM testimonials WHERE status = 'approved' AND publish_consent = TRUE
       ORDER BY created_at DESC LIMIT 50`
    );
    res.json({ items: rows });
  } catch (err) { next(err); }
});

testimonialsRouter.post('/', writeLimiter, validateBody(schema), async (req, res, next) => {
  try {
    const t = req.validatedBody;
    const { rows } = await pool.query(
      `INSERT INTO testimonials (display_name, city, title, message, publish_consent, status)
       VALUES ($1,$2,$3,$4,TRUE,'pending') RETURNING id, status, created_at`,
      [t.name, t.city, t.title, t.message]
    );
    res.status(201).json({ ok: true, testimonial: rows[0], message: 'Tu testimonio fue enviado para revisión.' });
  } catch (err) { next(err); }
});
