import { useState } from "react";
import { CalendarDays, CheckCircle2, Loader2, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContactConsentCheckbox } from "@/components/site/ContactConsentCheckbox";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { logConsent } from "@/lib/consent";
import type { ListingItem } from "@/data/listingsData";

type LeadMode = "viewing" | "callback";

const TIME_SLOTS = [
  { key: "morning", label: "Sáng", hint: "8h – 11h" },
  { key: "afternoon", label: "Chiều", hint: "13h – 17h" },
  { key: "evening", label: "Tối", hint: "18h – 20h" },
] as const;

const PHONE_REGEX = /^(0|\+84)\d{8,10}$/;

function todayIso() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split("T")[0];
}

export function ViewingRequestForm({ listing }: { listing: ListingItem }) {
  const { user, profile } = useAuth();
  const [mode, setMode] = useState<LeadMode>("viewing");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState<(typeof TIME_SLOTS)[number]["key"]>("morning");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const resetForm = () => {
    setName("");
    setPhone("");
    setDate("");
    setSlot("morning");
    setNote("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanPhone = phone.replace(/[\s.\-()]/g, "");
    if (!PHONE_REGEX.test(cleanPhone)) {
      toast.error("Số điện thoại chưa đúng định dạng (ví dụ 0905123456)");
      return;
    }
    if (mode === "viewing" && !date) {
      toast.error("Vui lòng chọn ngày bạn muốn xem nhà");
      return;
    }

    setSubmitting(true);
    try {
      // Tra chủ tin (nếu tin nằm trong DB) để chuyển lead đúng người phụ trách
      let ownerId: string | null = null;
      try {
        const { data: row } = await supabase
          .from("properties")
          .select("created_by")
          .eq("slug", listing.slug)
          .maybeSingle();
        ownerId = row?.created_by ?? null;
      } catch {
        ownerId = null;
      }

      const slotInfo = TIME_SLOTS.find((s) => s.key === slot);
      const { error } = await (supabase as any).from("property_leads").insert({
        listing_slug: listing.slug,
        listing_title: listing.title,
        listing_type: listing.listingType,
        lead_type: mode,
        name: name.trim() || profile?.name || null,
        phone: cleanPhone,
        preferred_date: mode === "viewing" ? date : null,
        preferred_slot: mode === "viewing" && slotInfo ? `${slotInfo.label} (${slotInfo.hint})` : null,
        note: note.trim() || null,
        status: "new",
        user_id: user?.id ?? null,
        owner_id: ownerId,
      });
      if (error) throw error;

      void logConsent("contact_request", true, user?.id ?? null);
      setSent(true);
      resetForm();
      toast.success(mode === "viewing" ? "Đã gửi yêu cầu đặt lịch xem nhà" : "Đã gửi yêu cầu gọi lại tư vấn", {
        description: "Chuyên viên sẽ liên hệ với bạn trong thời gian sớm nhất.",
      });
    } catch (err) {
      console.error("[ViewingRequestForm] insert failed:", err);
      toast.error("Chưa gửi được yêu cầu", {
        description: `Vui lòng thử lại hoặc gọi trực tiếp ${listing.brokerPhone}.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="pt-4 border-t border-border/60">
        <div className="rounded-xl bg-emerald-50 border border-emerald-200/70 p-4 text-center space-y-2">
          <CheckCircle2 className="size-8 text-emerald-600 mx-auto" />
          <p className="text-sm font-semibold text-emerald-900">Đã nhận yêu cầu của bạn</p>
          <p className="text-xs text-emerald-800/80 leading-relaxed">
            Chuyên viên sẽ gọi lại để xác nhận lịch. Cần gấp? Gọi ngay {listing.brokerPhone}.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="text-xs font-medium text-emerald-800 underline underline-offset-2 cursor-pointer"
          >
            Gửi yêu cầu khác
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-4 border-t border-border/60 space-y-3">
      <div className="inline-flex w-full p-0.5 rounded-lg bg-muted/70 border border-border/60">
        <button
          type="button"
          onClick={() => setMode("viewing")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            mode === "viewing" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <CalendarDays className="size-3.5" /> Đặt lịch xem nhà
        </button>
        <button
          type="button"
          onClick={() => setMode("callback")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            mode === "callback" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Phone className="size-3.5" /> Gọi lại tư vấn
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <Input
          placeholder="Họ và tên của bạn"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          className="h-10 text-xs bg-muted/30"
        />
        <Input
          required
          type="tel"
          inputMode="tel"
          placeholder="Số điện thoại của bạn *"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          maxLength={20}
          className="h-10 text-xs bg-muted/30"
        />

        {mode === "viewing" && (
          <div className="space-y-2.5">
            <Input
              required
              type="date"
              min={todayIso()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-10 text-xs bg-muted/30"
              aria-label="Ngày xem nhà"
            />
            <div className="grid grid-cols-3 gap-1.5">
              {TIME_SLOTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSlot(s.key)}
                  className={`rounded-lg border px-2 py-1.5 text-center transition-colors cursor-pointer ${
                    slot === s.key
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border/70 bg-muted/20 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="block text-xs font-semibold">{s.label}</span>
                  <span className="block text-[10px] tabular-nums">{s.hint}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <Input
          placeholder={mode === "viewing" ? "Ghi chú thêm (không bắt buộc)" : "Bạn cần tư vấn điều gì?"}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          className="h-10 text-xs bg-muted/30"
        />
        <ContactConsentCheckbox />
        <Button
          type="submit"
          disabled={submitting}
          className="w-full h-10 font-semibold text-xs rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground shadow-xs mt-1"
        >
          {submitting ? (
            <>
              <Loader2 className="size-3.5 mr-1.5 animate-spin" /> Đang gửi...
            </>
          ) : mode === "viewing" ? (
            "Gửi yêu cầu đặt lịch"
          ) : (
            "Gửi yêu cầu gọi lại"
          )}
        </Button>
      </form>
    </div>
  );
}

