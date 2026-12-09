import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type ReportReason = "sold" | "wrong_price" | "fake_info" | "duplicate" | "other";

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: "sold", label: "BĐS đã bán / đã cho thuê" },
  { value: "wrong_price", label: "Sai giá bán hoặc diện tích" },
  { value: "fake_info", label: "Hình ảnh / thông tin không đúng thực tế" },
  { value: "duplicate", label: "Tin đăng trùng lặp hoặc spam" },
  { value: "other", label: "Lý do khác" },
];

interface ReportListingButtonProps {
  slug: string;
  title: string;
  listingType: "sale" | "rent";
}

export function ReportListingButton({ slug, title, listingType }: ReportListingButtonProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("sold");
  const [details, setDetails] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { error } = await (supabase as any).from("property_reports").insert({
        listing_slug: slug,
        listing_title: title,
        listing_type: listingType,
        reason,
        details: details.trim() || null,
        reporter_phone: phone.trim() || null,
        reporter_user_id: user?.id ?? null,
        status: "open",
      });
      if (error) throw error;

      toast.success("Cảm ơn bạn đã báo cáo!", {
        description: "Quản trị viên sẽ kiểm tra và xử lý tin đăng này sớm nhất.",
      });
      setDetails("");
      setPhone("");
      setReason("sold");
      setOpen(false);
    } catch (err: any) {
      console.error("[ReportListingButton] submit failed:", err);
      toast.error("Không gửi được báo cáo", {
        description: err?.message || "Vui lòng thử lại sau.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="w-full py-2 text-xs text-muted-foreground hover:text-destructive inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Flag className="size-3.5" />
          Báo cáo tin sai sự thật / đã bán
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Báo cáo tin đăng</DialogTitle>
          <DialogDescription className="text-xs line-clamp-2">
            {title}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-2">
            <p className="text-xs font-medium text-foreground">Chọn lý do báo cáo</p>
            <div className="space-y-1.5">
              {REPORT_REASONS.map((r) => (
                <label
                  key={r.value}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    reason === r.value
                      ? "border-primary bg-primary/5 text-foreground font-medium"
                      : "border-border/70 bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <input
                    type="radio"
                    name="report_reason"
                    value={r.value}
                    checked={reason === r.value}
                    onChange={() => setReason(r.value)}
                    className="accent-primary"
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground block">
              Mô tả thêm (không bắt buộc)
            </label>
            <Textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Ví dụ: Đã gọi hỏi chủ nhà báo bán từ tuần trước..."
              rows={3}
              maxLength={1000}
              className="text-xs resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground block">
              Số điện thoại của bạn (không bắt buộc)
            </label>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Để admin liên hệ xác minh nếu cần"
              maxLength={20}
              className="h-9 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              className="h-9 text-xs cursor-pointer"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting}
              className="h-9 text-xs bg-destructive hover:bg-destructive/90 text-destructive-foreground cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" /> Đang gửi...
                </>
              ) : (
                "Gửi báo cáo"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

