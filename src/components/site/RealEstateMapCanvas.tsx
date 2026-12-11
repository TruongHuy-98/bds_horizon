import { useEffect, useRef, useState } from "react";
import { Compass, Layers, Loader2, Map as MapIcon, Satellite } from "lucide-react";
import { toast } from "sonner";
import type { ListingItem } from "@/data/listingsData";
import { DANANG_CENTER } from "@/lib/danangGeo";

export interface MappedListing extends ListingItem {
  resolvedLat: number;
  resolvedLng: number;
  isApproximate: boolean;
}

interface RealEstateMapCanvasProps {
  listings: MappedListing[];
  selectedId: string | null;
  onSelectListing: (id: string) => void;
}

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function RealEstateMapCanvas({
  listings,
  selectedId,
  onSelectListing,
}: RealEstateMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const baseLayerRef = useRef<any>(null);
  const planningLayerRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);
  const markerByIdRef = useRef<Map<string, any>>(new Map());
  const userLocationMarkerRef = useRef<any>(null);

  const [mapReady, setMapReady] = useState(false);
  const [baseMode, setBaseMode] = useState<"street" | "satellite">("street");
  const [showPlanning, setShowPlanning] = useState(false);
  const [locating, setLocating] = useState(false);

  // Initialize Leaflet map (client-only)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let isMounted = true;

    const init = async () => {
      try {
        const L = await import("leaflet");
        if (!isMounted || !containerRef.current) return;
        leafletRef.current = L;

        const map = L.map(containerRef.current, {
          zoomControl: true,
          minZoom: 5,
          maxZoom: 19,
        }).setView(DANANG_CENTER, 12);

        mapRef.current = map;

        const streetLayer = L.tileLayer(
          "https://mt1.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}",
          {
            maxZoom: 20,
            attribution: "© Google Maps (Việt Nam)",
          },
        ).addTo(map);
        baseLayerRef.current = streetLayer;

        // Nhãn chủ quyền Hoàng Sa & Trường Sa
        const hoangSaIcon = L.divIcon({
          className: "sovereignty-badge",
          html: `<div style="background:#b91c1c;color:#fff;padding:3px 9px;border-radius:12px;font-size:11px;font-weight:700;border:1.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);white-space:nowrap;">🇻🇳 Quần đảo Hoàng Sa (TP. Đà Nẵng)</div>`,
          iconSize: [210, 26],
          iconAnchor: [105, 13],
        });
        L.marker([16.53, 112.02], { icon: hoangSaIcon, interactive: false }).addTo(map);

        const truongSaIcon = L.divIcon({
          className: "sovereignty-badge",
          html: `<div style="background:#b91c1c;color:#fff;padding:3px 9px;border-radius:12px;font-size:11px;font-weight:700;border:1.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);white-space:nowrap;">🇻🇳 Quần đảo Trường Sa (Tỉnh Khánh Hòa)</div>`,
          iconSize: [220, 26],
          iconAnchor: [110, 13],
        });
        L.marker([10.73, 115.82], { icon: truongSaIcon, interactive: false }).addTo(map);

        markersLayerRef.current = L.layerGroup().addTo(map);
        setMapReady(true);
      } catch (err) {
        console.error("[RealEstateMapCanvas] Leaflet init failed:", err);
      }
    };

    init();

    return () => {
      isMounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Switch Street / Satellite basemap
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }

    const tileUrl =
      baseMode === "satellite"
        ? "https://mt1.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}"
        : "https://mt1.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}";

    baseLayerRef.current = L.tileLayer(tileUrl, {
      maxZoom: 20,
      attribution: "© Google Maps (Việt Nam)",
    }).addTo(map);
    baseLayerRef.current.bringToBack();
  }, [baseMode, mapReady]);

  // Toggle optional Da Nang Planning overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    let cancelled = false;
    const togglePlanning = async () => {
      if (planningLayerRef.current) {
        map.removeLayer(planningLayerRef.current);
        planningLayerRef.current = null;
      }
      if (!showPlanning) return;
      try {
        const esri = await import("esri-leaflet");
        if (cancelled || !mapRef.current) return;
        planningLayerRef.current = esri
          .dynamicMapLayer({
            url: "https://gis.danang.gov.vn/arcgis/rest/services/QuyHoach/QuyHoachSuDungDat/MapServer",
            opacity: 0.55,
          })
          .addTo(map);
      } catch (err) {
        console.warn("[RealEstateMapCanvas] Could not load planning layer:", err);
      }
    };

    togglePlanning();
    return () => {
      cancelled = true;
    };
  }, [showPlanning, mapReady]);

  // Render price-pill markers whenever listings or selectedId change
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const group = markersLayerRef.current;
    if (!mapReady || !L || !map || !group) return;

    group.clearLayers();
    markerByIdRef.current.clear();

    listings.forEach((item) => {
      const isSelected = item.id === selectedId;
      const bgColor = isSelected
        ? "#004379"
        : item.isVip
          ? "#dc2626"
          : item.isVerified
            ? "#006a62"
            : "#1e293b";
      const scaleStyle = isSelected
        ? "transform:scale(1.12);box-shadow:0 0 0 3px rgba(0,67,121,0.28),0 6px 14px rgba(0,0,0,0.3);z-index:900;"
        : "box-shadow:0 2px 8px rgba(0,0,0,0.24);";

      const priceText = escapeHtml(item.priceLabel || "Thỏa thuận");
      const vipDot = item.isVip
        ? `<span style="display:inline-block;width:6px;height:6px;border-radius:9999px;background:#fde047;margin-right:4px;"></span>`
        : "";

      const icon = L.divIcon({
        className: "bds-price-pin",
        html: `<div style="display:inline-flex;align-items:center;justify-content:center;background:${bgColor};color:#ffffff;font-weight:700;font-size:12px;line-height:1;padding:6px 10px;border-radius:9999px;border:2px solid #ffffff;white-space:nowrap;cursor:pointer;transition:transform 0.15s ease;${scaleStyle}">${vipDot}${priceText}</div>`,
        iconSize: [0, 0],
        iconAnchor: [34, 15],
      });

      const detailHref =
        item.listingType === "rent"
          ? `/nha-dat-cho-thue/${item.slug}`
          : `/nha-dat-ban/${item.slug}`;

      const badgesHtml = [
        item.isVip
          ? `<span style="background:#dc2626;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;">VIP</span>`
          : "",
        item.isVerified
          ? `<span style="background:#006a62;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;">Xác thực</span>`
          : "",
        item.isApproximate
          ? `<span style="background:#f1f5f9;color:#475569;font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;">Vị trí theo quận</span>`
          : "",
      ]
        .filter(Boolean)
        .join(" ");

      const popupHtml = `
        <div style="width:260px;font-family:Inter,system-ui,sans-serif;overflow:hidden;">
          <a href="${escapeHtml(detailHref)}" style="display:block;text-decoration:none;color:inherit;">
            <div style="position:relative;height:132px;background:#e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:8px;">
              <img src="${escapeHtml(item.images[0] || "")}" alt="${escapeHtml(item.title)}" style="width:100%;height:100%;object-fit:cover;display:block;" />
              <div style="position:absolute;top:8px;left:8px;display:flex;gap:4px;flex-wrap:wrap;">${badgesHtml}</div>
            </div>
            <div style="font-size:13px;font-weight:700;color:#0f172a;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:6px;">
              ${escapeHtml(item.title)}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
              <span style="font-size:14px;font-weight:800;color:#004379;">${priceText}</span>
              <span style="font-size:12px;font-weight:600;color:#475569;">${item.area ? `${item.area} m²` : ""}</span>
            </div>
            <div style="font-size:11px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:8px;">
              ${escapeHtml(item.location)}
            </div>
            <div style="display:block;text-align:center;background:#004379;color:#fff;font-size:12px;font-weight:600;padding:7px 10px;border-radius:6px;">
              Xem chi tiết tin đăng →
            </div>
          </a>
        </div>
      `;

      const marker = L.marker([item.resolvedLat, item.resolvedLng], {
        icon,
        zIndexOffset: isSelected ? 1000 : item.isVip ? 500 : 100,
      })
        .bindPopup(popupHtml, { maxWidth: 280, closeButton: true, offset: [0, -10] })
        .on("click", () => {
          onSelectListing(item.id);
        });

      marker.addTo(group);
      markerByIdRef.current.set(item.id, marker);
    });
  }, [listings, selectedId, mapReady, onSelectListing]);

  // Pan & open popup when selectedId changes
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !selectedId) return;
    const marker = markerByIdRef.current.get(selectedId);
    if (!marker) return;

    const latLng = marker.getLatLng();
    map.flyTo(latLng, Math.max(map.getZoom(), 14), { duration: 0.65 });
    marker.openPopup();
  }, [selectedId, mapReady]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error("Trình duyệt không hỗ trợ định vị GPS.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;
        const map = mapRef.current;
        const L = leafletRef.current;
        if (!map || !L) return;

        if (userLocationMarkerRef.current) {
          map.removeLayer(userLocationMarkerRef.current);
        }
        const myIcon = L.divIcon({
          className: "my-location-dot",
          html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.25);"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        });
        userLocationMarkerRef.current = L.marker([latitude, longitude], { icon: myIcon })
          .bindPopup("Vị trí hiện tại của bạn")
          .addTo(map);
        map.flyTo([latitude, longitude], 15, { duration: 0.8 });
      },
      () => {
        setLocating(false);
        toast.error("Không thể lấy vị trí. Hãy cấp quyền vị trí cho trình duyệt.");
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="relative w-full h-[520px] lg:h-[640px] rounded-xl overflow-hidden border border-border bg-slate-100">
      <div ref={containerRef} className="w-full h-full z-0" />

      {!mapReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-50/90 z-10">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Đang tải bản đồ bất động sản...
          </div>
        </div>
      )}

      {/* Top-right Map Style & Planning Overlay Controls */}
      <div className="absolute top-3 right-3 z-[400] flex flex-wrap items-center gap-1.5">
        <div className="inline-flex rounded-lg bg-white/95 backdrop-blur border border-slate-200 p-0.5 shadow-sm">
          <button
            type="button"
            onClick={() => setBaseMode("street")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              baseMode === "street"
                ? "bg-[#004379] text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <MapIcon className="size-3.5" />
            Bản đồ
          </button>
          <button
            type="button"
            onClick={() => setBaseMode("satellite")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              baseMode === "satellite"
                ? "bg-[#004379] text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Satellite className="size-3.5" />
            Vệ tinh
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowPlanning((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border shadow-sm transition-colors cursor-pointer ${
            showPlanning
              ? "bg-[#006a62] text-white border-[#006a62]"
              : "bg-white/95 text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Layers className="size-3.5" />
          Quy hoạch
        </button>
      </div>

      {/* Bottom-left Geolocation & Legend */}
      <div className="absolute bottom-4 left-3 z-[400] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleLocateMe}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/95 backdrop-blur border border-slate-200 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50 transition-colors cursor-pointer"
        >
          {locating ? (
            <Loader2 className="size-3.5 animate-spin text-primary" />
          ) : (
            <Compass className="size-3.5 text-primary" />
          )}
          Vị trí của tôi
        </button>

        <div className="hidden sm:inline-flex items-center gap-3 px-3 py-1.5 rounded-lg bg-white/95 backdrop-blur border border-slate-200 text-xs text-slate-700 shadow-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-red-600" />
            VIP
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#006a62]" />
            Xác thực
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-slate-800" />
            Tin thường
          </span>
        </div>
      </div>
    </div>
  );
}

