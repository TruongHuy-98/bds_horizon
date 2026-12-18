import { useEffect, useRef, useState } from "react";
import { MapPin, X, Loader2, Search, Navigation } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DANANG_CENTER, DANANG_DISTRICT_COORDS } from "@/lib/danangGeo";
import { searchAddressProxy } from "@/lib/planningProxy";
import { useAddressSearch, type AddressSearchResult } from "@/hooks/useAddressSearch";

interface CoordinatePickerMapProps {
  latitude: number | null;
  longitude: number | null;
  district?: string;
  address?: string;
  onChange: (lat: number | null, lng: number | null) => void;
}

export function CoordinatePickerMap({
  latitude,
  longitude,
  district,
  address,
  onChange,
}: CoordinatePickerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [locatingAddr, setLocatingAddr] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const {
    query: searchQuery,
    setQuery: setSearchQuery,
    results: searchResults,
    isLoading: searching,
  } = useAddressSearch("");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let mounted = true;

    const init = async () => {
      try {
        const L = await import("leaflet");
        if (!mounted || !containerRef.current) return;
        leafletRef.current = L;

        const initialCenter: [number, number] =
          latitude && longitude
            ? [latitude, longitude]
            : DANANG_DISTRICT_COORDS[(district || "").toLowerCase()] || DANANG_CENTER;

        const map = L.map(containerRef.current, {
          zoomControl: true,
          minZoom: 5,
          maxZoom: 19,
        }).setView(initialCenter, latitude && longitude ? 16 : 13);

        L.tileLayer("https://mt1.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}", {
          maxZoom: 20,
          attribution: "© Google Maps",
        }).addTo(map);

        map.on("click", (e: any) => {
          const lat = Number(e.latlng.lat.toFixed(6));
          const lng = Number(e.latlng.lng.toFixed(6));
          onChange(lat, lng);
        });

        mapRef.current = map;
        setReady(true);

        // Fix Leaflet container sizing inside modals
        setTimeout(() => map.invalidateSize(), 250);
      } catch (err) {
        console.error("[CoordinatePickerMap] init error:", err);
      }
    };

    init();

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Sync pin position when latitude/longitude change
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    if (latitude && longitude) {
      if (!markerRef.current) {
        const pinIcon = L.divIcon({
          className: "coord-picker-pin",
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:#004379;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;">●</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        markerRef.current = L.marker([latitude, longitude], {
          icon: pinIcon,
          draggable: true,
        })
          .on("dragend", (e: any) => {
            const pos = e.target.getLatLng();
            onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
          })
          .addTo(map);
      } else {
        markerRef.current.setLatLng([latitude, longitude]);
      }
      map.flyTo([latitude, longitude], Math.max(map.getZoom(), 16), { duration: 0.5 });
    } else if (markerRef.current) {
      map.removeLayer(markerRef.current);
      markerRef.current = null;
    }
  }, [latitude, longitude, ready, onChange]);

  const handleSelectSuggestion = (item: AddressSearchResult) => {
    const lat = Number(parseFloat(item.lat).toFixed(6));
    const lng = Number(parseFloat(item.lon).toFixed(6));
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      onChange(lat, lng);
      setSearchQuery(item.display_name.split(",").slice(0, 2).join(", "));
      setShowDropdown(false);
    }
  };

  // Smart geocoding from the "Địa chỉ chính xác" input with progressive fallback
  const handleLocateFromAddress = async () => {
    const rawAddr = (address || "").trim();
    if (!rawAddr) {
      toast.info("Hãy nhập tên đường hoặc địa chỉ vào ô Địa chỉ phía trên trước.");
      return;
    }

    setLocatingAddr(true);
    try {
      const cleanStreet = rawAddr
        .split(",")[0]
        .replace(/^(số\s*\d+[a-z0-9/-]*\s*,?\s*)/i, "")
        .replace(/^đường\s+/i, "")
        .trim();

      const candidates = [
        `${rawAddr}, Đà Nẵng`,
        cleanStreet && district ? `${cleanStreet}, ${district}, Đà Nẵng` : "",
        cleanStreet ? `${cleanStreet}, Đà Nẵng` : "",
      ].filter((q, idx, arr) => Boolean(q) && arr.indexOf(q) === idx);

      let found: AddressSearchResult | null = null;
      for (const q of candidates) {
        const res = (await searchAddressProxy({ data: q })) as AddressSearchResult[];
        if (Array.isArray(res) && res.length > 0) {
          found = res[0];
          break;
        }
      }

      if (found) {
        const lat = Number(parseFloat(found.lat).toFixed(6));
        const lng = Number(parseFloat(found.lon).toFixed(6));
        onChange(lat, lng);
        toast.success(
          `Đã định vị: ${found.display_name.split(",").slice(0, 3).join(", ")}. Bạn có thể kéo ghim để chỉnh chính xác hơn.`,
        );
      } else {
        toast.warning(
          "Không tìm thấy chính xác tên đường này trên bản đồ. Thử gõ tên đường gần đó vào ô tìm kiếm hoặc click trực tiếp lên bản đồ.",
        );
      }
    } catch {
      toast.error("Không thể tìm địa chỉ lúc này. Bạn có thể click trực tiếp lên bản đồ.");
    } finally {
      setLocatingAddr(false);
    }
  };

  const handleFocusDistrict = () => {
    const map = mapRef.current;
    if (!map) return;
    const center =
      DANANG_DISTRICT_COORDS[(district || "").toLowerCase()] || DANANG_CENTER;
    map.flyTo(center, 14, { duration: 0.5 });
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <MapPin className="size-3.5 text-[#004379]" />
          Vị trí hiển thị trên Bản đồ BĐS (/ban-do)
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            onClick={handleLocateFromAddress}
            disabled={locatingAddr}
            className="h-7 px-2.5 text-xs bg-[#004379] hover:bg-[#003460] text-white gap-1.5"
          >
            {locatingAddr ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Navigation className="size-3" />
            )}
            Định vị theo địa chỉ
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleFocusDistrict}
            className="h-7 px-2.5 text-xs"
          >
            Về trung tâm {district || "Đà Nẵng"}
          </Button>
          {(latitude || longitude) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange(null, null)}
              className="h-7 px-2 text-xs text-slate-500"
            >
              <X className="size-3.5 mr-0.5" />
              Xóa
            </Button>
          )}
        </div>
      </div>

      {/* Quick Address Autocomplete Search */}
      <div className="relative">
        <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          onBlur={() => setTimeout(() => setShowDropdown(false), 180)}
          placeholder="Gõ nhanh tên đường, khu vực ở Đà Nẵng để bản đồ tự tìm (VD: Chơn Tâm 3, Nguyễn Phước Lan...)"
          className="h-8 pl-8 pr-8 text-xs border-slate-200 bg-white"
        />
        {searching && (
          <Loader2 className="size-3.5 animate-spin text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        )}

        {showDropdown && searchResults.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1 z-[500] bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
            {searchResults.slice(0, 6).map((item) => (
              <button
                key={item.place_id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelectSuggestion(item);
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-start gap-2 cursor-pointer"
              >
                <MapPin className="size-3.5 text-[#004379] shrink-0 mt-0.5" />
                <span className="text-slate-700 leading-snug line-clamp-2">
                  {item.display_name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative h-[220px] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
        <div ref={containerRef} className="w-full h-full z-0" />
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-50/80 text-xs text-slate-500">
            <Loader2 className="size-4 animate-spin mr-1.5" />
            Đang tải bản đồ...
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Input
          type="number"
          step="0.000001"
          placeholder="Vĩ độ (tự điền khi tìm hoặc chấm bản đồ)"
          value={latitude ?? ""}
          onChange={(e) => {
            const val = e.target.value === "" ? null : Number(e.target.value);
            onChange(val, longitude);
          }}
          className="h-8 text-xs"
        />
        <Input
          type="number"
          step="0.000001"
          placeholder="Kinh độ (tự điền khi tìm hoặc chấm bản đồ)"
          value={longitude ?? ""}
          onChange={(e) => {
            const val = e.target.value === "" ? null : Number(e.target.value);
            onChange(latitude, val);
          }}
          className="h-8 text-xs"
        />
      </div>
      <p className="text-xs text-slate-500">
        Nhấn <strong>Định vị theo địa chỉ</strong>, gõ tên đường vào ô tìm kiếm, hoặc click/kéo ghim trực tiếp trên bản đồ.
      </p>
    </div>
  );
}
