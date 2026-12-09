import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, EyeOff, Flag, RotateCcw, Search, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { REPORT_REASONS, type ReportReason } from "@/components/listings/ReportListingButton";

type ReportStatus = "open" | "resolved" | "dismissed";

interface PropertyReportRow {
  id: string;
  created_at: string;
  listing_slug: string;
  listing_title: string | null;
  listing_type: "sale" | "rent";
  reason: ReportReason;
  details: string | null;
  reporter_phone: string | null;
  status: ReportStatus;
}

const REASON_MAP = Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label])) as Record<
  ReportReason,
  string
>;

function relativeTime(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Vừa xong";
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  return new Date(iso).toLocaleDateString("vi-VN");
}

export function ReportsManager() {
  const [reports, setReports] = useState<PropertyReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<"all" | ReportStatus>("open");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await (supabase as any)
        .from("property_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      setReports((data as PropertyReportRow[]) || []);
    } catch (err: any) {
      console.error("[ReportsManager] load failed:", err);
      setLoadError(err?.message || "Không tải được danh sách báo cáo");
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: ReportStatus) => {
    const prev = reports;
    setReports((list) => list.map((r) => (r.id === id ? { ...r, status } : r)));
    const { error } = await (supabase as any)
      .from("property_reports")
      .update({ status })
      .eq("id", id);
    if (error) {
      setReports(prev);
      toast.error(`Không cập nhật được: ${error.message}`);
    } else {
      toast.success(status === "resolved" ? "Đã đánh dấu đã xử lý" : "Đã bỏ qua báo cáo");
    }
  };

  const hideListingAndResolve = async (report: PropertyReportRow) => {
    if (!confirm(`Ẩn tin "${report.listing_title || report.listing_slug}" khỏi sàn và đánh dấu đã xử lý?`)) {
      return;
    }
    try {
      const { error: propErr } = await supabase
        .from("properties")
        .update({ published: false, status: "hidden" })
        .eq("slug", report.listing_slug);
      if (propErr) throw propErr;

      const { error: repErr } = await (supabase as any)
        .from("property_reports")
        .update({ status: "resolved" })
        .eq("id", report.id);
      if (repErr) throw repErr;

      setReports((list) =>
        list.map((r) => (r.id === report.id ? { ...r, status: "resolved" } : r)),
      );
      toast.success("Đã ẩn tin đăng khỏi sàn và đóng báo cáo!");
    } catch (err: any) {
      toast.error(`Lỗi khi ẩn tin: ${err.message}`);
    }
  };

  const removeReport = async (id: string) => {
    if (!confirm("Xóa báo cáo này?")) return;
    const { error } = await (supabase as any).from("property_reports").delete().eq("id", id);
    if (error) {
      toast.error(`Không xóa được: ${error.message}`);
      return;
    }
    setReports((list) => list.filter((r) => r.id !== id));
    toast.success("Đã xóa báo cáo");
  };

  const counts = useMemo(
    () => ({
      all: reports.length,
      open: reports.filter((r) => r.status === "open").length,
      resolved: reports.filter((r) => r.status === "resolved").length,
      dismissed: reports.filter((r) => r.status === "dismissed").length,
    }),
    [reports],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (tab !== "all" && r.status !== tab) return false;
      if (!q) return true;
      return (
        (r.listing_title || "").toLowerCase().includes(q) ||
        r.listing_slug.toLowerCase().includes(q) ||
        (r.details || "").toLowerCase().includes(q) ||
        (REASON_MAP[r.reason] || "").toLowerCase().includes(q)
      );
    });
  }, [reports, tab, search]);

  const tabs: { key: "all" | ReportStatus; label: string }[] = [
    { key: "open", label: "Chờ xử lý" },
    { key: "resolved", label: "Đã xử lý" },
    { key: "dismissed", label: "Đã bỏ qua" },
    { key: "all", label: "Tất cả" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-semibold text-foreground text-xl tracking-tight">Báo cáo tin đăng</h2>
          <p className="text-xs text-muted-foreground">
            Xử lý phản ánh của người dùng về tin đã bán, sai giá hoặc thông tin không chính xác.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={load}
          disabled={loading}
          className="h-9 px-3 text-xs border-border bg-card cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className={`size-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </Button>
      </div>

      <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
        {/* Tabs */}
        <div className="flex items-center gap-1 px-4 sm:px-5 border-b border-border/70 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-3 -mb-px text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                tab === t.key
                  ? "border-primary text-primary font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.key === "open" && counts.open > 0 && (
                <span className="size-1.5 rounded-full bg-rose-500 shrink-0" />
              )}
              <span>{t.label}</span>
              <span
                className={`text-xs tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                  t.key === "open" && counts.open > 0
                    ? "bg-rose-50 text-rose-700"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {counts[t.key]}
              </span>
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="px-4 sm:px-5 py-3 bg-muted/20 border-b border-border/70">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Tìm theo tin đăng, lý do hoặc ghi chú..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 bg-background border-border text-xs"
            />
          </div>
        </div>

        {/* Body */}
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-muted/60 animate-pulse rounded-lg" />
            ))}
          </div>
        ) : loadError ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-semibold text-foreground">Chưa tải được dữ liệu</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {loadError}. Hãy chạy file SQL <span className="font-mono">20261209000000_marketplace_governance.sql</span>{" "}
              trên Supabase SQL Editor trước.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <Flag className="size-10 mx-auto text-muted-foreground/40 stroke-[1.5]" />
            <p className="text-sm font-semibold text-foreground">Không có báo cáo nào</p>
            <p className="text-xs text-muted-foreground">
              Các báo cáo tin sai / đã bán từ khách truy cập sẽ hiển thị tại đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {filtered.map((r) => {
              const detailPath =
                r.listing_type === "rent"
                  ? `/nha-dat-cho-thue/${r.listing_slug}`
                  : `/nha-dat-ban/${r.listing_slug}`;
              return (
                <div
                  key={r.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-muted/20 transition-colors"
                >
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/80">
                        {REASON_MAP[r.reason] || r.reason}
                      </span>
                      <a
                        href={detailPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-foreground hover:text-primary transition-colors line-clamp-1"
                      >
                        {r.listing_title || r.listing_slug}
                      </a>
                    </div>
                    {r.details && (
                      <p className="text-xs text-muted-foreground leading-relaxed">“{r.details}”</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                      <span>{relativeTime(r.created_at)}</span>
                      {r.reporter_phone && (
                        <>
                          <span>·</span>
                          <span>SĐT người báo: {r.reporter_phone}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {r.status === "open" && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => hideListingAndResolve(r)}
                          className="h-8 px-2.5 text-xs border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <EyeOff className="size-3.5 mr-1" /> Ẩn tin ngay
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatus(r.id, "resolved")}
                          className="h-8 px-2.5 text-xs border-border cursor-pointer"
                          title="Đánh dấu đã xử lý"
                        >
                          <CheckCircle2 className="size-3.5 mr-1 text-emerald-600" /> Xong
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => updateStatus(r.id, "dismissed")}
                          className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                          title="Bỏ qua báo cáo này"
                        >
                          <XCircle className="size-3.5 mr-1" /> Bỏ qua
                        </Button>
                      </>
                    )}
                    {r.status !== "open" && (
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          r.status === "resolved"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {r.status === "resolved" ? "Đã xử lý" : "Đã bỏ qua"}
                      </span>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeReport(r.id)}
                      className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                      title="Xóa báo cáo"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

