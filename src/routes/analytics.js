import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db/pool.js';
export const analyticsRouter = Router();

const eventsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false
});

const eventSchema=z.object({visitorId:z.string().uuid(),eventType:z.literal('page_view'),
 pagePath:z.string().trim().min(1).max(500),pageTitle:z.string().trim().max(200).optional().default(''),
 referrerHost:z.string().trim().max(150).optional().default(''),
 deviceType:z.enum(['mobile','tablet','desktop','unknown']).optional().default('unknown'),
 campaignCode:z.string().trim().max(80).nullable().optional()});
function admin(req,res,next){
 const expected=process.env.RADAR_ADMIN_TOKEN||'';
 const supplied=(req.get('Authorization')||'').replace(/^Bearer\s+/i,'');
 const a=Buffer.from(expected),b=Buffer.from(supplied);
 if(!expected||!supplied||a.length!==b.length||!timingSafeEqual(a,b))
  return res.status(401).json({error:'UNAUTHORIZED'});
 next();
}
analyticsRouter.post('/events',eventsLimiter,async(req,res,next)=>{try{
 const p=eventSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:'INVALID_EVENT'});
 const e=p.data,c=await pool.connect();try{await c.query('BEGIN');
 const old=await c.query('SELECT visitor_id FROM analytics_sessions WHERE visitor_id=$1 FOR UPDATE',[e.visitorId]);
 if(old.rowCount) await c.query(`UPDATE analytics_sessions SET last_seen=NOW(),page_path=$2,page_title=$3,
 referrer_host=CASE WHEN $4='' THEN referrer_host ELSE $4 END,device_type=$5,
 campaign_code=COALESCE($6,campaign_code),visits=visits+1 WHERE visitor_id=$1`,
 [e.visitorId,e.pagePath,e.pageTitle,e.referrerHost,e.deviceType,e.campaignCode||null]);
 else await c.query(`INSERT INTO analytics_sessions(visitor_id,page_path,page_title,referrer_host,device_type,campaign_code)
 VALUES($1,$2,$3,$4,$5,$6)`,[e.visitorId,e.pagePath,e.pageTitle,e.referrerHost,e.deviceType,e.campaignCode||null]);
 await c.query('INSERT INTO analytics_events(visitor_id,event_type,page_path,page_title) VALUES($1,$2,$3,$4)',
 [e.visitorId,e.eventType,e.pagePath,e.pageTitle]);await c.query('COMMIT');
 }catch(err){await c.query('ROLLBACK');throw err}finally{c.release()}
 res.status(202).json({ok:true});
 }catch(err){next(err)}});
analyticsRouter.get('/overview',adminLimiter,admin,async(_q,r,n)=>{try{const {rows}=await pool.query(`
 SELECT (SELECT COUNT(*)::int FROM analytics_sessions WHERE last_seen>NOW()-INTERVAL '5 minutes') active_now,
 (SELECT COUNT(*)::int FROM analytics_events WHERE created_at>=CURRENT_DATE) events_today,
 (SELECT COUNT(DISTINCT visitor_id)::int FROM analytics_events WHERE created_at>=CURRENT_DATE) visitors_today,
 (SELECT COUNT(*)::int FROM analytics_sessions WHERE last_seen>NOW()-INTERVAL '5 minutes' AND device_type='mobile') mobile_now`);
 r.json(rows[0])}catch(e){n(e)}});
analyticsRouter.get('/visitors',adminLimiter,admin,async(_q,r,n)=>{try{const {rows}=await pool.query(`
 SELECT visitor_id,last_seen,page_path,page_title,referrer_host,device_type,campaign_code,visits
 FROM analytics_sessions WHERE last_seen>NOW()-INTERVAL '30 minutes' ORDER BY last_seen DESC LIMIT 100`);
 r.json({items:rows})}catch(e){n(e)}});
analyticsRouter.get('/activity',adminLimiter,admin,async(_q,r,n)=>{try{const {rows}=await pool.query(`
 SELECT e.id,e.page_path,e.page_title,e.created_at,s.device_type,s.campaign_code
 FROM analytics_events e JOIN analytics_sessions s USING(visitor_id)
 ORDER BY e.created_at DESC LIMIT 100`);r.json({items:rows})}catch(e){n(e)}});
const campaign=z.object({code:z.string().trim().regex(/^[a-zA-Z0-9_-]{2,80}$/),label:z.string().trim().min(2).max(120)});
analyticsRouter.get('/campaigns',adminLimiter,admin,async(_q,r,n)=>{try{const {rows}=await pool.query(`
 SELECT c.id,c.code,c.label,c.created_at,COUNT(s.visitor_id)::int visitors
 FROM analytics_campaigns c LEFT JOIN analytics_sessions s ON s.campaign_code=c.code
 GROUP BY c.id ORDER BY c.created_at DESC`);r.json({items:rows})}catch(e){n(e)}});
analyticsRouter.post('/campaigns',adminLimiter,admin,async(q,r,n)=>{try{const p=campaign.safeParse(q.body);
 if(!p.success)return r.status(400).json({error:'INVALID_CAMPAIGN'});
 const {rows}=await pool.query(`INSERT INTO analytics_campaigns(code,label) VALUES($1,$2)
 ON CONFLICT(code) DO UPDATE SET label=EXCLUDED.label RETURNING id,code,label,created_at`,[p.data.code,p.data.label]);
 r.status(201).json({campaign:rows[0]})}catch(e){n(e)}});
analyticsRouter.delete('/campaigns/:id',adminLimiter,admin,async(q,r,n)=>{try{
 const id=Number(q.params.id);
 if(!Number.isInteger(id)||id<=0)return r.status(400).json({error:'INVALID_ID'});
 const {rowCount}=await pool.query('DELETE FROM analytics_campaigns WHERE id=$1',[id]);
 if(!rowCount)return r.status(404).json({error:'NOT_FOUND'});
 r.json({ok:true,deleted:id})}catch(e){n(e)}});
analyticsRouter.get('/stats',adminLimiter,admin,async(_q,r,n)=>{try{
 const [pagesRes,refRes,dailyRes]=await Promise.all([
  pool.query(`SELECT page_path, COUNT(*)::int AS views, COUNT(DISTINCT visitor_id)::int AS visitors
   FROM analytics_events
   WHERE created_at >= (CURRENT_DATE - INTERVAL '6 days')
   GROUP BY page_path ORDER BY views DESC, visitors DESC LIMIT 10`),
  pool.query(`SELECT COALESCE(NULLIF(referrer_host,''),'Directo') AS source,
   COUNT(*)::int AS sessions, COALESCE(SUM(visits),0)::int AS visits
   FROM analytics_sessions
   WHERE last_seen >= (CURRENT_DATE - INTERVAL '6 days')
   GROUP BY source ORDER BY sessions DESC, visits DESC LIMIT 10`),
  pool.query(`WITH days AS (
    SELECT generate_series(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, INTERVAL '1 day')::date AS day
   )
   SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
    COUNT(e.id)::int AS events,
    COUNT(DISTINCT e.visitor_id)::int AS visitors
   FROM days d
   LEFT JOIN analytics_events e
    ON (e.created_at AT TIME ZONE 'America/Costa_Rica')::date = d.day
   GROUP BY d.day ORDER BY d.day ASC`)
 ]);
 r.json({top_pages:pagesRes.rows,top_referrers:refRes.rows,daily:dailyRes.rows});
}catch(e){n(e)}});
