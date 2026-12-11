import { useEffect, useRef, useState } from "react";
import { MapPin, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DANANG_CENTER, DANANG_DISTRICT_COORDS } from "@/lib/danangGeo";

interface CoordinatePickerMapProps {
  latitude: number | null;
  longitude: number | null;
  district?: string;
  onChange: (lat: number | null, lng: number | null) => void;
}

export function CoordinatePickerMap({
  latitude,
  longitude,
  district,
  onChange,
}: CoordinatePickerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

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
        }).setView(initialCenter, latitude && longitude ? 15 : 13);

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
      map.panTo([latitude, longitude]);
    } else if (markerRef.current) {
      map.removeLayer(markerRef.current);
      markerRef.current = null;
    }
  }, [latitude, longitude, ready, onChange]);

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
        <div className="flex items-center gap-1.5">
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
          placeholder="Vĩ độ (VD: 16.067800)"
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
          placeholder="Kinh độ (VD: 108.220800)"
          value={longitude ?? ""}
          onChange={(e) => {
            const val = e.target.value === "" ? null : Number(e.target.value);
            onChange(latitude, val);
          }}
          className="h-8 text-xs"
        />
      </div>
      <p className="text-xs text-slate-500">
        Click trực tiếp lên bản đồ hoặc kéo ghim để chấm đúng vị trí lô đất/căn nhà.
      </p>
    </div>
  );
}

