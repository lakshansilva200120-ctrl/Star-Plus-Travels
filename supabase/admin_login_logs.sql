-- Star Plus Travel & Tourism LLC — Optional Dedicated Admin Login Audit Table
-- Note: /api/admin-login automatically uses this table if present, and seamlessly
-- falls back to an AES-256-GCM encrypted vault row in public.site_pricing when absent.

CREATE TABLE IF NOT EXISTS public.admin_login_logs (
  id TEXT PRIMARY KEY,
  admin_user TEXT NOT NULL DEFAULT 'Operations Specialist',
  ip TEXT NOT NULL DEFAULT 'Unknown',
  city TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT 'Unknown',
  lat DOUBLE PRECISION NULL,
  lng DOUBLE PRECISION NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  device_label TEXT NOT NULL DEFAULT 'Unknown Browser',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_login_logs_created_at
  ON public.admin_login_logs (created_at DESC);
