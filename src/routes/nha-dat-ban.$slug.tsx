import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import { sampleListings, ListingItem } from "@/data/listingsData";
import { fetchPropertyBySlugFromDb, findListingBySlug, getLocalAndSampleListings } from "@/lib/listingsService";
import {
  MapPin,
  Compass,
  MoveHorizontal,
  ShieldCheck,
  Phone,
  MessageCircle,
  Share2,
  Heart,
  ChevronRight,
  CalendarDays,
  CheckCircle2,
  Building2,
  ArrowLeft,
  Copy,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContactConsentCheckbox } from "@/components/site/ContactConsentCheckbox";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { SaveListingButton } from "@/components/listings/SaveListingButton";
import { ViewingRequestForm } from "@/components/listings/ViewingRequestForm";
import { LoanCalculator } from "@/components/listings/LoanCalculator";
import { ReportListingButton } from "@/components/listings/ReportListingButton";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  buildCanonicalLink,
  buildBreadcrumbSchema,
  buildRealEstateListingSchema,
  toAbsoluteUrl,
} from "@/lib/seo";

export const Route = createFileRoute("/nha-dat-ban/$slug")({
  component: PropertyDetailPage,
  loader: async ({ params }) => {
    const property = await fetchPropertyBySlugFromDb(params.slug, "sale");
    return { property };
  },
  head: ({ params, loaderData }) => {
    const property =
      loaderData?.property || findListingBySlug(params.slug, "sale") || findListingBySlug(params.slug);
    const path = `/nha-dat-ban/${params.slug}`;
    const title = property
      ? `${property.title} | BDS Horizon`
      : "Chi tiết nhà đất bán | BDS Horizon";
    const description = property
      ? `${property.title}. Giá ${property.priceLabel}, diện tích ${property.area}m² tại ${property.location}.`
      : "Thông tin chi tiết tin đăng nhà đất bán tại Đà Nẵng.";
    const ogImg = property?.images?.[0] ? toAbsoluteUrl(property.images[0]) : undefined;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: toAbsoluteUrl(path) },
        ...(ogImg ? [{ property: "og:image", content: ogImg }] : []),
      ],
      links: [buildCanonicalLink(path)],
    };
  },
});

function PropertyDetailPage() {
  const { slug } = Route.useParams();
  const loaderData = Route.useLoaderData();

  // Find the property by slug from Supabase (SSR loader) or local/sample fallback
  const [property, setProperty] = useState<ListingItem | null>(
    () => loaderData?.property || findListingBySlug(slug, "sale") || findListingBySlug(slug)
  );
  const [loading, setLoading] = useState(!loaderData?.property);

  useEffect(() => {
    let active = true;
    if (loaderData?.property && loaderData.property.slug === slug) {
      setProperty(loaderData.property);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchPropertyBySlugFromDb(slug, "sale")
      .then((p) => {
        if (active) setProperty(p);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, loaderData?.property]);

  // Similar properties in the same district or category
  const similarProperties = useMemo(() => {
    if (!property) return [];
    return getLocalAndSampleListings("sale")
      .filter(
        (item) =>
          item.listingType === "sale" &&
          item.id !== property.id &&
          (item.district === property.district || item.category === property.category)
      )
      .slice(0, 3);
  }, [property]);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showPhone, setShowPhone] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (loading && !property) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1 flex items-center justify-center p-8 text-sm text-muted-foreground">
          Đang tải chi tiết tin đăng...
        </main>
        <Footer />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="h-16 w-16 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mb-4">
            <Building2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Không tìm thấy tin đăng
          </h1>
          <p className="text-muted-foreground text-sm max-w-md mb-6">
            Tin đăng bất động sản này có thể đã được gỡ xuống hoặc đường dẫn không chính xác.
          </p>
          <Link to="/nha-dat-ban">
            <Button className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Quay lại danh sách Nhà đất bán
            </Button>
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      toast.success("Đã sao chép liên kết tin đăng vào bộ nhớ tạm!");
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handlePhoneClick = () => {
    if (!showPhone) {
      setShowPhone(true);
      toast.success(`Đã hiện số điện thoại: ${property.brokerPhone}`);
    } else {
      navigator.clipboard.writeText(property.brokerPhone);
      toast.info(`Đã sao chép số điện thoại: ${property.brokerPhone}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <JsonLd
        data={[
          buildRealEstateListingSchema({
            title: property.title,
            description:
              property.description ||
              `${property.title}. Giá ${property.priceLabel}, diện tích ${property.area}m² tại ${property.location}.`,
            path: `/nha-dat-ban/${slug}`,
            images: property.images,
            price: property.price,
            priceLabel: property.priceLabel,
            area: property.area,
            address: property.location,
            district: property.district,
            listingType: "sale",
          }),
          buildBreadcrumbSchema([
            { name: "Trang chủ", path: "/" },
            { name: "Nhà đất bán", path: "/nha-dat-ban" },
            { name: property.title, path: `/nha-dat-ban/${slug}` },
          ]),
        ]}
      />
      <Header />

      <main className="flex-1 pb-16">
        {/* Breadcrumb Navigation */}
        <div className="border-b border-border/60 bg-muted/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <nav className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
              <Link to="/" className="hover:text-primary transition-colors">
                Trang chủ
              </Link>
              <ChevronRight className="h-3 w-3 shrink-0" />
              <Link to="/nha-dat-ban" className="hover:text-primary transition-colors">
                Nhà đất bán
              </Link>
              <ChevronRight className="h-3 w-3 shrink-0" />
              <Link
                to="/nha-dat-ban"
                search={{ district: property.district }}
                className="hover:text-primary transition-colors"
              >
                {property.district}
              </Link>
              <ChevronRight className="h-3 w-3 shrink-0" />
              <span className="text-foreground font-medium truncate max-w-[200px] sm:max-w-xs">
                {property.title}
              </span>
            </nav>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Main Content Column (2/3) */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Media Gallery */}
              <div className="space-y-3">
                <div className="relative aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden bg-muted border border-border/60 shadow-sm">
                  <img
                    src={property.images[activeImageIndex] || property.images[0]}
                    alt={property.title}
                    className="w-full h-full object-cover"
                  />
                  
                  {/* Badges */}
                  <div className="absolute top-4 left-4 flex flex-wrap gap-2 z-10">
                    {property.isVip && (
                      <span className="bg-amber-500 text-white font-bold text-xs uppercase px-2.5 py-1 rounded shadow-md">
                        VIP
                      </span>
                    )}
                    {property.isHot && (
                      <span className="bg-rose-500 text-white font-bold text-xs uppercase px-2.5 py-1 rounded shadow-md">
                        Hot
                      </span>
                    )}
                    {property.isOwner && (
                      <span className="bg-teal text-teal-foreground font-semibold text-xs px-2.5 py-1 rounded shadow-md flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Chính chủ
                      </span>
                    )}
                  </div>

                  {/* Top Right Action Buttons */}
                  <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
                    <button
                      onClick={handleCopyLink}
                      className="h-9 w-9 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-sm flex items-center justify-center transition-colors shadow"
                      title="Sao chép link"
                    >
                      {copiedLink ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    </button>
                    <SaveListingButton slug={property.slug} type="sale" />
                  </div>
                </div>

                {/* Thumbnails */}
                {property.images.length > 1 && (
                  <div className="flex gap-2.5 overflow-x-auto pb-1.5 scrollbar-thin">
                    {property.images.map((imgUrl, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveImageIndex(idx)}
                        className={`relative w-24 h-16 sm:w-28 sm:h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                          idx === activeImageIndex
                            ? "border-primary shadow-sm scale-[0.98]"
                            : "border-transparent opacity-70 hover:opacity-100"
                        }`}
                      >
                        <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Title & Core Overview */}
              <div className="bg-card border border-border/70 rounded-2xl p-6 shadow-xs space-y-4">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-foreground leading-snug">
                  {property.title}
                </h1>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4 text-primary shrink-0" />
                  <span>{property.location}</span>
                </div>

                {/* Highlight Stats Box */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-border/50">
                  <div className="bg-muted/40 rounded-xl p-3 border border-border/40">
                    <span className="text-xs text-muted-foreground block">Mức giá</span>
                    <span className="text-xl font-black text-primary">{property.priceLabel}</span>
                    {property.pricePerM2 && (
                      <span className="text-[11px] text-muted-foreground block font-medium mt-0.5">
                        ~{property.pricePerM2}
                      </span>
                    )}
                  </div>

                  <div className="bg-muted/40 rounded-xl p-3 border border-border/40">
                    <span className="text-xs text-muted-foreground block">Diện tích</span>
                    <span className="text-xl font-black text-foreground">{property.area} m²</span>
                  </div>

                  <div className="bg-muted/40 rounded-xl p-3 border border-border/40">
                    <span className="text-xs text-muted-foreground block">Hướng nhà</span>
                    <span className="text-base font-bold text-foreground">
                      {property.directions || "Đang cập nhật"}
                    </span>
                  </div>

                  <div className="bg-muted/40 rounded-xl p-3 border border-border/40">
                    <span className="text-xs text-muted-foreground block">Mặt tiền</span>
                    <span className="text-base font-bold text-foreground">
                      {property.frontage || "Tiêu chuẩn"}
                    </span>
                  </div>
                </div>

                {/* Property Details Tags */}
                <div className="flex flex-wrap gap-2 pt-2">
                  {property.legal && (
                    <span className="inline-flex items-center gap-1.5 bg-teal/10 text-teal dark:bg-teal/20 text-xs px-3 py-1.5 rounded-lg font-medium">
                      <ShieldCheck className="h-4 w-4" /> Pháp lý: {property.legal}
                    </span>
                  )}
                  {Number(property.bedrooms) > 0 && (
                    <span className="inline-flex items-center gap-1.5 bg-muted text-foreground text-xs px-3 py-1.5 rounded-lg font-medium">
                      {property.bedrooms} Phòng ngủ
                    </span>
                  )}
                  {Number(property.bathrooms) > 0 && (
                    <span className="inline-flex items-center gap-1.5 bg-muted text-foreground text-xs px-3 py-1.5 rounded-lg font-medium">
                      {property.bathrooms} Phòng tắm
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 bg-muted text-muted-foreground text-xs px-3 py-1.5 rounded-lg">
                    <CalendarDays className="h-4 w-4" /> Đăng: {property.createdAt}
                  </span>
                </div>
              </div>

              {/* Detailed Description */}
              <div className="bg-card border border-border/70 rounded-2xl p-6 shadow-xs space-y-4">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <span className="h-4 w-1 bg-primary rounded-full"></span>
                  Thông tin mô tả
                </h2>
                {property.description?.includes("<") ? (
                  <div
                    className="prose prose-slate max-w-none text-sm sm:text-base text-foreground/90 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: property.description }}
                  />
                ) : (
                  <div className="text-sm sm:text-base text-foreground/80 leading-relaxed whitespace-pre-line space-y-3">
                    {property.description}
                  </div>
                )}
              </div>

              {/* Loan Calculator */}
              <LoanCalculator
                key={property.id}
                priceBillion={property.price >= 1000 ? property.price / 1e9 : property.price}
              />

              {/* Similar Properties */}
              {similarProperties.length > 0 && (
                <div className="space-y-4 pt-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-foreground">Bất động sản tương tự tại khu vực</h2>
                    <Link to="/nha-dat-ban" className="text-xs font-semibold text-primary hover:underline">
                      Xem tất cả
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {similarProperties.map((sim) => (
                      <Link
                        key={sim.id}
                        to="/nha-dat-ban/$slug"
                        params={{ slug: sim.slug }}
                        className="group bg-card border border-border/70 rounded-xl overflow-hidden hover:shadow-md transition-all flex flex-col"
                      >
                        <div className="aspect-[4/3] bg-muted overflow-hidden relative">
                          <img
                            src={sim.images[0]}
                            alt={sim.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute bottom-2 left-2 bg-black/60 text-white text-[11px] font-bold px-2 py-0.5 rounded backdrop-blur-xs">
                            {sim.priceLabel}
                          </div>
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between">
                          <h4 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                            {sim.title}
                          </h4>
                          <div className="text-[11px] text-muted-foreground mt-2 flex items-center justify-between">
                            <span>{sim.area} m²</span>
                            <span className="truncate max-w-[100px]">{sim.district}</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar Column (1/3) */}
            <div className="space-y-6">
              
              {/* Sticky Contact Box */}
              <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm sticky top-24 space-y-5">
                <div className="flex items-center gap-3.5 pb-4 border-b border-border/60">
                  <img
                    src={property.brokerAvatar}
                    alt={property.brokerName}
                    className="h-14 w-14 rounded-full object-cover ring-2 ring-primary/20 shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="text-xs text-muted-foreground block">Người đăng tin</span>
                    <h3 className="font-bold text-base text-foreground truncate">{property.brokerName}</h3>
                    {property.isOwner ? (
                      <span className="text-[11px] text-teal font-semibold flex items-center gap-1 mt-0.5">
                        <CheckCircle2 className="h-3 w-3" /> Chủ nhà xác thực
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground mt-0.5 block">
                        Môi giới chuyên nghiệp
                      </span>
                    )}
                  </div>
                </div>

                {/* Primary CTA Buttons */}
                <div className="space-y-2.5">
                  <Button
                    onClick={handlePhoneClick}
                    className="w-full h-11 bg-teal hover:bg-teal/90 text-teal-foreground font-bold text-sm rounded-xl gap-2 shadow-xs"
                  >
                    <Phone className="h-4 w-4 fill-current" />
                    <span>{showPhone ? property.brokerPhone : `${property.brokerPhone.slice(0, 4)} *** *** (Bấm để xem)`}</span>
                  </Button>

                  <a
                    href={`https://zalo.me/${property.brokerPhone.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <Button
                      variant="outline"
                      className="w-full h-11 border-primary/30 text-primary hover:bg-primary/5 font-bold text-sm rounded-xl gap-2"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Chat qua Zalo
                    </Button>
                  </a>

                  <Button
                    onClick={handleCopyLink}
                    variant="ghost"
                    className="w-full h-10 text-muted-foreground hover:text-foreground text-xs gap-2"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Chia sẻ tin đăng này
                  </Button>
                </div>

                {/* Viewing / Callback Request */}
                <ViewingRequestForm listing={property} />

                {/* Safety Tips */}
                <div className="bg-muted/40 rounded-xl p-3.5 border border-border/40 text-[11px] text-muted-foreground space-y-1">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-teal" />
                    Lưu ý an toàn giao dịch
                  </div>
                  <p>
                    Không nên đặt cọc tiền trước khi trực tiếp kiểm tra thực địa, giấy chứng nhận quyền sử dụng đất và hồ sơ pháp lý.
                  </p>
                </div>

                <ReportListingButton slug={property.slug} title={property.title} listingType="sale" />
              </div>
            </div>

          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
