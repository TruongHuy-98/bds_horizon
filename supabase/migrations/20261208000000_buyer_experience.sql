-- Gói 2: Trải nghiệm khách mua
-- 1) saved_properties: tin yêu thích của thành viên đã đăng nhập
-- 2) property_leads:  yêu cầu đặt lịch xem nhà / gọi lại tư vấn của khách (kể cả khách chưa đăng nhập)

-- Hàm kiểm tra admin (SECURITY DEFINER để dùng trong RLS mà không bị đệ quy)
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin_user() TO anon, authenticated;

-- ---------------------------------------------------------------
-- saved_properties
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_properties (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_slug  text NOT NULL,
  listing_type  text NOT NULL DEFAULT 'sale' CHECK (listing_type IN ('sale', 'rent')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_slug)
);

CREATE INDEX IF NOT EXISTS saved_properties_user_idx ON public.saved_properties (user_id);

ALTER TABLE public.saved_properties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own saved properties" ON public.saved_properties;
CREATE POLICY "Users manage own saved properties"
  ON public.saved_properties
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_properties TO authenticated;

-- ---------------------------------------------------------------
-- property_leads
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.property_leads (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  listing_slug    text NOT NULL,
  listing_title   text,
  listing_type    text NOT NULL DEFAULT 'sale' CHECK (listing_type IN ('sale', 'rent')),
  lead_type       text NOT NULL DEFAULT 'callback' CHECK (lead_type IN ('viewing', 'callback')),
  name            text,
  phone           text NOT NULL,
  preferred_date  date,
  preferred_slot  text,
  note            text,
  status          text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  user_id         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  owner_id        uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS property_leads_created_idx ON public.property_leads (created_at DESC);
CREATE INDEX IF NOT EXISTS property_leads_owner_idx   ON public.property_leads (owner_id);
CREATE INDEX IF NOT EXISTS property_leads_status_idx  ON public.property_leads (status);

ALTER TABLE public.property_leads ENABLE ROW LEVEL SECURITY;

-- Ai cũng gửi được yêu cầu (khách chưa đăng nhập), nhưng chỉ ở trạng thái 'new'
DROP POLICY IF EXISTS "Anyone can submit leads" ON public.property_leads;
CREATE POLICY "Anyone can submit leads"
  ON public.property_leads
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'new'
    AND char_length(phone) BETWEEN 8 AND 20
    AND char_length(coalesce(name, '')) <= 120
    AND char_length(coalesce(note, '')) <= 1000
  );

-- Admin xem tất cả; chủ tin (broker / user) chỉ xem lead của tin mình
DROP POLICY IF EXISTS "Admin or owner read leads" ON public.property_leads;
CREATE POLICY "Admin or owner read leads"
  ON public.property_leads
  FOR SELECT
  TO authenticated
  USING (public.is_admin_user() OR owner_id = auth.uid());

DROP POLICY IF EXISTS "Admin or owner update leads" ON public.property_leads;
CREATE POLICY "Admin or owner update leads"
  ON public.property_leads
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_user() OR owner_id = auth.uid())
  WITH CHECK (public.is_admin_user() OR owner_id = auth.uid());

DROP POLICY IF EXISTS "Admin delete leads" ON public.property_leads;
CREATE POLICY "Admin delete leads"
  ON public.property_leads
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user());

GRANT INSERT ON public.property_leads TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.property_leads TO authenticated;

