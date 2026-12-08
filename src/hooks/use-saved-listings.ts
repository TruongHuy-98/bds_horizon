import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const STORAGE_KEY = "bds_saved_listings";

export type SavedListingType = "sale" | "rent";

export interface SavedListingEntry {
  slug: string;
  type: SavedListingType;
  savedAt: number;
}

const EMPTY: SavedListingEntry[] = [];
const listeners = new Set<() => void>();
let cache: SavedListingEntry[] | null = null;

function readStorage(): SavedListingEntry[] {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed.filter(
      (x): x is SavedListingEntry =>
        x && typeof x.slug === "string" && (x.type === "sale" || x.type === "rent"),
    );
  } catch {
    return EMPTY;
  }
}

function writeStorage(list: SavedListingEntry[]) {
  cache = list;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
  listeners.forEach((l) => l());
}

function getSnapshot(): SavedListingEntry[] {
  if (cache === null) cache = readStorage();
  return cache;
}

function getServerSnapshot(): SavedListingEntry[] {
  return EMPTY;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cache = readStorage();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Tin yêu thích: lưu ở localStorage (khách chưa đăng nhập vẫn dùng được),
 * nếu đã đăng nhập thì đồng bộ thêm lên bảng `saved_properties` của Supabase.
 */
export function useSavedListings() {
  const { user } = useAuth();
  const saved = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const syncedUserRef = useRef<string | null>(null);

  // Đồng bộ 2 chiều một lần khi đăng nhập
  useEffect(() => {
    const userId = user?.id;
    if (!userId || syncedUserRef.current === userId) return;
    syncedUserRef.current = userId;

    (async () => {
      try {
        const { data, error } = await (supabase as any)
          .from("saved_properties")
          .select("listing_slug, listing_type, created_at")
          .eq("user_id", userId);
        if (error) throw error;

        const local = getSnapshot();
        const serverRows: any[] = Array.isArray(data) ? data : [];
        const serverSlugs = new Set(serverRows.map((r) => r.listing_slug as string));
        const localSlugs = new Set(local.map((l) => l.slug));

        // Đẩy tin chỉ có ở máy lên server
        const toUpload = local.filter((l) => !serverSlugs.has(l.slug));
        if (toUpload.length > 0) {
          await (supabase as any).from("saved_properties").upsert(
            toUpload.map((l) => ({
              user_id: userId,
              listing_slug: l.slug,
              listing_type: l.type,
            })),
            { onConflict: "user_id,listing_slug" },
          );
        }

        // Kéo tin chỉ có ở server về máy
        const toDownload: SavedListingEntry[] = serverRows
          .filter((r) => !localSlugs.has(r.listing_slug))
          .map((r) => ({
            slug: r.listing_slug as string,
            type: (r.listing_type === "rent" ? "rent" : "sale") as SavedListingType,
            savedAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
          }));
        if (toDownload.length > 0) {
          writeStorage([...local, ...toDownload]);
        }
      } catch (err) {
        console.warn("[saved-listings] Không đồng bộ được với Supabase:", err);
      }
    })();
  }, [user?.id]);

  const isSaved = useCallback((slug: string) => saved.some((s) => s.slug === slug), [saved]);

  const toggle = useCallback(
    async (slug: string, type: SavedListingType): Promise<boolean> => {
      const current = getSnapshot();
      const exists = current.some((s) => s.slug === slug);
      const nextState = !exists;

      writeStorage(
        exists
          ? current.filter((s) => s.slug !== slug)
          : [{ slug, type, savedAt: Date.now() }, ...current],
      );

      if (user?.id) {
        try {
          if (exists) {
            await (supabase as any)
              .from("saved_properties")
              .delete()
              .eq("user_id", user.id)
              .eq("listing_slug", slug);
          } else {
            await (supabase as any).from("saved_properties").upsert(
              { user_id: user.id, listing_slug: slug, listing_type: type },
              { onConflict: "user_id,listing_slug" },
            );
          }
        } catch (err) {
          console.warn("[saved-listings] Không lưu được lên Supabase:", err);
        }
      }
      return nextState;
    },
    [user?.id],
  );

  return { saved, count: saved.length, isSaved, toggle };
}

