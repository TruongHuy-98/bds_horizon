import { useMemo, useState } from "react";
import { Calculator } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

interface LoanCalculatorProps {
  /** Giá bán, đơn vị: tỷ đồng */
  priceBillion: number;
  className?: string;
}

type RepaymentMethod = "annuity" | "equal-principal";

export function formatVnd(amount: number): string {
  if (!Number.isFinite(amount)) return "—";
  const abs = Math.abs(amount);
  if (abs >= 1e9) return `${(amount / 1e9).toFixed(2).replace(".", ",")} tỷ`;
  if (abs >= 1e6) return `${Math.round(amount / 1e6).toLocaleString("vi-VN")} triệu`;
  return `${Math.round(amount).toLocaleString("vi-VN")} ₫`;
}

export function LoanCalculator({ priceBillion, className = "" }: LoanCalculatorProps) {
  const initialPrice = priceBillion > 0 ? priceBillion : 3;
  const [price, setPrice] = useState<number>(initialPrice);
  const [loanPct, setLoanPct] = useState(70);
  const [rate, setRate] = useState(9);
  const [years, setYears] = useState(20);
  const [method, setMethod] = useState<RepaymentMethod>("annuity");

  const result = useMemo(() => {
    const priceVnd = Math.max(0, price) * 1e9;
    const loan = priceVnd * (loanPct / 100);
    const own = priceVnd - loan;
    const n = Math.max(1, Math.round(years * 12));
    const r = rate / 100 / 12;

    if (loan <= 0) {
      return { loan, own, first: 0, last: 0, interest: 0, total: 0 };
    }

    if (method === "annuity") {
      const monthly = r === 0 ? loan / n : (loan * r) / (1 - Math.pow(1 + r, -n));
      const total = monthly * n;
      return { loan, own, first: monthly, last: monthly, interest: total - loan, total };
    }

    // Gốc chia đều, lãi tính trên dư nợ giảm dần
    const principalMonthly = loan / n;
    const first = principalMonthly + loan * r;
    const last = principalMonthly + principalMonthly * r;
    const interest = loan * r * ((n + 1) / 2);
    return { loan, own, first, last, interest, total: loan + interest };
  }, [price, loanPct, rate, years, method]);

  const principalShare = result.total > 0 ? Math.round((result.loan / result.total) * 100) : 100;

  return (
    <section className={`rounded-2xl border border-border/80 bg-card ${className}`}>
      <div className="px-5 py-4 border-b border-border/60 flex items-center gap-2.5">
        <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <Calculator className="size-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground leading-tight">Tính khoản vay mua nhà</h2>
          <p className="text-xs text-muted-foreground">Ước tính số tiền trả hàng tháng khi vay ngân hàng</p>
        </div>
      </div>

      <div className="p-5 grid md:grid-cols-2 gap-6">
        {/* Inputs */}
        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="loan-price" className="text-xs font-medium text-muted-foreground">
              Giá trị bất động sản (tỷ đồng)
            </Label>
            <Input
              id="loan-price"
              type="number"
              min={0}
              step={0.1}
              value={Number.isFinite(price) ? price : 0}
              onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
              className="h-10 text-sm tabular-nums"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <Label className="font-medium text-muted-foreground">Số tiền vay</Label>
              <span className="font-semibold text-foreground tabular-nums">
                {loanPct}% · {formatVnd(result.loan)}
              </span>
            </div>
            <Slider value={[loanPct]} min={0} max={90} step={5} onValueChange={([v]) => setLoanPct(v)} />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <Label className="font-medium text-muted-foreground">Lãi suất / năm</Label>
              <span className="font-semibold text-foreground tabular-nums">
                {rate.toFixed(1).replace(".", ",")}%
              </span>
            </div>
            <Slider value={[rate]} min={4} max={16} step={0.1} onValueChange={([v]) => setRate(v)} />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <Label className="font-medium text-muted-foreground">Thời hạn vay</Label>
              <span className="font-semibold text-foreground tabular-nums">{years} năm</span>
            </div>
            <Slider value={[years]} min={5} max={35} step={1} onValueChange={([v]) => setYears(v)} />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">Phương thức trả nợ</Label>
            <div className="inline-flex w-full p-0.5 rounded-lg bg-muted/70 border border-border/60">
              {(
                [
                  { key: "annuity", label: "Gốc + lãi đều" },
                  { key: "equal-principal", label: "Gốc đều, lãi giảm dần" },
                ] as const
              ).map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMethod(m.key)}
                  className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    method === m.key
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Result */}
        <div className="rounded-xl bg-muted/40 border border-border/60 p-5 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              {method === "annuity" ? "Trả hàng tháng" : "Trả tháng đầu tiên"}
            </p>
            <p className="text-3xl font-bold text-primary tabular-nums tracking-tight">
              {formatVnd(result.first)}
            </p>
            {method === "equal-principal" && result.last > 0 && (
              <p className="text-xs text-muted-foreground tabular-nums">
                Giảm dần về {formatVnd(result.last)} ở tháng cuối
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="h-2 w-full rounded-full bg-amber-200/80 overflow-hidden">
              <div className="h-full bg-primary rounded-full" style={{ width: `${principalShare}%` }} />
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-primary" /> Gốc
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-300" /> Lãi
              </span>
            </div>
          </div>

          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Vốn tự có cần chuẩn bị</dt>
              <dd className="font-semibold text-foreground tabular-nums">{formatVnd(result.own)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Tổng tiền lãi</dt>
              <dd className="font-semibold text-foreground tabular-nums">{formatVnd(result.interest)}</dd>
            </div>
            <div className="flex justify-between gap-3 pt-2 border-t border-border/60">
              <dt className="text-muted-foreground">Tổng gốc + lãi phải trả</dt>
              <dd className="font-bold text-foreground tabular-nums">{formatVnd(result.total)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <p className="px-5 pb-4 text-[11px] text-muted-foreground leading-relaxed">
        Kết quả mang tính tham khảo với lãi suất cố định. Lãi suất, ân hạn và điều kiện giải ngân thực tế phụ
        thuộc từng ngân hàng.
      </p>
    </section>
  );
}

