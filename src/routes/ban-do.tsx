import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  MapPin,
  Search,
  RotateCcw,
  ExternalLink,
  BadgeCheck,
  Crown,
  Maximize2,
  Building2,
} from "lucide-react";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import {
  RealEstateMapCanvas,
  type MappedListing,
} from "@/components/site/RealEstateMapCanvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { fetchPropertiesFromDb, getLocalAndSampleListings } from "@/lib/listingsService";
import { resolveListingCoords } from "@/lib/danangGeo";
import type { ListingItem } from "@/data/listingsData";
import { buildPageHead, fetchSeoForPage } from "@/lib/seoSettings";

interface BanDoSearch {
  purpose?: "all" | "sale" | "rent";
  district?: string;
  category?: string;
}

export const Route = createFileRoute("/ban-do")({
  validateSearch: (search: Record<string, unknown>): BanDoSearch => ({
    purpose:
      search.purpose === "sale" || search.purpose === "rent" || search.purpose === "all"
        ? search.purpose
        : undefined,
    district: typeof search.district === "string" ? search.district : undefined,
    category: typeof search.category === "string" ? search.category : undefined,
  }),
  component: RealEstateMapPage,
  loader: async () => ({ seo: await fetchSeoForPage("/ban-do") }),
  head: ({ loaderData }) => buildPageHead("/ban-do", loaderData?.seo),
});

const DISTRICTS = [
  "Hải Châu",
  "Sơn Trà",
  "Ngũ Hành Sơn",
  "Thanh Khê",
  "Liên Chiểu",
  "Cẩm Lệ",
  "Hòa Vang",
];

const CATEGORY_OPTIONS = [
  { value: "all", label: "Mọi loại nhà đất" },
  { value: "land", label: "Đất nền" },
  { value: "house", label: "Nhà phố / Nhà riêng" },
  { value: "apartment", label: "Căn hộ chung cư" },
  { value: "villa", label: "Biệt thự" },
];

function RealEstateMapPage() {
  const search = Route.useSearch();
  const [purpose, setPurpose] = useState<"all" | "sale" | "rent">(search.purpose || "all");
  const [district, setDistrict] = useState<string>(search.district || "all");
  const [category, setCategory] = useState<string>(search.category || "all");
  const [priceRange, setPriceRange] = useState<string>("all");
  const [keyword, setKeyword] = useState<string>("");

  const [allListings, setAllListings] = useState<ListingItem[]>(() =>
    getLocalAndSampleListings(),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    let active = true;
    fetchPropertiesFromDb().then((rows) => {
      if (active && rows.length > 0) {
        setAllListings(rows);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const mappedListings = useMemo<MappedListing[]>(() => {
    const kw = keyword.trim().toLowerCase();

    return allListings
      .filter((item) => {
        if (purpose !== "all" && item.listingType !== purpose) return false;
        if (
          district !== "all" &&
          !`${item.district} ${item.location}`.toLowerCase().includes(district.toLowerCase())
        ) {
          return false;
        }
        if (category !== "all" && item.category !== category) return false;

        if (priceRange !== "all") {
          const p = item.price || 0;
          if (item.listingType === "rent") {
            if (priceRange === "low" && p >= 10) return false;
            if (priceRange === "mid" && (p < 10 || p > 25)) return false;
            if (priceRange === "high" && p <= 25) return false;
          } else {
            if (priceRange === "low" && p >= 3) return false;
            if (priceRange === "mid" && (p < 3 || p > 8)) return false;
            if (priceRange === "high" && p <= 8) return false;
          }
        }

        if (kw) {
          const hay = `${item.title} ${item.location} ${item.district}`.toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      })
      .map((item) => {
        const coords = resolveListingCoords(item);
        return {
          ...item,
          resolvedLat: coords.lat,
          resolvedLng: coords.lng,
          isApproximate: coords.isApproximate,
        };
      });
  }, [allListings, purpose, district, category, priceRange, keyword]);

  const exactCount = useMemo(
    () => mappedListings.filter((m) => !m.isApproximate).length,
    [mappedListings],
  );
  const approxCount = mappedListings.length - exactCount;

  const handleSelectFromMap = (id: string) => {
    setSelectedId(id);
    const el = cardRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  const handleReset = () => {
    setPurpose("all");
    setDistrict("all");
    setCategory("all");
    setPriceRange("all");
    setKeyword("");
    setSelectedId(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1 container-page py-6 space-y-5">
        {/* Top Filter Card */}
        <section className="bg-card border border-border/80 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                <MapPin className="size-5 text-primary" />
                Bản đồ Bất động sản Đà Nẵng
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Xem trực quan vị trí, mức giá nhà đất bán &amp; cho thuê ngay trên bản đồ.
              </p>
            </div>

            {/* Purpose Segmented Tabs */}
            <div className="inline-flex rounded-lg bg-muted p-1 border border-border/60 self-start">
              {[
                { key: "all" as const, label: "Tất cả" },
                { key: "sale" as const, label: "Tin bán" },
                { key: "rent" as const, label: "Tin cho thuê" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setPurpose(tab.key);
                    setPriceRange("all");
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    purpose === tab.key
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Filter Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 relative">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm theo tên đường, dự án, khu vực..."
                className="pl-9 h-9 text-sm"
              />
            </div>

            <div className="lg:col-span-3">
              <Select value={district} onValueChange={setDistrict}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Tất cả quận/huyện" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả Quận / Huyện</SelectItem>
                  {DISTRICTS.map((d) => (
                    <SelectItem key={d} value={d}>
                      Quận / Huyện {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-2">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Loại nhà đất" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-2">
              <Select value={priceRange} onValueChange={setPriceRange}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Khoảng giá" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Mọi mức giá</SelectItem>
                  {purpose === "rent" ? (
                    <>
                      <SelectItem value="low">Dưới 10 triệu/tháng</SelectItem>
                      <SelectItem value="mid">10 – 25 triệu/tháng</SelectItem>
                      <SelectItem value="high">Trên 25 triệu/tháng</SelectItem>
                    </>
                  ) : (
                    <>
                      <SelectItem value="low">Dưới 3 tỷ</SelectItem>
                      <SelectItem value="mid">3 – 8 tỷ</SelectItem>
                      <SelectItem value="high">Trên 8 tỷ</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="lg:col-span-1">
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                className="w-full h-9 gap-1.5 text-xs"
                title="Đặt lại bộ lọc"
              >
                <RotateCcw className="size-3.5" />
                <span className="lg:hidden">Đặt lại</span>
              </Button>
            </div>
          </div>

          {/* Counter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground">
                {mappedListings.length} tin trên bản đồ
              </span>
              {approxCount > 0 && (
                <span>
                  · {exactCount} tọa độ chính xác · {approxCount} ước lượng theo quận
                </span>
              )}
            </div>
            <Link
              to="/check-quy-hoach"
              className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
            >
              Mở bản đồ Tra cứu Quy hoạch chi tiết →
            </Link>
          </div>
        </section>

        {/* Main 2-Column Split: 8 cols Map / 4 cols Sidebar List */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Map */}
          <div className="lg:col-span-8">
            <RealEstateMapCanvas
              listings={mappedListings}
              selectedId={selectedId}
              onSelectListing={handleSelectFromMap}
            />
          </div>

          {/* Right Listing Sidebar */}
          <aside className="lg:col-span-4 bg-card border border-border/80 rounded-xl overflow-hidden flex flex-col h-[520px] lg:h-[640px]">
            <div className="px-4 py-3 border-b border-border/80 bg-muted/30 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Tin trên bản đồ ({mappedListings.length})
              </h2>
              <span className="text-xs text-muted-foreground">Chạm để định vị</span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border/70">
              {mappedListings.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
                  <Building2 className="size-8 mb-2 opacity-40" />
                  <p className="text-sm font-medium text-foreground">
                    Không có tin nào khớp bộ lọc
                  </p>
                  <p className="text-xs mt-1">
                    Thử mở rộng khu vực hoặc đặt lại mức giá.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleReset}
                    className="mt-3"
                  >
                    Đặt lại bộ lọc
                  </Button>
                </div>
              ) : (
                mappedListings.map((item) => {
                  const isSelected = item.id === selectedId;
                  const detailTo =
                    item.listingType === "rent"
                      ? `/nha-dat-cho-thue/${item.slug}`
                      : `/nha-dat-ban/${item.slug}`;

                  return (
                    <div
                      key={item.id}
                      ref={(el) => {
                        cardRefs.current[item.id] = el;
                      }}
                      onClick={() => setSelectedId(item.id)}
                      className={`p-3.5 flex gap-3 transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-primary/8 ring-1 ring-inset ring-primary/30"
                          : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="relative w-24 h-20 rounded-lg overflow-hidden bg-muted shrink-0">
                        <img
                          src={item.images[0]}
                          alt={item.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        {item.isVip && (
                          <span className="absolute top-1 left-1 inline-flex items-center gap-0.5 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                            <Crown className="size-2.5" />
                            VIP
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-1.5">
                            <h3 className="text-xs font-semibold text-foreground line-clamp-2 leading-snug">
                              {item.title}
                            </h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <span className="text-sm font-bold text-primary">
                              {item.priceLabel}
                            </span>
                            {item.area > 0 && (
                              <span className="text-xs text-muted-foreground inline-flex items-center gap-0.5">
                                <Maximize2 className="size-3" />
                                {item.area} m²
                              </span>
                            )}
                            {item.isVerified && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] px-1.5 py-0 h-4 bg-teal-50 text-[#006a62] border border-teal-200/70"
                              >
                                <BadgeCheck className="size-2.5 mr-0.5" />
                                Xác thực
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-1.5">
                          <span className="text-xs text-muted-foreground truncate">
                            {item.district}, {item.city}
                          </span>
                          <Link
                            to={detailTo}
                            onClick={(e) => e.stopPropagation()}
                            className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-0.5 shrink-0"
                          >
                            Chi tiết
                            <ExternalLink className="size-3" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </section>
      </main>

      <Footer />
    </div>
  );
}

