/**
 * Tọa độ trung tâm các quận/huyện Đà Nẵng và helper chuẩn hóa tọa độ cho Bản đồ BĐS (/ban-do)
 */
export const DANANG_CENTER: [number, number] = [16.0678, 108.2208];

export const DANANG_DISTRICT_COORDS: Record<string, [number, number]> = {
  "hải châu": [16.0609, 108.2208],
  "sơn trà": [16.0868, 108.2485],
  "ngũ hành sơn": [16.0175, 108.2528],
  "thanh khê": [16.0652, 108.1875],
  "liên chiểu": [16.0772, 108.1462],
  "cẩm lệ": [16.0138, 108.2035],
  "hòa vang": [16.0195, 108.0825],
};

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Trả về tọa độ hiển thị trên bản đồ:
 * - Nếu tin có latitude/longitude thật -> dùng chính xác (isApproximate = false)
 * - Nếu chưa có -> ước lượng theo quận/huyện + độ lệch nhỏ cố định theo id/slug để các ghim không chồng đè 100%
 */
export function resolveListingCoords(item: {
  id: string;
  slug?: string;
  district?: string;
  location?: string;
  latitude?: number | null;
  longitude?: number | null;
}): { lat: number; lng: number; isApproximate: boolean } {
  if (
    typeof item.latitude === "number" &&
    typeof item.longitude === "number" &&
    Number.isFinite(item.latitude) &&
    Number.isFinite(item.longitude) &&
    item.latitude !== 0 &&
    item.longitude !== 0
  ) {
    return { lat: item.latitude, lng: item.longitude, isApproximate: false };
  }

  const haystack = `${item.district || ""} ${item.location || ""}`.toLowerCase();
  let base = DANANG_CENTER;
  for (const [key, coords] of Object.entries(DANANG_DISTRICT_COORDS)) {
    if (haystack.includes(key)) {
      base = coords;
      break;
    }
  }

  const seed = hashString(item.slug || item.id || "danang");
  const angle = ((seed % 360) * Math.PI) / 180;
  const radius = 0.004 + ((seed % 100) / 100) * 0.011; // ~400m - 1.5km around district center

  return {
    lat: Number((base[0] + Math.sin(angle) * radius).toFixed(6)),
    lng: Number((base[1] + Math.cos(angle) * radius).toFixed(6)),
    isApproximate: true,
  };
}

