import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useSavedListings, type SavedListingType } from "@/hooks/use-saved-listings";

interface SaveListingButtonProps {
  slug: string;
  type: SavedListingType;
  className?: string;
  size?: "sm" | "md";
}

export function SaveListingButton({ slug, type, className = "", size = "md" }: SaveListingButtonProps) {
  const { isSaved, toggle } = useSavedListings();
  const saved = isSaved(slug);
  const dim = size === "sm" ? "h-8 w-8" : "h-9 w-9";

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nowSaved = await toggle(slug, type);
    if (nowSaved) {
      toast.success("Đã lưu vào tin yêu thích", {
        action: { label: "Xem danh sách", onClick: () => (window.location.href = "/tin-da-luu") },
      });
    } else {
      toast.info("Đã bỏ khỏi tin yêu thích");
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      title={saved ? "Bỏ lưu" : "Lưu tin"}
      className={`${dim} rounded-full flex items-center justify-center transition-colors shadow backdrop-blur-sm cursor-pointer ${
        saved ? "bg-rose-500 text-white" : "bg-black/50 hover:bg-black/70 text-white"
      } ${className}`}
    >
      <Heart className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
    </button>
  );
}

