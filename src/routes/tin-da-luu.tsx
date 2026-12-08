import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Heart, Search } from "lucide-react";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import { Button } from "@/components/ui/button";
import { PropertyListingCard } from "@/components/listings/PropertyListingCard";
import { useSavedListings } from "@/hooks/use-saved-listings";
import { findListingBySlug, fetchPropertyBySlugFromDb } from "@/lib/listingsService";
import type { ListingItem } from "@/data/listingsData";

export const Route = createFileRoute("/tin-da-luu")({
  component: SavedListingsPage,
  head: () => ({
    meta: [
      { title: "Tin đã lưu | BDS Horizon" },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
});

function SavedListingsPage() {
  const { saved } = useSavedListings();
  const [items, setItems] = useState<Record<string, ListingItem>>({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "sale" | "rent">("all");

  // Danh sách slug ổn định để tránh gọi lại khi không đổi
  const slugKey = useMemo(() => saved.map((s) => `${s.type}:${s.slug}`).join("|"), [saved]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const resolved: Record<string, ListingItem> = {};
      await Promise.all(
        saved.map(async (s) => {
          const local = findListingBySlug(s.slug, s.type) || findListingBySlug(s.slug);
          if (local) {
            resolved[s.slug] = local;
            return;
          }
          const remote = await fetchPropertyBySlugFromDb(s.slug, s.type);
          if (remote) resolved[s.slug] = remote;
        }),
      );
      if (!cancelled) {
        setItems(resolved);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugKey]);

  const visible = useMemo(
    () =>
      saved
        .map((s) => ({ entry: s, item: items[s.slug] }))
        .filter((x) => x.item && (tab === "all" || x.entry.type === tab)),
    [saved, items, tab],
  );

  const saleCount = saved.filter((s) => s.type === "sale").length;
  const rentCount = saved.filter((s) => s.type === "rent").length;

  const tabs = [
    { key: "all" as const, label: "Tất cả", count: saved.length },
    { key: "sale" as const, label: "Nhà đất bán", count: saleCount },
    { key: "rent" as const, label: "Nhà đất cho thuê", count: rentCount },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Header />

      <main className="flex-1 pb-16">
        <div className="border-b border-border/60 bg-muted/20">
          <div className="container-page py-8 space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">Tin đã lưu</h1>
            <p className="text-sm text-muted-foreground">
              Những bất động sản bạn đã đánh dấu yêu thích. Đăng nhập để đồng bộ danh sách giữa các thiết bị.
            </p>
          </div>
        </div>

        <div className="container-page pt-6 space-y-5">
          <div className="flex items-center gap-1 border-b border-border/70 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3 py-2.5 -mb-px text-sm font-medium border-b-2 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  tab === t.key
                    ? "border-primary text-primary font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{t.label}</span>
                <span className="text-xs tabular-nums px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          {loading && saved.length > 0 ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-[220px] rounded-xl bg-muted/60 animate-pulse" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="py-20 text-center space-y-4">
              <div className="size-14 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
                <Heart className="size-7" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-semibold">
                  {saved.length === 0 ? "Bạn chưa lưu tin nào" : "Không có tin nào trong mục này"}
                </p>
                <p className="text-sm text-muted-foreground">
                  Bấm biểu tượng trái tim trên mỗi tin đăng để lưu lại và xem sau.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                <Button asChild className="h-10 px-4 text-sm gap-2">
                  <Link to="/nha-dat-ban">
                    <Search className="size-4" /> Xem nhà đất bán
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-10 px-4 text-sm">
                  <Link to="/nha-dat-cho-thue">Xem nhà đất cho thuê</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {visible.map(({ item }) => (
                <PropertyListingCard key={item!.id} item={item!} />
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

