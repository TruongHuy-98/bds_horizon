import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const STATIC_ROUTES: { path: string; changefreq: string; priority: string }[] = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/nha-dat-ban", changefreq: "daily", priority: "0.9" },
  { path: "/nha-dat-cho-thue", changefreq: "daily", priority: "0.9" },
  { path: "/du-an", changefreq: "weekly", priority: "0.9" },
  { path: "/check-quy-hoach", changefreq: "weekly", priority: "0.9" },
  { path: "/ban-do", changefreq: "daily", priority: "0.9" },
  { path: "/tin-tuc", changefreq: "daily", priority: "0.8" },
  { path: "/phap-ly", changefreq: "weekly", priority: "0.8" },
  { path: "/moi-gioi", changefreq: "weekly", priority: "0.7" },
  { path: "/on-thi", changefreq: "weekly", priority: "0.7" },
  { path: "/lien-he", changefreq: "monthly", priority: "0.6" },
  { path: "/chinh-sach-bao-mat", changefreq: "yearly", priority: "0.3" },
  { path: "/dieu-khoan-su-dung", changefreq: "yearly", priority: "0.3" },
];

function escapeXml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatIsoDate(dateStr?: string | null) {
  if (!dateStr) return new Date().toISOString().split("T")[0];
  try {
    return new Date(dateStr).toISOString().split("T")[0];
  } catch {
    return new Date().toISOString().split("T")[0];
  }
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const reqOrigin = (() => {
          try {
            return new URL(request.url).origin;
          } catch {
            return "https://bds-horizon.vercel.app";
          }
        })();
        const baseUrl = (process.env.VITE_SITE_URL || reqOrigin).replace(/\/+$/, "");
        const today = new Date().toISOString().split("T")[0];

        const urls: { loc: string; lastmod: string; changefreq: string; priority: string }[] =
          STATIC_ROUTES.map((r) => ({
            loc: `${baseUrl}${r.path}`,
            lastmod: today,
            changefreq: r.changefreq,
            priority: r.priority,
          }));

        const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
        const supabaseKey =
          process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

        if (supabaseUrl && supabaseKey) {
          try {
            const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
              auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
            });

            const [propsRes, projsRes, newsRes] = await Promise.all([
              supabase
                .from("properties")
                .select("slug, listing_type, updated_at")
                .eq("published", true)
                .order("updated_at", { ascending: false })
                .limit(500),
              supabase
                .from("projects")
                .select("slug, updated_at")
                .eq("published", true)
                .order("updated_at", { ascending: false })
                .limit(200),
              supabase
                .from("news_posts")
                .select("slug, updated_at")
                .eq("published", true)
                .order("updated_at", { ascending: false })
                .limit(300),
            ]);

            for (const p of propsRes.data || []) {
              if (!p.slug) continue;
              const isRent =
                (p.listing_type || "").toLowerCase().includes("thuê") || p.listing_type === "rent";
              const prefix = isRent ? "/nha-dat-cho-thue" : "/nha-dat-ban";
              urls.push({
                loc: `${baseUrl}${prefix}/${encodeURIComponent(p.slug)}`,
                lastmod: formatIsoDate(p.updated_at),
                changefreq: "weekly",
                priority: "0.8",
              });
            }

            for (const pr of projsRes.data || []) {
              if (!pr.slug) continue;
              urls.push({
                loc: `${baseUrl}/du-an/${encodeURIComponent(pr.slug)}`,
                lastmod: formatIsoDate(pr.updated_at),
                changefreq: "weekly",
                priority: "0.8",
              });
            }

            for (const n of newsRes.data || []) {
              if (!n.slug) continue;
              urls.push({
                loc: `${baseUrl}/tin-tuc/${encodeURIComponent(n.slug)}`,
                lastmod: formatIsoDate(n.updated_at),
                changefreq: "monthly",
                priority: "0.7",
              });
            }
          } catch (err) {
            console.warn("[sitemap.xml] Failed to load dynamic URLs from Supabase:", err);
          }
        }

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;

        return new Response(xml, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      },
    },
  },
});

