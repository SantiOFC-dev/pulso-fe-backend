import { Router } from 'express';
import { pool } from '../db/pool.js';

export const academiesRouter = Router();
academiesRouter.get('/courses', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, slug, title, summary, cover_image, published_at
       FROM academy_courses WHERE status = 'published'
       ORDER BY published_at DESC NULLS LAST, id DESC`
    );
    res.json({ items: rows });
  } catch (err) { next(err); }
});
