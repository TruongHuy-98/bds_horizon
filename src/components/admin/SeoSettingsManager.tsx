import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Globe,
  Monitor,
  Smartphone,
  Share2,
  UploadCloud,
  RotateCcw,
  Save,
  Loader2,
  Image as ImageIcon,
  Search,
  ExternalLink,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import {
  DEFAULT_SEO_MAP,
  DEFAULT_SEO_SETTINGS,
  SiteSeoSetting,
  fetchAllSeoSettings,
  getDefaultOgImageUrl,
  invalidateSeoSettingsCache,
} from "@/lib/seoSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

function evaluateLength(len: number, minGood: number, maxGood: number) {
  if (len === 0) {
    return { status: "empty" as const, percent: 0, barClass: "bg-slate-200", textClass: "text-slate-500", label: "Chưa nhập" };
  }
  if (len < minGood) {
    return {
      status: "short" as const,
      percent: Math.min(100, Math.round((len / maxGood) * 100)),
      barClass: "bg-amber-500",
      textClass: "text-amber-700",
      label: "Hơi ngắn",
    };
  }
  if (len <= maxGood) {
    return {
      status: "good" as const,
      percent: Math.min(100, Math.round((len / maxGood) * 100)),
      barClass: "bg-emerald-500",
      textClass: "text-emerald-700",
      label: "Tối ưu",
    };
  }
  return {
    status: "long" as const,
    percent: 100,
    barClass: "bg-rose-500",
    textClass: "text-rose-700",
    label: "Quá dài (có thể bị cắt)",
  };
}

export function SeoSettingsManager() {
  const { user } = useAuth();
  const [settingsMap, setSettingsMap] = useState<Record<string, SiteSeoSetting>>(DEFAULT_SEO_MAP);
  const [selectedPath, setSelectedPath] = useState<string>("/");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingOg, setUploadingOg] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);
  const [previewTab, setPreviewTab] = useState<"google-desktop" | "google-mobile" | "social">("google-desktop");

  const ogInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await fetchAllSeoSettings(true);
      setSettingsMap(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const current = settingsMap[selectedPath] ?? DEFAULT_SEO_MAP[selectedPath] ?? DEFAULT_SEO_MAP["/"];
  const globalFavicon = settingsMap["/"]?.favicon_url?.trim() || "/favicon.svg";
  const defaultOgImg = getDefaultOgImageUrl();
  const activeOgImg = current.og_image?.trim() || defaultOgImg;

  const updateCurrent = (patch: Partial<SiteSeoSetting>) => {
    setSettingsMap((prev) => ({
      ...prev,
      [selectedPath]: {
        ...(prev[selectedPath] ?? DEFAULT_SEO_MAP[selectedPath]),
        ...patch,
      },
    }));
  };

  const updateGlobalFavicon = (url: string | null) => {
    setSettingsMap((prev) => ({
      ...prev,
      "/": {
        ...(prev["/"] ?? DEFAULT_SEO_MAP["/"]),
        favicon_url: url,
      },
    }));
  };

  const uploadToStorage = async (file: File, folder: string): Promise<string> => {
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const filePath = `seo/${folder}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await supabase.storage.from("bds_images").upload(filePath, file, {
      upsert: true,
      contentType: file.type || undefined,
    });
    if (error) throw error;
    const { data } = supabase.storage.from("bds_images").getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleUploadOg = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingOg(true);
    try {
      const url = await uploadToStorage(file, "og");
      updateCurrent({ og_image: url });
      toast.success("Đã tải ảnh đại diện SEO lên thành công");
    } catch (err: any) {
      toast.error(`Tải ảnh thất bại: ${err?.message || "Kiểm tra bucket bds_images"}`);
    } finally {
      setUploadingOg(false);
      if (ogInputRef.current) ogInputRef.current.value = "";
    }
  };

  const handleUploadFavicon = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingFavicon(true);
    try {
      const url = await uploadToStorage(file, "favicon");
      updateGlobalFavicon(url);
      toast.success("Đã tải Favicon lên thành công. Nhấn Lưu để áp dụng toàn site.");
    } catch (err: any) {
      toast.error(`Tải Favicon thất bại: ${err?.message || "Kiểm tra bucket bds_images"}`);
    } finally {
      setUploadingFavicon(false);
      if (faviconInputRef.current) faviconInputRef.current.value = "";
    }
  };

  const handleResetCurrent = () => {
    const def = DEFAULT_SEO_MAP[selectedPath];
    if (!def) return;
    setSettingsMap((prev) => ({
      ...prev,
      [selectedPath]: {
        ...def,
        favicon_url: selectedPath === "/" ? prev["/"]?.favicon_url ?? "/favicon.svg" : null,
      },
    }));
    toast.info(`Đã khôi phục nội dung mặc định cho ${def.page_label}`);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const rowsToUpsert: Array<Record<string, unknown>> = [
        {
          page_path: current.page_path,
          page_label: current.page_label,
          meta_title: current.meta_title.trim(),
          meta_description: current.meta_description.trim(),
          focus_keyword: current.focus_keyword.trim(),
          og_image: current.og_image?.trim() || null,
          favicon_url: current.page_path === "/" ? (globalFavicon || "/favicon.svg") : null,
          noindex: Boolean(current.noindex),
          updated_at: nowIso,
          updated_by: user?.id ?? null,
        },
      ];

      // Always keep '/' favicon synced when saving from another page
      if (current.page_path !== "/") {
        const home = settingsMap["/"] ?? DEFAULT_SEO_MAP["/"];
        rowsToUpsert.push({
          page_path: "/",
          page_label: home.page_label,
          meta_title: home.meta_title.trim(),
          meta_description: home.meta_description.trim(),
          focus_keyword: home.focus_keyword.trim(),
          og_image: home.og_image?.trim() || null,
          favicon_url: globalFavicon || "/favicon.svg",
          noindex: Boolean(home.noindex),
          updated_at: nowIso,
          updated_by: user?.id ?? null,
        });
      }

      const { error } = await (supabase.from("site_seo_settings" as any) as any).upsert(rowsToUpsert, {
        onConflict: "page_path",
      });

      if (error) {
        if (error.code === "42P01" || String(error.message).includes("site_seo_settings")) {
          toast.error("Chưa có bảng site_seo_settings. Hãy chạy file migration 20261210000000_site_seo_settings.sql trên Supabase.");
        } else {
          toast.error(`Lưu thất bại: ${error.message}`);
        }
        return;
      }

      invalidateSeoSettingsCache();

      // Apply favicon immediately in current browser tab for instant feedback
      const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (iconLink) {
        iconLink.href = globalFavicon || "/favicon.svg";
      }

      toast.success(`Đã lưu cài đặt SEO cho "${current.page_label}"`);
    } catch (err: any) {
      toast.error(`Lỗi khi lưu: ${err?.message || err}`);
    } finally {
      setSaving(false);
    }
  };

  const titleEval = evaluateLength(current.meta_title.trim().length, 40, 65);
  const descEval = evaluateLength(current.meta_description.trim().length, 110, 160);

  const seoChecks = useMemo(() => {
    const kw = current.focus_keyword.trim().toLowerCase();
    const titleLower = current.meta_title.toLowerCase();
    const descLower = current.meta_description.toLowerCase();
    const hasKwInTitle = kw ? titleLower.includes(kw) : false;
    const hasKwInDesc = kw ? descLower.includes(kw) : false;

    return [
      {
        ok: titleEval.status === "good",
        label: `Độ dài tiêu đề SEO (${current.meta_title.trim().length}/60 ký tự — chuẩn 40–65)`,
      },
      {
        ok: descEval.status === "good",
        label: `Độ dài mô tả SEO (${current.meta_description.trim().length}/160 ký tự — chuẩn 110–160)`,
      },
      {
        ok: Boolean(kw && (hasKwInTitle || hasKwInDesc)),
        label: kw
          ? hasKwInTitle && hasKwInDesc
            ? `Từ khóa "${current.focus_keyword}" xuất hiện ở cả tiêu đề và mô tả`
            : hasKwInTitle || hasKwInDesc
              ? `Từ khóa "${current.focus_keyword}" đã có trong ${hasKwInTitle ? "tiêu đề" : "mô tả"}`
              : `Nên thêm từ khóa "${current.focus_keyword}" vào tiêu đề hoặc mô tả`
          : "Chưa nhập cụm từ khóa chính",
      },
      {
        ok: Boolean(activeOgImg),
        label: current.og_image?.trim()
          ? "Đã thiết lập ảnh đại diện chia sẻ riêng cho trang này"
          : "Đang dùng ảnh đại diện chia sẻ mặc định của hệ thống",
      },
    ];
  }, [current, titleEval.status, descEval.status, activeOgImg]);

  const domainDisplay = SITE_URL.replace(/^https?:\/\//, "");
  const fullDisplayUrl = `${SITE_URL}${current.page_path === "/" ? "" : current.page_path}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-slate-200/80 rounded-xl p-5">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Search className="size-5 text-[#004379]" />
            Cài đặt SEO & Nhận diện Site
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Chỉnh sửa tiêu đề, mô tả Google, ảnh chia sẻ Facebook/Zalo cho từng trang và logo nhỏ (Favicon) trên tab trình duyệt.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetCurrent}
            disabled={saving || loading}
            className="gap-1.5"
          >
            <RotateCcw className="size-4" />
            Mặc định
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={saving || loading}
            className="gap-1.5 bg-[#004379] hover:bg-[#003460] text-white"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Lưu thay đổi
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Favicon + Page List */}
        <div className="lg:col-span-4 space-y-5">
          {/* Global Favicon Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Globe className="size-4 text-[#006a62]" />
                Logo trên tab (Favicon)
              </h2>
              <Badge variant="outline" className="text-xs font-normal text-slate-600">
                Toàn site
              </Badge>
            </div>

            {/* Browser Tab Live Mockup */}
            <div className="rounded-lg bg-slate-100 p-2.5 border border-slate-200/80">
              <div className="text-xs text-slate-500 mb-1.5">Xem trước tab trình duyệt:</div>
              <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-t-lg px-3 py-1.5 max-w-full shadow-2xs">
                <img
                  src={globalFavicon}
                  alt="Favicon"
                  className="size-4 rounded-xs object-contain shrink-0"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/favicon.svg";
                  }}
                />
                <span className="text-xs font-medium text-slate-800 truncate max-w-[190px]">
                  {settingsMap["/"]?.meta_title || SITE_NAME}
                </span>
                <X className="size-3 text-slate-400 shrink-0" />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  ref={faviconInputRef}
                  type="file"
                  accept=".svg,.png,.ico,.webp,.jpg,.jpeg"
                  className="hidden"
                  onChange={(e) => handleUploadFavicon(e.target.files)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingFavicon}
                  onClick={() => faviconInputRef.current?.click()}
                  className="flex-1 gap-1.5"
                >
                  {uploadingFavicon ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <UploadCloud className="size-4" />
                  )}
                  Tải logo mới
                </Button>
                {globalFavicon !== "/favicon.svg" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => updateGlobalFavicon("/favicon.svg")}
                    className="text-slate-600"
                  >
                    Về mặc định
                  </Button>
                )}
              </div>
              <Input
                value={globalFavicon}
                onChange={(e) => updateGlobalFavicon(e.target.value)}
                placeholder="/favicon.svg hoặc https://..."
                className="text-xs h-9"
              />
              <p className="text-xs text-slate-500">
                Khuyên dùng ảnh vuông 64×64px hoặc 512×512px (PNG, SVG hoặc ICO).
              </p>
            </div>
          </div>

          {/* Pages Selector */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2">
            <div className="px-1 pb-1">
              <h2 className="text-sm font-semibold text-slate-900">Chọn trang cài đặt SEO</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mỗi trang có tiêu đề, mô tả và ảnh đại diện riêng.
              </p>
            </div>
            <div className="space-y-1">
              {DEFAULT_SEO_SETTINGS.map((page) => {
                const item = settingsMap[page.page_path] ?? page;
                const isSelected = selectedPath === page.page_path;
                const tStat = evaluateLength(item.meta_title.trim().length, 40, 65).status;
                const dStat = evaluateLength(item.meta_description.trim().length, 110, 160).status;
                const isOptimal = tStat === "good" && dStat === "good";
                return (
                  <button
                    key={page.page_path}
                    type="button"
                    onClick={() => setSelectedPath(page.page_path)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${isSelected
                        ? "bg-[#004379]/10 text-[#004379] font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm truncate">{page.page_label}</div>
                      <div className="text-xs text-slate-500 truncate">{page.page_path}</div>
                    </div>
                    <span
                      title={isOptimal ? "SEO đạt chuẩn" : "Cần kiểm tra độ dài tiêu đề/mô tả"}
                      className={`size-2.5 rounded-full shrink-0 ${isOptimal ? "bg-emerald-500" : "bg-amber-400"
                        }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Live Previews + Form */}
        <div className="lg:col-span-8 space-y-5">
          {/* Live Preview Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Xem trước hiển thị — {current.page_label}
                </h2>
                <a
                  href={fullDisplayUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-[#004379] hover:underline inline-flex items-center gap-1 mt-0.5"
                >
                  {fullDisplayUrl}
                  <ExternalLink className="size-3" />
                </a>
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setPreviewTab("google-desktop")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${previewTab === "google-desktop"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  <Monitor className="size-3.5" />
                  Google Máy tính
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("google-mobile")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${previewTab === "google-mobile"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  <Smartphone className="size-3.5" />
                  Mobile
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("social")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${previewTab === "social"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  <Share2 className="size-3.5" />
                  Facebook / Zalo
                </button>
              </div>
            </div>

            {/* Google Preview */}
            {(previewTab === "google-desktop" || previewTab === "google-mobile") && (
              <div
                className={`rounded-xl border border-slate-200 bg-white p-4 ${previewTab === "google-mobile" ? "max-w-[380px]" : "w-full"
                  }`}
              >
                <div className="flex items-center gap-2.5 mb-1.5">
                  <div className="size-7 rounded-full border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={globalFavicon}
                      alt={SITE_NAME}
                      className="size-4 object-contain"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = "/favicon.svg";
                      }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 leading-tight">{SITE_NAME}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {domainDisplay}
                      {current.page_path === "/" ? "" : ` › ${current.page_path.replace(/^\//, "")}`}
                    </div>
                  </div>
                </div>
                <div className="text-[#1a0dab] text-lg font-medium leading-snug line-clamp-2 hover:underline cursor-pointer">
                  {current.meta_title || "Chưa nhập tiêu đề SEO"}
                </div>
                <p className="text-sm text-[#4d5156] mt-1 leading-relaxed line-clamp-2">
                  {current.meta_description || "Chưa nhập mô tả SEO cho trang này."}
                </p>
              </div>
            )}

            {/* Social Share Card Preview */}
            {previewTab === "social" && (
              <div className="max-w-[520px] rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <div className="aspect-[1.91/1] bg-slate-200 relative overflow-hidden">
                  <img
                    src={activeOgImg}
                    alt="Ảnh đại diện chia sẻ"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3.5 bg-white border-t border-slate-200">
                  <div className="text-xs uppercase tracking-wide text-slate-500">{domainDisplay}</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5 line-clamp-1">
                    {current.meta_title || SITE_NAME}
                  </div>
                  <div className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {current.meta_description}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Edit Form Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-5">
            {/* Focus Keyword */}
            <div className="space-y-1.5">
              <Label htmlFor="seo-keyword" className="text-sm font-medium text-slate-800">
                Cụm từ khóa chính
              </Label>
              <Input
                id="seo-keyword"
                value={current.focus_keyword}
                onChange={(e) => updateCurrent({ focus_keyword: e.target.value })}
                placeholder="VD: bất động sản đà nẵng"
              />
            </div>

            {/* Meta Title */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="seo-title" className="text-sm font-medium text-slate-800">
                  Tiêu đề SEO (Title)
                </Label>
                <span className={`text-xs font-medium ${titleEval.textClass}`}>
                  {current.meta_title.trim().length}/65 ký tự · {titleEval.label}
                </span>
              </div>
              <Input
                id="seo-title"
                value={current.meta_title}
                onChange={(e) => updateCurrent({ meta_title: e.target.value })}
                placeholder="VD: BDS Horizon — Bất động sản & Quy hoạch Đà Nẵng"
              />
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${titleEval.barClass}`}
                  style={{ width: `${titleEval.percent}%` }}
                />
              </div>
            </div>

            {/* Meta Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="seo-desc" className="text-sm font-medium text-slate-800">
                  Thẻ mô tả (Meta Description)
                </Label>
                <span className={`text-xs font-medium ${descEval.textClass}`}>
                  {current.meta_description.trim().length}/160 ký tự · {descEval.label}
                </span>
              </div>
              <Textarea
                id="seo-desc"
                rows={3}
                value={current.meta_description}
                onChange={(e) => updateCurrent({ meta_description: e.target.value })}
                placeholder="Mô tả ngắn gọn, hấp dẫn nội dung trang để tăng tỷ lệ nhấp trên Google..."
              />
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${descEval.barClass}`}
                  style={{ width: `${descEval.percent}%` }}
                />
              </div>
            </div>

            {/* OG Image */}
            <div className="space-y-2.5 pt-1 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-sm font-medium text-slate-800 flex items-center gap-1.5">
                  <ImageIcon className="size-4 text-[#004379]" />
                  Ảnh đại diện khi chia sẻ (OG Image)
                </Label>
                <span className="text-xs text-slate-500">Khuyến nghị 1200 × 630px</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <div className="w-full sm:w-44 aspect-[1.91/1] rounded-lg border border-slate-200 overflow-hidden bg-slate-100 shrink-0">
                  <img
                    src={activeOgImg}
                    alt="OG preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 w-full space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={ogInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadOg(e.target.files)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingOg}
                      onClick={() => ogInputRef.current?.click()}
                      className="gap-1.5"
                    >
                      {uploadingOg ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <UploadCloud className="size-4" />
                      )}
                      Tải ảnh từ máy
                    </Button>
                    {current.og_image && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => updateCurrent({ og_image: null })}
                        className="text-slate-600"
                      >
                        Dùng ảnh mặc định
                      </Button>
                    )}
                  </div>
                  <Input
                    value={current.og_image ?? ""}
                    onChange={(e) => updateCurrent({ og_image: e.target.value || null })}
                    placeholder="Hoặc dán URL ảnh (để trống sẽ dùng ảnh mặc định)"
                    className="text-xs h-9"
                  />
                </div>
              </div>
            </div>

            {/* Noindex switch */}
            <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100">
              <div>
                <div className="text-sm font-medium text-slate-800">
                  Ẩn trang này khỏi Google (noindex)
                </div>
                <div className="text-xs text-slate-500">
                  Chỉ bật nếu bạn muốn tạm ẩn trang khỏi kết quả tìm kiếm.
                </div>
              </div>
              <Switch
                checked={Boolean(current.noindex)}
                onCheckedChange={(checked) => updateCurrent({ noindex: checked })}
              />
            </div>

            {/* Quick SEO Checklist */}
            <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Kiểm tra nhanh SEO
              </div>
              <ul className="space-y-1.5">
                {seoChecks.map((check, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                    {check.ok ? (
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="size-4 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <span>{check.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

