import defaultOgImage from "@/assets/hero-danang.jpg?url";
import { supabase } from "@/integrations/supabase/client";
import { buildCanonicalLink, SITE_NAME, toAbsoluteUrl } from "@/lib/seo";

export interface SiteSeoSetting {
  page_path: string;
  page_label: string;
  meta_title: string;
  meta_description: string;
  focus_keyword: string;
  og_image: string | null;
  favicon_url: string | null;
  noindex: boolean;
  updated_at?: string;
}

export const DEFAULT_SEO_SETTINGS: SiteSeoSetting[] = [
  {
    page_path: "/",
    page_label: "Trang chủ",
    meta_title: "BDS Horizon — Bất động sản & Quy hoạch Đà Nẵng",
    meta_description:
      "Nền tảng bất động sản hàng đầu Đà Nẵng. Mua bán, cho thuê nhà đất chính chủ, tra cứu quy hoạch 2030–2050, pháp lý và luyện thi chứng chỉ môi giới BĐS.",
    focus_keyword: "bất động sản đà nẵng",
    og_image: null,
    favicon_url: "/favicon.svg",
    noindex: false,
  },
  {
    page_path: "/nha-dat-ban",
    page_label: "Nhà đất bán",
    meta_title: "Mua bán nhà đất Đà Nẵng chính chủ, sổ đỏ rõ ràng — BDS Horizon",
    meta_description:
      "Tổng hợp tin đăng mua bán nhà phố, đất nền, căn hộ, biệt thự tại Đà Nẵng đã kiểm duyệt. Lọc theo quận, mức giá, diện tích và pháp lý minh bạch.",
    focus_keyword: "mua bán nhà đất đà nẵng",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
  {
    page_path: "/nha-dat-cho-thue",
    page_label: "Nhà đất cho thuê",
    meta_title: "Cho thuê nhà đất, căn hộ, mặt bằng Đà Nẵng — BDS Horizon",
    meta_description:
      "Tìm kiếm căn hộ, nhà nguyên căn, biệt thự, văn phòng và mặt bằng kinh doanh cho thuê tại Đà Nẵng. Giá cập nhật hàng ngày, liên hệ trực tiếp.",
    focus_keyword: "cho thuê nhà đất đà nẵng",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
  {
    page_path: "/du-an",
    page_label: "Dự án BĐS",
    meta_title: "Dự án Bất động sản Đà Nẵng mới nhất — BDS Horizon",
    meta_description:
      "Thông tin tổng quan, vị trí, mặt bằng, bảng giá và tiến độ các dự án căn hộ, khu đô thị và bất động sản nghỉ dưỡng nổi bật tại Đà Nẵng.",
    focus_keyword: "dự án bất động sản đà nẵng",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
  {
    page_path: "/check-quy-hoach",
    page_label: "Tra cứu Quy hoạch",
    meta_title: "Tra cứu Bản đồ Quy hoạch Đà Nẵng 2030–2050 — BDS Horizon",
    meta_description:
      "Bản đồ tra cứu quy hoạch sử dụng đất TP. Đà Nẵng trực tuyến miễn phí. Kiểm tra ranh giới thửa đất, chỉ giới đường đỏ và định hướng phát triển đô thị.",
    focus_keyword: "tra cứu quy hoạch đà nẵng",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
  {
    page_path: "/ban-do",
    page_label: "Bản đồ Bất động sản",
    meta_title: "Bản đồ Bất động sản Đà Nẵng — Tìm nhà đất trên bản đồ | BDS Horizon",
    meta_description:
      "Tìm kiếm nhà đất bán và cho thuê tại Đà Nẵng trực tiếp trên bản đồ. Xem ghim giá, vị trí thực tế, lớp quy hoạch và lọc nhanh theo quận, khoảng giá.",
    focus_keyword: "bản đồ bất động sản đà nẵng",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
  {
    page_path: "/tin-tuc",
    page_label: "Tin tức & Pháp lý",
    meta_title: "Tin tức Thị trường & Pháp lý Bất động sản Đà Nẵng — BDS Horizon",
    meta_description:
      "Cập nhật tin tức thị trường, hạ tầng, bảng giá đất, chính sách pháp lý và phân tích đầu tư bất động sản Đà Nẵng mới nhất.",
    focus_keyword: "tin tức bất động sản đà nẵng",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
  {
    page_path: "/moi-gioi",
    page_label: "Danh bạ Môi giới",
    meta_title: "Danh bạ Môi giới Bất động sản uy tín tại Đà Nẵng — BDS Horizon",
    meta_description:
      "Kết nối đội ngũ chuyên viên tư vấn và môi giới bất động sản có chứng chỉ hành nghề, am hiểu sâu từng khu vực tại Đà Nẵng.",
    focus_keyword: "môi giới bất động sản đà nẵng",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
  {
    page_path: "/on-thi",
    page_label: "Ôn thi Chứng chỉ BĐS",
    meta_title: "Trung tâm Ôn thi Chứng chỉ Hành nghề Môi giới BĐS — BDS Horizon",
    meta_description:
      "Bộ đề thi thử trực tuyến có đáp án và giải thích chi tiết theo Luật Kinh doanh Bất động sản mới nhất. Chấm điểm tự động và lưu lịch sử làm bài.",
    focus_keyword: "ôn thi chứng chỉ môi giới bđs",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
  {
    page_path: "/lien-he",
    page_label: "Liên hệ",
    meta_title: "Liên hệ Tư vấn Bất động sản & Pháp lý — BDS Horizon",
    meta_description:
      "Liên hệ đội ngũ BDS Horizon Đà Nẵng để được tư vấn mua bán, ký gửi bất động sản, kiểm tra quy hoạch và hỗ trợ thủ tục pháp lý nhà đất.",
    focus_keyword: "liên hệ bds horizon",
    og_image: null,
    favicon_url: null,
    noindex: false,
  },
];

export const DEFAULT_SEO_MAP: Record<string, SiteSeoSetting> = Object.fromEntries(
  DEFAULT_SEO_SETTINGS.map((item) => [item.page_path, item]),
);

const CACHE_TTL_MS = 60_000;
let cachedSeoMap: Record<string, SiteSeoSetting> | null = null;
let cachedAt = 0;

export function invalidateSeoSettingsCache() {
  cachedSeoMap = null;
  cachedAt = 0;
}

export async function fetchAllSeoSettings(force = false): Promise<Record<string, SiteSeoSetting>> {
  const now = Date.now();
  if (!force && cachedSeoMap && now - cachedAt < CACHE_TTL_MS) {
    return cachedSeoMap;
  }

  const merged: Record<string, SiteSeoSetting> = { ...DEFAULT_SEO_MAP };

  try {
    const { data, error } = await (supabase.from("site_seo_settings" as any) as any).select("*");
    if (!error && Array.isArray(data)) {
      for (const row of data as SiteSeoSetting[]) {
        if (!row?.page_path) continue;
        const base = merged[row.page_path];
        merged[row.page_path] = {
          page_path: row.page_path,
          page_label: row.page_label || base?.page_label || row.page_path,
          meta_title: row.meta_title || base?.meta_title || SITE_NAME,
          meta_description: row.meta_description || base?.meta_description || "",
          focus_keyword: row.focus_keyword || base?.focus_keyword || "",
          og_image: row.og_image || base?.og_image || null,
          favicon_url: row.favicon_url || base?.favicon_url || null,
          noindex: Boolean(row.noindex),
          updated_at: row.updated_at,
        };
      }
    }
  } catch {
    // Fallback silently to DEFAULT_SEO_MAP if table doesn't exist yet or network hiccups
  }

  cachedSeoMap = merged;
  cachedAt = now;
  return merged;
}

export async function fetchSeoForPage(pagePath: string): Promise<SiteSeoSetting> {
  const all = await fetchAllSeoSettings();
  return all[pagePath] ?? DEFAULT_SEO_MAP[pagePath] ?? DEFAULT_SEO_MAP["/"];
}

export function getDefaultOgImageUrl(): string {
  return toAbsoluteUrl(defaultOgImage);
}

export function buildPageHead(pagePath: string, seo?: SiteSeoSetting | null) {
  const fallback = DEFAULT_SEO_MAP[pagePath] ?? DEFAULT_SEO_MAP["/"];
  const title = seo?.meta_title?.trim() || fallback.meta_title;
  const description = seo?.meta_description?.trim() || fallback.meta_description;
  const ogImage = toAbsoluteUrl(seo?.og_image?.trim() || defaultOgImage);
  const canonicalUrl = toAbsoluteUrl(pagePath);

  const meta: Array<Record<string, string>> = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: canonicalUrl },
    { property: "og:image", content: ogImage },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: ogImage },
  ];

  if (seo?.noindex) {
    meta.push({ name: "robots", content: "noindex, nofollow" });
  }

  return {
    meta,
    links: [buildCanonicalLink(pagePath)],
  };
}

