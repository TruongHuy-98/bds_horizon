import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Phone, RotateCcw, Search, Trash2, Inbox } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

type LeadStatus = "new" | "contacted" | "closed";

interface LeadRow {
  id: string;
  created_at: string;
  listing_slug: string;
  listing_title: string | null;
  listing_type: "sale" | "rent";
  lead_type: "viewing" | "callback";
  name: string | null;
  phone: string;
  preferred_date: string | null;
  preferred_slot: string | null;
  note: string | null;
  status: LeadStatus;
}

const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "Mới",
  contacted: "Đã liên hệ",
  closed: "Đã xử lý",
};

const STATUS_DOT: Record<LeadStatus, string> = {
  new: "bg-amber-500",
  contacted: "bg-sky-500",
  closed: "bg-emerald-600",
};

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

export function LeadsManager() {
  const { isAdmin } = useAuth();
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<"all" | LeadStatus>("all");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await (supabase as any)
        .from("property_leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      setLeads((data as LeadRow[]) || []);
    } catch (err: any) {
      console.error("[LeadsManager] load failed:", err);
      setLoadError(err?.message || "Không tải được danh sách khách quan tâm");
      setLeads([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: LeadStatus) => {
    const prev = leads;
    setLeads((list) => list.map((l) => (l.id === id ? { ...l, status } : l)));
    const { error } = await (supabase as any).from("property_leads").update({ status }).eq("id", id);
    if (error) {
      setLeads(prev);
      toast.error(`Không cập nhật được trạng thái: ${error.message}`);
    }
  };

  const removeLead = async (id: string) => {
    if (!confirm("Xóa yêu cầu này khỏi danh sách?")) return;
    const { error } = await (supabase as any).from("property_leads").delete().eq("id", id);
    if (error) {
      toast.error(`Không xóa được: ${error.message}`);
      return;
    }
    setLeads((list) => list.filter((l) => l.id !== id));
    toast.success("Đã xóa yêu cầu");
  };

  const counts = useMemo(
    () => ({
      all: leads.length,
      new: leads.filter((l) => l.status === "new").length,
      contacted: leads.filter((l) => l.status === "contacted").length,
      closed: leads.filter((l) => l.status === "closed").length,
    }),
    [leads],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (tab !== "all" && l.status !== tab) return false;
      if (!q) return true;
      return (
        (l.name || "").toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        (l.listing_title || "").toLowerCase().includes(q) ||
        l.listing_slug.toLowerCase().includes(q)
      );
    });
  }, [leads, tab, search]);

  const tabs: { key: "all" | LeadStatus; label: string }[] = [
    { key: "all", label: "Tất cả" },
    { key: "new", label: "Mới" },
    { key: "contacted", label: "Đã liên hệ" },
    { key: "closed", label: "Đã xử lý" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-semibold text-foreground text-xl tracking-tight">Khách quan tâm</h2>
          <p className="text-xs text-muted-foreground">
            {isAdmin
              ? "Yêu cầu đặt lịch xem nhà và gọi lại tư vấn gửi từ toàn bộ tin đăng trên sàn."
              : "Yêu cầu đặt lịch xem nhà và gọi lại tư vấn gửi từ các tin đăng của bạn."}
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
              {t.key === "new" && counts.new > 0 && (
                <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
              )}
              <span>{t.label}</span>
              <span
                className={`text-xs tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                  t.key === "new" && counts.new > 0
                    ? "bg-amber-50 text-amber-700"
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
              placeholder="Tìm theo tên, số điện thoại hoặc tin đăng..."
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
              {loadError}. Nếu bạn chưa chạy file SQL <span className="font-mono">20261208000000_buyer_experience.sql</span>{" "}
              trên Supabase thì cần chạy trước.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <Inbox className="size-10 mx-auto text-muted-foreground/40 stroke-[1.5]" />
            <p className="text-sm font-semibold text-foreground">Chưa có yêu cầu nào</p>
            <p className="text-xs text-muted-foreground">
              Khi khách đặt lịch xem nhà hoặc xin gọi lại trên trang chi tiết tin đăng, yêu cầu sẽ hiện ở đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {filtered.map((l) => {
              const detailPath =
                l.listing_type === "rent" ? `/nha-dat-cho-thue/${l.listing_slug}` : `/nha-dat-ban/${l.listing_slug}`;
              return (
                <div
                  key={l.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_150px_44px] gap-3 lg:gap-4 lg:items-center hover:bg-muted/20 transition-colors"
                >
                  {/* Khách */}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {l.name || "Khách chưa để tên"}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                        {relativeTime(l.created_at)}
                      </span>
                    </div>
                    <a
                      href={`tel:${l.phone}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline tabular-nums"
                    >
                      <Phone className="size-3" />
                      {l.phone}
                    </a>
                  </div>

                  {/* Tin + lịch hẹn */}
                  <div className="min-w-0 space-y-1">
                    <a
                      href={detailPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-foreground hover:text-primary transition-colors line-clamp-1"
                    >
                      {l.listing_title || l.listing_slug}
                    </a>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span
                        className={`font-medium px-1.5 py-0.5 rounded ${
                          l.lead_type === "viewing" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {l.lead_type === "viewing" ? "Đặt lịch xem nhà" : "Gọi lại tư vấn"}
                      </span>
                      {l.lead_type === "viewing" && l.preferred_date && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <CalendarDays className="size-3" />
                          {new Date(l.preferred_date).toLocaleDateString("vi-VN")}
                          {l.preferred_slot ? ` · ${l.preferred_slot}` : ""}
                        </span>
                      )}
                    </div>
                    {l.note && <p className="text-xs text-muted-foreground line-clamp-2">“{l.note}”</p>}
                  </div>

                  {/* Trạng thái */}
                  <div className="flex items-center gap-2">
                    <span className={`size-1.5 rounded-full shrink-0 ${STATUS_DOT[l.status]}`} />
                    <Select value={l.status} onValueChange={(v) => updateStatus(l.id, v as LeadStatus)}>
                      <SelectTrigger className="h-8 w-full text-xs border-border bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(STATUS_LABEL) as LeadStatus[]).map((s) => (
                          <SelectItem key={s} value={s}>
                            {STATUS_LABEL[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Xóa (chỉ admin) */}
                  <div className="flex justify-end">
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeLead(l.id)}
                        className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        title="Xóa yêu cầu"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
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

