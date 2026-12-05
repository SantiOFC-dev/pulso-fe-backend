BEGIN;
CREATE TABLE IF NOT EXISTS analytics_sessions (
 visitor_id UUID PRIMARY KEY, first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(), page_path TEXT NOT NULL DEFAULT '/',
 page_title TEXT NOT NULL DEFAULT '', referrer_host TEXT NOT NULL DEFAULT '',
 device_type VARCHAR(16) NOT NULL DEFAULT 'unknown'
 CHECK(device_type IN ('mobile','tablet','desktop','unknown')),
 campaign_code VARCHAR(80), visits INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS analytics_sessions_last_seen_idx ON analytics_sessions(last_seen DESC);
CREATE TABLE IF NOT EXISTS analytics_events (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 visitor_id UUID NOT NULL REFERENCES analytics_sessions(visitor_id) ON DELETE CASCADE,
 event_type VARCHAR(32) NOT NULL, page_path TEXT NOT NULL DEFAULT '',
 page_title TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS analytics_events_created_idx ON analytics_events(created_at DESC);
CREATE TABLE IF NOT EXISTS analytics_campaigns (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 code VARCHAR(80) NOT NULL UNIQUE, label VARCHAR(120) NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO schema_migrations(version) VALUES ('002_analytics') ON CONFLICT DO NOTHING;
COMMIT;
