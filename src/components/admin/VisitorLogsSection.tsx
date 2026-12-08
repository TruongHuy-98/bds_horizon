import { useState, useEffect, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  RefreshCw,
  Search,
  Laptop,
  Smartphone,
  Tablet,
  MapPin,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  VisitorLog,
  getVisitorLogs,
  getFriendlyPageName,
} from "@/lib/visitorTracking";
import { toast } from "sonner";

interface VisitorLogsSectionProps {
  isMock: boolean;
  pageSize?: number;
  onLogsUpdated?: () => void;
}

export function VisitorLogsSection({
  isMock,
  pageSize = 5,
  onLogsUpdated,
}: VisitorLogsSectionProps) {
  const [logs, setLogs] = useState<VisitorLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [deviceFilter, setDeviceFilter] = useState<"all" | "Desktop" | "Mobile" | "Tablet">("all");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await getVisitorLogs(isMock);
      setLogs(data);
    } catch (e) {
      console.error("Failed to load visitor logs:", e);
      toast.error("Không thể tải nhật ký truy cập");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [isMock]);

  const handleRefresh = async () => {
    await fetchLogs();
    if (onLogsUpdated) onLogsUpdated();
    toast.success("Đã làm mới nhật ký truy cập");
  };

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMinutes = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMinutes / 60);

      const timeStr = date.toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const dateStr = date.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      let relativeText = "";
      if (diffMinutes < 1) {
        relativeText = "Vừa xong";
      } else if (diffMinutes < 60) {
        relativeText = `${diffMinutes} phút trước`;
      } else if (diffHours < 24) {
        relativeText = `${diffHours} giờ trước`;
      } else {
        const days = Math.floor(diffHours / 24);
        relativeText = `${days} ngày trước`;
      }

      return {
        relative: relativeText,
        full: `${timeStr} · ${dateStr}`,
        isRecent: diffMinutes < 5,
      };
    } catch {
      return { relative: "Gần đây", full: isoString, isRecent: false };
    }
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (deviceFilter !== "all" && log.device !== deviceFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const friendlyName = getFriendlyPageName(log.page_path).toLowerCase();
        return (
          log.ip_address.toLowerCase().includes(q) ||
          log.location.toLowerCase().includes(q) ||
          log.page_path.toLowerCase().includes(q) ||
          friendlyName.includes(q) ||
          log.browser.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, deviceFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLogs = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, safePage, pageSize]);

  const renderDeviceIcon = (device: string) => {
    if (device === "Mobile") return <Smartphone className="size-3.5 text-muted-foreground shrink-0" />;
    if (device === "Tablet") return <Tablet className="size-3.5 text-muted-foreground shrink-0" />;
    return <Laptop className="size-3.5 text-muted-foreground shrink-0" />;
  };

  return (
    <div
      id="visitor-logs-table"
      className="rounded-xl border border-border/80 bg-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">Nhật ký truy cập gần đây</h3>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Trực tiếp
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Phiên truy cập thực của khách ghé thăm website (đã loại trừ các phiên quản trị).
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={handleRefresh}
          disabled={loading}
          className="h-8 px-3 text-xs border-border bg-background cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`size-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="px-5 py-3 bg-muted/20 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            placeholder="Tìm theo IP, vị trí, đường dẫn..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-9 h-9 bg-background border-border text-xs"
          />
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-muted/70 border border-border/60 self-start sm:self-auto">
          {(["all", "Desktop", "Mobile", "Tablet"] as const).map((dev) => (
            <button
              key={dev}
              type="button"
              onClick={() => {
                setDeviceFilter(dev);
                setCurrentPage(1);
              }}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                deviceFilter === dev
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {dev === "all" ? "Tất cả" : dev}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/35 hover:bg-muted/35 border-b border-border/60">
              <TableHead className="text-xs font-medium text-muted-foreground h-9 pl-5 w-[135px]">
                Thời gian
              </TableHead>
              <TableHead className="text-xs font-medium text-muted-foreground h-9 w-[155px]">
                IP &amp; Vị trí
              </TableHead>
              <TableHead className="text-xs font-medium text-muted-foreground h-9 w-[135px]">
                Thiết bị
              </TableHead>
              <TableHead className="text-xs font-medium text-muted-foreground h-9 pr-5">
                Trang truy cập
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={4} className="h-28 text-center text-xs text-muted-foreground">
                  Đang tải nhật ký truy cập...
                </TableCell>
              </TableRow>
            ) : paginatedLogs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-28 text-center text-xs text-muted-foreground">
                  Không có phiên truy cập nào khớp bộ lọc.
                </TableCell>
              </TableRow>
            ) : (
              paginatedLogs.map((log) => {
                const time = formatTime(log.visited_at);
                const pageTitle = getFriendlyPageName(log.page_path);
                return (
                  <TableRow
                    key={log.id}
                    className="border-b border-border/50 hover:bg-muted/25 transition-colors"
                  >
                    <TableCell className="pl-5 py-2.5 align-middle">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                        {time.isRecent && (
                          <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
                        )}
                        <span>{time.relative}</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                        {time.full}
                      </div>
                    </TableCell>

                    <TableCell className="py-2.5 align-middle">
                      <div className="font-mono text-xs text-foreground tabular-nums">
                        {log.ip_address}
                      </div>
                      <div className="inline-flex items-center gap-1 text-[11px] text-muted-foreground mt-0.5">
                        <MapPin className="size-3 shrink-0" />
                        <span className="truncate max-w-[125px]">{log.location}</span>
                      </div>
                    </TableCell>

                    <TableCell className="py-2.5 align-middle">
                      <div className="inline-flex items-center gap-1.5 text-xs text-foreground">
                        {renderDeviceIcon(log.device)}
                        <span>{log.device}</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{log.browser}</div>
                    </TableCell>

                    <TableCell className="pr-5 py-2.5 align-middle">
                      <a
                        href={log.page_path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex flex-col max-w-full"
                      >
                        <span className="text-xs font-medium text-foreground group-hover:text-primary transition-colors inline-flex items-center gap-1">
                          <span className="truncate max-w-[180px]">{pageTitle}</span>
                          <ExternalLink className="size-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground truncate max-w-[180px]">
                          {log.page_path}
                        </span>
                      </a>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Footer */}
      {!loading && filteredLogs.length > 0 && (
        <div className="px-5 py-3 border-t border-border/60 bg-muted/15 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="tabular-nums">
            Hiển thị {(safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, filteredLogs.length)} / {filteredLogs.length} phiên
          </span>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="size-8 border-border bg-background cursor-pointer"
              aria-label="Trang trước"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="px-2 font-medium text-foreground tabular-nums">
              {safePage} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="size-8 border-border bg-background cursor-pointer"
              aria-label="Trang sau"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
