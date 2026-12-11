-- Cài đặt SEO toàn trang & Favicon (quản lý trực tiếp trong /admin)

CREATE TABLE IF NOT EXISTS public.site_seo_settings (
  page_path         text PRIMARY KEY,
  page_label        text NOT NULL,
  meta_title        text NOT NULL DEFAULT '',
  meta_description  text NOT NULL DEFAULT '',
  focus_keyword     text NOT NULL DEFAULT '',
  og_image          text,
  favicon_url       text,
  noindex           boolean NOT NULL DEFAULT false,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  updated_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.site_seo_settings ENABLE ROW LEVEL SECURITY;

-- Công khai đọc để SSR (Googlebot, Facebook, Zalo) và trình duyệt tải thẻ SEO
DROP POLICY IF EXISTS "Public read site seo settings" ON public.site_seo_settings;
CREATE POLICY "Public read site seo settings"
  ON public.site_seo_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Chỉ Quản trị viên mới có quyền thêm/sửa/xóa cấu hình SEO
DROP POLICY IF EXISTS "Admins manage site seo settings" ON public.site_seo_settings;
CREATE POLICY "Admins manage site seo settings"
  ON public.site_seo_settings
  FOR ALL
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

GRANT SELECT ON public.site_seo_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_seo_settings TO authenticated;

-- Dữ liệu mặc định cho các trang chính của BDS Horizon
INSERT INTO public.site_seo_settings (page_path, page_label, meta_title, meta_description, focus_keyword)
VALUES
  (
    '/',
    'Trang chủ',
    'BDS Horizon — Bất động sản & Quy hoạch Đà Nẵng',
    'Nền tảng bất động sản hàng đầu Đà Nẵng. Mua bán, cho thuê nhà đất chính chủ, tra cứu quy hoạch 2030–2050, pháp lý và luyện thi chứng chỉ môi giới BĐS.',
    'bất động sản đà nẵng'
  ),
  (
    '/nha-dat-ban',
    'Nhà đất bán',
    'Mua bán nhà đất Đà Nẵng chính chủ, sổ đỏ rõ ràng — BDS Horizon',
    'Tổng hợp tin đăng mua bán nhà phố, đất nền, căn hộ, biệt thự tại Đà Nẵng đã kiểm duyệt. Lọc theo quận, mức giá, diện tích và pháp lý minh bạch.',
    'mua bán nhà đất đà nẵng'
  ),
  (
    '/nha-dat-cho-thue',
    'Nhà đất cho thuê',
    'Cho thuê nhà đất, căn hộ, mặt bằng Đà Nẵng — BDS Horizon',
    'Tìm kiếm căn hộ, nhà nguyên căn, biệt thự, văn phòng và mặt bằng kinh doanh cho thuê tại Đà Nẵng. Giá cập nhật hàng ngày, liên hệ trực tiếp.',
    'cho thuê nhà đất đà nẵng'
  ),
  (
    '/du-an',
    'Dự án BĐS',
    'Dự án Bất động sản Đà Nẵng mới nhất — BDS Horizon',
    'Thông tin tổng quan, vị trí, mặt bằng, bảng giá và tiến độ các dự án căn hộ, khu đô thị và bất động sản nghỉ dưỡng nổi bật tại Đà Nẵng.',
    'dự án bất động sản đà nẵng'
  ),
  (
    '/check-quy-hoach',
    'Tra cứu Quy hoạch',
    'Tra cứu Bản đồ Quy hoạch Đà Nẵng 2030–2050 — BDS Horizon',
    'Bản đồ tra cứu quy hoạch sử dụng đất TP. Đà Nẵng trực tuyến miễn phí. Kiểm tra ranh giới thửa đất, chỉ giới đường đỏ và định hướng phát triển đô thị.',
    'tra cứu quy hoạch đà nẵng'
  ),
  (
    '/tin-tuc',
    'Tin tức & Pháp lý',
    'Tin tức Thị trường & Pháp lý Bất động sản Đà Nẵng — BDS Horizon',
    'Cập nhật tin tức thị trường, hạ tầng, bảng giá đất, chính sách pháp lý và phân tích đầu tư bất động sản Đà Nẵng mới nhất.',
    'tin tức bất động sản đà nẵng'
  ),
  (
    '/moi-gioi',
    'Danh bạ Môi giới',
    'Danh bạ Môi giới Bất động sản uy tín tại Đà Nẵng — BDS Horizon',
    'Kết nối đội ngũ chuyên viên tư vấn và môi giới bất động sản có chứng chỉ hành nghề, am hiểu sâu từng khu vực tại Đà Nẵng.',
    'môi giới bất động sản đà nẵng'
  ),
  (
    '/on-thi',
    'Ôn thi Chứng chỉ BĐS',
    'Trung tâm Ôn thi Chứng chỉ Hành nghề Môi giới BĐS — BDS Horizon',
    'Bộ đề thi thử trực tuyến có đáp án và giải thích chi tiết theo Luật Kinh doanh Bất động sản mới nhất. Chấm điểm tự động và lưu lịch sử làm bài.',
    'ôn thi chứng chỉ môi giới bđs'
  ),
  (
    '/lien-he',
    'Liên hệ',
    'Liên hệ Tư vấn Bất động sản & Pháp lý — BDS Horizon',
    'Liên hệ đội ngũ BDS Horizon Đà Nẵng để được tư vấn mua bán, ký gửi bất động sản, kiểm tra quy hoạch và hỗ trợ thủ tục pháp lý nhà đất.',
    'liên hệ bds horizon'
  )
ON CONFLICT (page_path) DO NOTHING;

