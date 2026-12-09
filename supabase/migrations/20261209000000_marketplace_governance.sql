-- Gói 3: Quản trị chợ (Tin VIP + Tin xác thực + Hạn tin 30 ngày + Báo cáo tin sai/đã bán)

-- ---------------------------------------------------------------
-- 1. Thêm cột is_vip, is_verified, expires_at vào bảng properties
-- ---------------------------------------------------------------
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS is_vip boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz DEFAULT (now() + interval '30 days');

-- Gán hạn mặc định 30 ngày cho các tin cũ chưa có expires_at
UPDATE public.properties
SET expires_at = COALESCE(created_at, now()) + interval '30 days'
WHERE expires_at IS NULL;

CREATE INDEX IF NOT EXISTS properties_vip_created_idx
  ON public.properties (is_vip DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS properties_expires_at_idx
  ON public.properties (expires_at);

-- ---------------------------------------------------------------
-- 2. Tạo bảng property_reports (Báo cáo tin sai / đã bán)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.property_reports (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at        timestamptz NOT NULL DEFAULT now(),
  listing_slug      text NOT NULL,
  listing_title     text,
  listing_type      text NOT NULL DEFAULT 'sale' CHECK (listing_type IN ('sale', 'rent')),
  reason            text NOT NULL CHECK (reason IN ('sold', 'wrong_price', 'fake_info', 'duplicate', 'other')),
  details           text,
  reporter_phone    text,
  reporter_user_id  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status            text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS property_reports_status_idx ON public.property_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS property_reports_slug_idx   ON public.property_reports (listing_slug);

ALTER TABLE public.property_reports ENABLE ROW LEVEL SECURITY;

-- Ai cũng có thể gửi báo cáo tin sai / đã bán (chỉ ở trạng thái 'open')
DROP POLICY IF EXISTS "Anyone can submit property reports" ON public.property_reports;
CREATE POLICY "Anyone can submit property reports"
  ON public.property_reports
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'open'
    AND char_length(listing_slug) > 0
    AND char_length(coalesce(details, '')) <= 1000
    AND char_length(coalesce(reporter_phone, '')) <= 20
  );

-- Chỉ Admin được xem, xử lý và xóa báo cáo
DROP POLICY IF EXISTS "Admins manage property reports" ON public.property_reports;
CREATE POLICY "Admins manage property reports"
  ON public.property_reports
  FOR ALL
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

GRANT INSERT ON public.property_reports TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.property_reports TO authenticated;

