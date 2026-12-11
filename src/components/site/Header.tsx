import { Link, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Menu, X, User, ShieldCheck, Building2, Award, LogOut, Sparkles, PlusCircle, ChevronDown, Heart, Map as MapIcon, MapPin } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useSavedListings } from "@/hooks/use-saved-listings";
import { HeaderProfileDropdown } from "@/components/profile/HeaderProfileDropdown";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 shrink-0">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden>
        <path d="M16 4L28 26H4L16 4Z" fill="var(--primary)" />
        <path d="M16 12L24 26H8L16 12Z" fill="var(--teal)" opacity="0.85" />
      </svg>
      <div className="leading-tight">
        <div className="text-sm font-bold tracking-tight text-primary">DA NANG</div>
        <div className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground">
          REAL ESTATE
        </div>
      </div>
    </Link>
  );
}

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [planningMenuOpen, setPlanningMenuOpen] = useState(false);
  const { user, role, isGuest, profile, openProfileModal, logout } = useAuth();
  const { count: savedCount } = useSavedListings();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isPlanningGroupActive = pathname === "/check-quy-hoach" || pathname === "/ban-do";

  const planningSubNav = [
    {
      label: "Tra cứu Quy hoạch",
      desc: "Bản đồ quy hoạch Đà Nẵng 2030–2050 & tiện ích",
      to: "/check-quy-hoach",
      icon: MapIcon,
    },
    {
      label: "Bản đồ Bất động sản",
      desc: "Tìm nhà đất bán & cho thuê trực tiếp trên bản đồ",
      to: "/ban-do",
      icon: MapPin,
    },
  ];

  // Core primary routes always visible on desktop
  const mainNav = [
    { label: "Nhà đất bán", to: "/nha-dat-ban" },
    { label: "Nhà đất cho thuê", to: "/nha-dat-cho-thue" },
    { label: "Dự án", to: "/du-an" },
    { label: "Check Quy Hoạch", to: "/check-quy-hoach", hasSubmenu: true },
    { label: "Tin tức", to: "/tin-tuc" },
  ];

  // Secondary routes displayed on xl+, or in a "Thêm" dropdown on lg
  const moreNav = [
    { label: "Pháp lý", to: "/phap-ly" },
    { label: "Luyện thi", to: "/on-thi" },
    { label: "Danh bạ Môi giới", to: "/moi-gioi" },
    { label: "Liên hệ", to: "/lien-he" },
  ];

  const fullNav = [...mainNav, ...moreNav];

  return (
    <header className="sticky top-0 z-50 glass border-b border-border/60">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        {/* Logo + Desktop Nav */}
        <div className="flex items-center gap-5 xl:gap-8 min-w-0">
          <Logo />
          <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5">
            {/* Primary links */}
            {mainNav.map((n) =>
              n.hasSubmenu ? (
                <div
                  key={n.label}
                  className="relative"
                  onMouseEnter={() => setPlanningMenuOpen(true)}
                  onMouseLeave={() => setPlanningMenuOpen(false)}
                >
                  <Link
                    to={n.to}
                    onClick={() => setPlanningMenuOpen(false)}
                    className={`inline-flex items-center gap-1 py-2 text-[13px] xl:text-sm transition-colors whitespace-nowrap cursor-pointer outline-none ${
                      isPlanningGroupActive
                        ? "font-semibold text-primary border-b-2 border-primary"
                        : "font-medium text-foreground/80 hover:text-primary"
                    }`}
                  >
                    {n.label}
                    <ChevronDown
                      className={`size-3.5 transition-transform duration-150 ${
                        planningMenuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </Link>

                  {planningMenuOpen && (
                    <div className="absolute left-0 top-full pt-1.5 z-50">
                      <div className="w-72 p-1.5 rounded-lg bg-card border border-border shadow-lg animate-in fade-in-0 zoom-in-95 duration-150">
                        {planningSubNav.map((sub) => (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setPlanningMenuOpen(false)}
                            className={`flex items-start gap-2.5 w-full px-3 py-2.5 rounded-md cursor-pointer transition-colors hover:bg-accent ${
                              pathname === sub.to ? "bg-primary/8 text-primary" : ""
                            }`}
                          >
                            <sub.icon className="size-4 mt-0.5 shrink-0 text-primary" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-foreground leading-tight">
                                {sub.label}
                              </div>
                              <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                                {sub.desc}
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={n.label}
                  to={n.to}
                  className="text-[13px] xl:text-sm font-medium text-foreground/80 hover:text-primary transition-colors whitespace-nowrap"
                  activeProps={{
                    className: "text-[13px] xl:text-sm font-semibold text-primary border-b-2 border-primary pb-1",
                  }}
                  activeOptions={{ exact: true }}
                >
                  {n.label}
                </Link>
              )
            )}

            {/* Direct links on wide screens (xl+) */}
            <div className="hidden xl:flex items-center gap-5">
              {moreNav.map((n) => (
                <Link
                  key={n.label}
                  to={n.to}
                  className="text-[13px] xl:text-sm font-medium text-foreground/80 hover:text-primary transition-colors whitespace-nowrap"
                  activeProps={{
                    className: "text-[13px] xl:text-sm font-semibold text-primary border-b-2 border-primary pb-1",
                  }}
                  activeOptions={{ exact: true }}
                >
                  {n.label}
                </Link>
              ))}
            </div>

            {/* Dropdown "Thêm" on medium desktop screens (1024px-1279px) */}
            <div className="hidden lg:flex xl:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-1 text-[13px] font-medium text-foreground/80 hover:text-primary transition-colors cursor-pointer outline-none py-1">
                    Thêm <ChevronDown className="size-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-44 bg-card border-border shadow-lg">
                  {moreNav.map((n) => (
                    <DropdownMenuItem key={n.label} asChild>
                      <Link to={n.to} className="w-full cursor-pointer text-xs font-medium py-2">
                        {n.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </nav>
        </div>

        {/* Desktop Right Actions */}
        <div className="hidden lg:flex items-center gap-2.5 xl:gap-3 shrink-0">
          <Link
            to="/tin-da-luu"
            title="Tin đã lưu"
            className="relative h-9 w-9 rounded-lg border border-border/80 bg-card hover:bg-muted text-foreground/80 hover:text-rose-500 flex items-center justify-center transition-colors"
          >
            <Heart className={`size-4 ${savedCount > 0 ? "fill-rose-500 text-rose-500" : ""}`} />
            {savedCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {savedCount > 99 ? "99+" : savedCount}
              </span>
            )}
          </Link>

          {!isGuest ? (
            <>
              {(role === "admin" || role === "broker") && (
                <Button
                  asChild
                  className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg h-9 px-3.5 font-medium transition-all shadow-sm text-xs gap-1.5"
                >
                  <Link to="/admin">
                    <PlusCircle className="size-3.5" />
                    Đăng tin
                  </Link>
                </Button>
              )}

              <HeaderProfileDropdown align="end" compact={true} />
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="text-xs xl:text-sm font-semibold text-foreground/80 hover:text-primary transition-colors whitespace-nowrap px-1"
              >
                Đăng nhập
              </Link>
              <Button
                asChild
                className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg h-9 px-3.5 font-medium transition-all shadow-sm text-xs gap-1.5"
              >
                <Link to="/auth">
                  <PlusCircle className="size-3.5" />
                  Đăng tin
                </Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile: Actions + Hamburger */}
        <div className="flex lg:hidden items-center gap-2">
          <Link
            to="/tin-da-luu"
            title="Tin đã lưu"
            className="relative h-9 w-9 rounded-md border border-border bg-card hover:bg-muted text-foreground/80 flex items-center justify-center transition-colors"
          >
            <Heart className={`size-4 ${savedCount > 0 ? "fill-rose-500 text-rose-500" : ""}`} />
            {savedCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {savedCount > 99 ? "99+" : savedCount}
              </span>
            )}
          </Link>

          {!isGuest ? (
            <HeaderProfileDropdown align="end" compact={true} showNameOnMobile={false} />
          ) : (
            <Button
              asChild
              className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-md h-8 px-3 text-xs"
            >
              <Link to="/auth">Đăng nhập</Link>
            </Button>
          )}

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="h-9 w-9 flex items-center justify-center rounded-md border border-border bg-card hover:bg-muted transition-colors cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-border bg-background/95 backdrop-blur-md max-h-[85vh] overflow-y-auto">
          <nav className="container-page py-4 flex flex-col gap-1">
            {/* If logged in on mobile, show rich user card */}
            {!isGuest && (
              <div className="p-3 mb-2 rounded-xl bg-muted/50 border border-border/80 flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <Avatar className="size-10 ring-2 ring-primary/20">
                    <AvatarImage src={profile?.avatar} alt={profile?.name} />
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
                      {profile?.name?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-foreground truncate">
                      {profile?.name || user?.email?.split("@")[0]}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {profile?.email || user?.email}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setMobileOpen(false);
                      openProfileModal();
                    }}
                    className="flex-1 text-xs h-8 gap-1.5"
                  >
                    <User className="size-3.5" /> Hồ sơ cá nhân
                  </Button>
                  {role !== "user" && (
                    <Button
                      asChild
                      size="sm"
                      className="flex-1 text-xs h-8 bg-teal-600 hover:bg-teal-700 text-white"
                      onClick={() => setMobileOpen(false)}
                    >
                      <Link to="/admin">Bảng Quản Trị</Link>
                    </Button>
                  )}
                </div>
              </div>
            )}

            {fullNav.map((n) =>
              (n as any).hasSubmenu ? (
                <div key={n.label} className="space-y-0.5 py-1">
                  <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {n.label}
                  </div>
                  <div className="pl-3 space-y-0.5">
                    {planningSubNav.map((sub) => (
                      <Link
                        key={sub.to}
                        to={sub.to}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium text-foreground/80 hover:text-primary hover:bg-accent transition-colors"
                        activeProps={{
                          className:
                            "flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-semibold text-primary bg-primary/5",
                        }}
                        activeOptions={{ exact: true }}
                      >
                        <sub.icon className="size-4 text-primary shrink-0" />
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : n.to ? (
                <Link
                  key={n.label}
                  to={n.to}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-3 py-3 rounded-md text-sm font-medium text-foreground/80 hover:text-primary hover:bg-accent transition-colors"
                  activeProps={{
                    className:
                      "flex items-center gap-2 px-3 py-3 rounded-md text-sm font-semibold text-primary bg-primary/5",
                  }}
                  activeOptions={{ exact: true }}
                >
                  {n.label}
                </Link>
              ) : (
                <a
                  key={n.label}
                  href={n.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-3 py-3 rounded-md text-sm font-medium text-foreground/80 hover:text-primary hover:bg-accent transition-colors"
                >
                  {n.label}
                </a>
              ),
            )}

            <div className="border-t border-border mt-2 pt-2 flex flex-col gap-1">
              {!isGuest ? (
                <button
                  onClick={async () => {
                    setMobileOpen(false);
                    await logout();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-3 rounded-md text-sm font-medium text-red-500 hover:bg-red-50/50 dark:hover:bg-red-950/20 text-left transition-colors"
                >
                  <LogOut className="size-4" />
                  Đăng xuất tài khoản
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-3 py-3 rounded-md text-sm font-medium text-foreground/75 hover:text-primary hover:bg-accent transition-colors"
                >
                  Đăng nhập / Đăng ký
                </Link>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
