-- Star Plus Travel & Tourism LLC — Optional Dedicated Admin Login Audit Table
-- Note: /api/admin-login and /api/security-auth automatically use this table if present,
-- and seamlessly fall back to an AES-256-GCM encrypted vault row in public.site_pricing when absent.

CREATE TABLE IF NOT EXISTS public.admin_login_logs (
  id TEXT PRIMARY KEY,
  admin_user TEXT NOT NULL DEFAULT 'Operations Specialist',
  ip TEXT NOT NULL DEFAULT 'Unknown',
  city TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT 'Unknown',
  location TEXT NOT NULL DEFAULT 'Unknown',
  lat DOUBLE PRECISION NULL,
  lng DOUBLE PRECISION NULL,
  location_source TEXT NOT NULL DEFAULT 'ip',
  user_agent TEXT NOT NULL DEFAULT '',
  device_label TEXT NOT NULL DEFAULT 'Unknown Browser',
  device_id TEXT NOT NULL DEFAULT 'Unknown',
  screen TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_login_logs
  ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT 'Unknown';

ALTER TABLE public.admin_login_logs
  ADD COLUMN IF NOT EXISTS location_source TEXT NOT NULL DEFAULT 'ip';

ALTER TABLE public.admin_login_logs
  ADD COLUMN IF NOT EXISTS device_id TEXT NOT NULL DEFAULT 'Unknown';

ALTER TABLE public.admin_login_logs
  ADD COLUMN IF NOT EXISTS screen TEXT NOT NULL DEFAULT '';

ALTER TABLE public.admin_login_logs
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.admin_login_logs
  ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_admin_login_logs_created_at
  ON public.admin_login_logs (created_at DESC);
