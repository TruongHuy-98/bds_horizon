import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { HeaderProfileDropdown } from "@/components/profile/HeaderProfileDropdown";
import { toast } from "sonner";
import {
  Trash2,
  Inbox,
  Flag,
  LogOut,
  Plus,
  Home,
  Building2,
  Landmark,
  Newspaper,
  LayoutDashboard,
  Search,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Menu,
  X,
  ArrowUpRight,
  ShieldCheck,
  ChevronRight,
  Calendar,
  Layers,
  MapPin,
  Tag,
  DollarSign,
  Maximize2,
  User,
  UserCog,
  Activity,
  ArrowLeft,
  Eye,
  FileText,
  Users,
  CheckCircle,
  XCircle,
  GraduationCap,
  Clock,
  Award,
  HelpCircle,
  Check,
  FileSpreadsheet,
  Sparkles,
  BadgeCheck,
  Lock,
  Unlock,
  UserCheck,
  Shield,
  ShieldAlert,
  Filter,
  Star,
  Phone,
  Mail,
  CreditCard,
  FolderOpen,
  RotateCcw,
  Globe,
} from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import ImageUploader from "@/components/admin/ImageUploader";
import type { Json } from "@/integrations/supabase/types";
import { INITIAL_MOCK_EXAMS, ExamSet, ExamQuestion } from "@/data/mockExamsData";
import { INITIAL_MOCK_EXAM_RESULTS, ExamResult } from "@/data/mockExamResultsData";
import { SmartQuestionImporterModal } from "@/components/admin/SmartQuestionImporterModal";
import type { ParsedQuestion } from "@/lib/questionParser";
import NewsEditorModal, { NewsFormData } from "@/components/admin/NewsEditorModal";
import PropertyEditorModal, { PropertyFormData } from "@/components/admin/PropertyEditorModal";
import ProjectEditorModal, { ProjectFormData } from "@/components/admin/ProjectEditorModal";
import CategoryManagerModal from "@/components/admin/CategoryManagerModal";
import { LOCAL_USERS_DB, UserAccount, UserRole, BrokerPlanType, UserStatus } from "@/data/mockUsersData";
import { UserEditModal } from "@/components/admin/UserEditModal";
import { BrokerEditorModal } from "@/components/admin/BrokerEditorModal";
import { VisitorLogsSection } from "@/components/admin/VisitorLogsSection";
import { LeadsManager } from "@/components/admin/LeadsManager";
import { ReportsManager } from "@/components/admin/ReportsManager";
import { SeoSettingsManager } from "@/components/admin/SeoSettingsManager";
import {
  VisitorLog,
  getStoredVisitorLogs,
  recordVisitorLog,
  getVisitorStats,
} from "@/lib/visitorTracking";
import { compressDataUrl, compressImagesArray } from "@/lib/imageCompression";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  head: () => ({
    meta: [
      { title: "Quản trị | BDS Horizon" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80) +
  "-" +
  Math.random().toString(36).slice(2, 6);

type SectionKey = "overview" | "properties" | "projects" | "news" | "users" | "broker-plans" | "exams" | "exam-results" | "leads" | "reports" | "seo";
export type PropertyRow = Database["public"]["Tables"]["properties"]["Row"];
export type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
export type NewsPostRow = Database["public"]["Tables"]["news_posts"]["Row"];

/* ---------- Local DB Mock Helper for Offline Mode ---------- */
const safeSetLocalStorage = (key: string, list: any[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch (err: any) {
    console.warn(`LocalStorage quota exceeded when saving "${key}". Auto-pruning old heavy mock entries...`, err);

    // Prune oversized base64 in the current list
    const pruned = list.slice(0, 15).map((item, idx) => {
      if (idx >= 2) {
        const copy = { ...item };
        if (typeof copy.image_url === "string" && copy.image_url.startsWith("data:image/") && copy.image_url.length > 30000) {
          copy.image_url = "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&auto=format&fit=crop&q=60";
        }
        if (Array.isArray(copy.images)) {
          copy.images = copy.images.filter((img: any) => typeof img === "string" && !img.startsWith("data:image/"));
          if (copy.images.length === 0 && copy.image_url) copy.images = [copy.image_url];
        }
        return copy;
      }
      return item;
    });

    try {
      localStorage.setItem(key, JSON.stringify(pruned));
    } catch {
      // Also prune other mock keys
      const otherKeys = ["mock_properties", "mock_projects", "mock_news"].filter(k => k !== key);
      for (const k of otherKeys) {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 2) {
              localStorage.setItem(k, JSON.stringify(parsed.slice(0, 2)));
            }
          }
        } catch (_) {}
      }
      localStorage.setItem(key, JSON.stringify(pruned.slice(0, 5)));
    }
  }
};

const LOCAL_DB = {
  getProperties: (): PropertyRow[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem("mock_properties");
    if (!data) {
      const seed: any[] = [
        {
          id: "prop-1",
          title: "Căn hộ Luxury Horizon View Sông Hàn",
          slug: "can-ho-luxury-horizon-view-song-han",
          description: "Căn hộ cao cấp với tầm nhìn trực diện Sông Hàn và cầu Rồng. Thiết kế hiện đại tiêu chuẩn 5 sao, full nội thất cao cấp nhập khẩu từ Ý. Tích hợp đầy đủ các tiện ích bể bơi vô cực, gym, khu BBQ.",
          price_label: "4.5 tỷ",
          area: 85,
          address: "Trần Hưng Đạo, Sơn Trà",
          district: "Sơn Trà",
          property_type: "Căn hộ",
          image_url: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&auto=format&fit=crop&q=60",
          published: true,
          created_at: new Date().toISOString()
        },
        {
          id: "prop-2",
          title: "Biệt thự Đảo Kim Cương Hòa Xuân",
          slug: "biet-thu-dao-kim-cuong-hoa-xuan",
          description: "Biệt thự ven sông đắc địa, khu đô thị sinh thái Hòa Xuân. Gồm 5 phòng ngủ master, hồ bơi tràn bờ riêng, sân vườn rộng thoáng mát thích hợp nghỉ dưỡng gia đình.",
          price_label: "18 tỷ",
          area: 300,
          address: "Đảo Vip, Hòa Xuân, Cẩm Lệ",
          district: "Cẩm Lệ",
          property_type: "Biệt thự",
          image_url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&auto=format&fit=crop&q=60",
          published: true,
          created_at: new Date(Date.now() - 86400000).toISOString()
        },
        {
          id: "prop-3",
          title: "Đất nền dự án FPT City Đà Nẵng",
          slug: "dat-nen-du-an-fpt-city-da-nang",
          description: "Lô đất đẹp block V5 trục thông sát sông Cổ Cò, gần trường đại học FPT và trục chính Nam Kỳ Khởi Nghĩa. Hạ tầng hoàn thiện, sổ đỏ trao tay.",
          price_label: "3.2 tỷ",
          area: 108,
          address: "Khu đô thị FPT City, Ngũ Hành Sơn",
          district: "Ngũ Hành Sơn",
          property_type: "Đất nền",
          image_url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&auto=format&fit=crop&q=60",
          published: false,
          created_at: new Date(Date.now() - 172800000).toISOString()
        }
      ];
      safeSetLocalStorage("mock_properties", seed);
      return seed as PropertyRow[];
    }
    return JSON.parse(data);
  },
  saveProperty: (item: Omit<PropertyRow, "id" | "created_at" | "updated_at" | "created_by" | "images" | "tags" | "status" | "bathrooms" | "bedrooms" | "listing_type" | "price"> & { id?: string; updated_at?: string; created_by?: string | null; images?: any; tags?: string[] | null; status?: string | null; bathrooms?: number | null; bedrooms?: number | null; listing_type?: string | null; price?: number | null }): PropertyRow[] => {
    const list = LOCAL_DB.getProperties();
    if (item.id) {
      const index = list.findIndex(p => p.id === item.id);
      if (index !== -1) {
        list[index] = { ...list[index], ...item } as PropertyRow;
      }
    } else {
      const newItem: PropertyRow = {
        ...item,
        id: "prop-" + Math.random().toString(36).substring(2, 9),
        created_at: new Date().toISOString()
      } as PropertyRow;
      list.unshift(newItem);
    }
    safeSetLocalStorage("mock_properties", list);
    return list;
  },
  deleteProperty: (id: string): PropertyRow[] => {
    const list = LOCAL_DB.getProperties().filter(p => p.id !== id);
    safeSetLocalStorage("mock_properties", list);
    return list;
  },
  togglePublishProperty: (id: string): PropertyRow[] => {
    const list = LOCAL_DB.getProperties();
    const index = list.findIndex(p => p.id === id);
    if (index !== -1) {
      list[index].published = !list[index].published;
    }
    safeSetLocalStorage("mock_properties", list);
    return list;
  },

  // Projects
  getProjects: (): ProjectRow[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem("mock_projects");
    if (!data) {
      const seed: any[] = [
        {
          id: "proj-1",
          name: "Sun Cosmo Residence",
          slug: "sun-cosmo-residence",
          description: "Tổ hợp căn hộ cao cấp và nhà phố thương mại nằm ngay chân cầu Trần Thị Lý. View sông Hàn và trung tâm thành phố tuyệt đẹp, kiến trúc kết hợp truyền thống và hiện đại.",
          developer: "Sun Group",
          location: "Ngũ Hành Sơn, Đà Nẵng",
          scale: "3.5 ha, 2 tòa tháp",
          status: "Đang mở bán",
          price_from: "4 tỷ",
          image_url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800&auto=format&fit=crop&q=60",
          published: true,
          created_at: new Date().toISOString()
        },
        {
          id: "proj-2",
          name: "The Filmore Da Nang",
          slug: "the-filmore-da-nang",
          description: "Căn hộ hạng sang nằm bên bờ sông Hàn. Tiêu chuẩn căn hộ resort thông minh kết hợp phong cách sống nghệ thuật cao cấp với nhiều tiện ích đặc quyền.",
          developer: "Filmore Development",
          location: "Bạch Đằng, Hải Châu",
          scale: "25 tầng, 206 căn hộ",
          status: "Đang bàn giao",
          price_from: "5.5 tỷ",
          image_url: "https://images.unsplash.com/photo-1554469384-e58fac16e23a?w=800&auto=format&fit=crop&q=60",
          published: true,
          created_at: new Date(Date.now() - 86400000).toISOString()
        }
      ];
      safeSetLocalStorage("mock_projects", seed);
      return seed as ProjectRow[];
    }
    return JSON.parse(data);
  },
  saveProject: (item: Omit<ProjectRow, "id" | "created_at" | "updated_at" | "created_by" | "images"> & { id?: string; updated_at?: string; created_by?: string | null; images?: any }): ProjectRow[] => {
    const list = LOCAL_DB.getProjects();
    if (item.id) {
      const index = list.findIndex(p => p.id === item.id);
      if (index !== -1) {
        list[index] = { ...list[index], ...item } as ProjectRow;
      }
    } else {
      const newItem: ProjectRow = {
        ...item,
        id: "proj-" + Math.random().toString(36).substring(2, 9),
        created_at: new Date().toISOString()
      } as ProjectRow;
      list.unshift(newItem);
    }
    safeSetLocalStorage("mock_projects", list);
    return list;
  },
  deleteProject: (id: string): ProjectRow[] => {
    const list = LOCAL_DB.getProjects().filter(p => p.id !== id);
    safeSetLocalStorage("mock_projects", list);
    return list;
  },
  togglePublishProject: (id: string): ProjectRow[] => {
    const list = LOCAL_DB.getProjects();
    const index = list.findIndex(p => p.id === id);
    if (index !== -1) {
      list[index].published = !list[index].published;
    }
    safeSetLocalStorage("mock_projects", list);
    return list;
  },

  // News
  getNews: (): NewsPostRow[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem("mock_news");
    const legalSeed: any[] = [
      {
        id: "news-pl-1",
        title: "Hướng dẫn chi tiết quy trình sang tên sổ đỏ tại Đà Nẵng mới nhất 2026",
        slug: "huong-dan-chi-tiet-quy-trinh-sang-ten-so-do-tai-da-nang-2026",
        excerpt: "Toàn bộ hồ sơ, biểu phí, thuế thu nhập cá nhân, lệ phí trước bạ và quy trình 4 bước sang tên Giấy chứng nhận quyền sử dụng đất tại Văn phòng Đăng ký đất đai.",
        content: `## 1. Điều kiện thực hiện sang tên sổ đỏ hợp pháp
Để giao dịch chuyển nhượng, tặng cho hoặc thừa kế quyền sử dụng đất có hiệu lực pháp lý, bất động sản cần đáp ứng các tiêu chí sau:
- Đã được cấp Giấy chứng nhận quyền sử dụng đất, quyền sở hữu nhà ở và tài sản khác gắn liền với đất (Sổ đỏ / Sổ hồng).
- Đất không có tranh chấp khiếu nại hoặc đang trong quá trình thi hành án dân sự.
- Quyền sử dụng đất không bị kê biên để bảo đảm thi hành án.
- Đất còn trong thời hạn sử dụng theo quy định của Luật Đất đai hiện hành.

## 2. Bộ hồ sơ chuẩn bị sang tên sổ đỏ
Người chuyển nhượng và người nhận chuyển nhượng cần chuẩn bị đầy đủ các giấy tờ sau:
- Hợp đồng chuyển nhượng quyền sử dụng đất đã được công chứng chứng thực tại tổ chức hành nghề công chứng.
- Bản gốc Giấy chứng nhận quyền sử dụng đất (Sổ đỏ).
- Bản sao CCCD gắn chip và giấy xác nhận thông tin về cư trú của hai bên.
- Giấy chứng nhận đăng ký kết hôn (nếu tài sản chung vợ chồng) hoặc giấy xác nhận tình trạng hôn nhân độc thân.
- Tờ khai thuế thu nhập cá nhân và Tờ khai lệ phí trước bạ nhà đất theo mẫu hiện hành.

## 3. Quy trình 4 bước thực hiện tại Đà Nẵng
- Bước 1: Ký công chứng hợp đồng: Hai bên có mặt tại văn phòng công chứng trên địa bàn thành phố Đà Nẵng để kiểm tra bản chính và ký kết.
- Bước 2: Nộp hồ sơ tại Bộ phận Một cửa: Nộp tại Chi nhánh Văn phòng Đăng ký đất đai quận/huyện nơi có đất hoặc Trung tâm Hành chính công TP. Đà Nẵng.
- Bước 3: Thực hiện nghĩa vụ tài chính: Nhận thông báo thuế từ Chi cục Thuế và nộp thuế qua Kho bạc hoặc ứng dụng eTax Mobile.
- Bước 4: Nhận kết quả: Nộp biên lai xác nhận nộp thuế để nhận Sổ đỏ đã cập nhật biến động tên chủ sở hữu mới.

## 4. Các khoản thuế phí bắt buộc phải nộp
- Thuế thu nhập cá nhân (TNCN): 2% tính trên giá trị chuyển nhượng thực tế ghi trong hợp đồng (hoặc theo Bảng giá đất của UBND TP Đà Nẵng nếu giá ghi thấp hơn).
- Lệ phí trước bạ: 0.5% giá trị quyền sử dụng đất.
- Phí thẩm định hồ sơ & cấp đổi: Dao động từ 500.000đ - 1.500.000đ tùy loại hồ sơ.

## 5. Những lưu ý quan trọng để tránh bị trả hồ sơ
Đảm bảo thông tin nhân thân trên CCCD khớp hoàn toàn với thông tin trên Sổ đỏ. Trường hợp thửa đất có thay đổi hiện trạng diện tích do mở đường hoặc quy hoạch, cần đo đạc trích lục bản đồ địa chính trước khi nộp hồ sơ.`,
        author: "Luật sư Nguyễn Văn Hùng",
        category: "Pháp lý",
        category_id: "cat-phap-ly",
        cover_image: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=800&auto=format&fit=crop&q=60",
        published: true,
        published_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        tags: ["Pháp lý", "Sổ đỏ", "Đà Nẵng", "Thủ tục đất đai"],
        focus_keyword: "sang tên sổ đỏ đà nẵng",
        seo_title: "Quy trình sang tên sổ đỏ Đà Nẵng 2026 chuẩn xác nhất",
        seo_description: "Hướng dẫn trọn bộ thủ tục sang tên sổ đỏ tại Đà Nẵng, biểu thuế phí và cách xử lý hồ sơ nhanh chóng, đúng luật."
      },
      {
        id: "news-pl-2",
        title: "5 Rủi ro pháp lý cần lưu ý khi mua nhà đất dự án và cách phòng tránh",
        slug: "5-rui-ro-phap-ly-can-luu-y-khi-mua-nha-dat-du-an",
        excerpt: "Thẩm định hồ sơ pháp lý dự án là bước sống còn. Tìm hiểu 5 bẫy pháp lý phổ biến nhất: chưa có giấy phép xây dựng, sổ đỏ đang thế chấp ngân hàng và hợp đồng góp vốn lách luật.",
        content: `## 1. Dự án chưa đủ điều kiện mở bán và thiếu Giấy phép xây dựng
Nhiều chủ đầu tư chưa hoàn thành nghĩa vụ tài chính tiền sử dụng đất, chưa có Giấy phép xây dựng hoặc chưa nghiệm thu phần móng nhưng đã huy động vốn dưới hình thức Phiếu giữ chỗ, Thỏa thuận đặt cọc. Người mua đối mặt với nguy cơ dự án bị đình chỉ thi công vô thời hạn.

## 2. Chủ đầu tư thế chấp quyền sử dụng đất dự án tại Ngân hàng
Trước khi mở bán nhà ở hình thành trong tương lai, chủ đầu tư bắt buộc phải thực hiện thủ tục giải chấp một phần hoặc toàn bộ dự án tại ngân hàng, hoặc phải có văn bản đồng ý của ngân hàng cho phép bán kèm bảo lãnh bán hàng. Nếu không, người mua sẽ không thể làm sổ hồng sau khi nhận nhà.

## 3. Hợp đồng mua bán có điều khoản bất lợi, phạt cọc một chiều
Cần rà soát kỹ các điều khoản về:
- Thời hạn cam kết bàn giao nhà và mức phạt chậm bàn giao (thông thường từ 0.05%/ngày).
- Thời hạn cam kết nộp hồ sơ làm sổ hồng cho khách hàng.
- Tiêu chuẩn hoàn thiện thực tế so với phụ lục vật liệu bàn giao đính kèm.

## 4. Dự án dính quy hoạch treo hoặc thay đổi mật độ xây dựng
Trường hợp chủ đầu tư tự ý cơi nới tầng, thay đổi công năng tầng thương mại thành căn hộ ở mà không được cơ quan có thẩm quyền phê duyệt sẽ dẫn đến việc toàn bộ dự án bị từ chối cấp sổ hồng.

## 5. Giải pháp thẩm định pháp lý an toàn trước khi xuống tiền
Yêu cầu môi giới hoặc CĐT cung cấp: Quyết định giao đất, Bản vẽ quy hoạch 1/500, Giấy phép xây dựng và Văn bản đủ điều kiện bán hàng của Sở Xây Dựng. Đồng thời tham vấn ý kiến từ luật sư bất động sản chuyên trách hoặc đơn vị thẩm định độc lập.`,
        author: "Ban Pháp Chế Horizon",
        category: "Pháp lý",
        category_id: "cat-phap-ly",
        cover_image: "https://images.unsplash.com/photo-1450133064473-71024230f91b?w=800&auto=format&fit=crop&q=60",
        published: true,
        published_at: new Date(Date.now() - 3600000 * 12).toISOString(),
        created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
        tags: ["Pháp lý", "Dự án", "Thẩm định pháp lý", "Mua bán nhà đất"],
        focus_keyword: "rủi ro pháp lý mua nhà đất dự án",
        seo_title: "5 Rủi ro pháp lý khi mua nhà đất dự án và cách phòng tránh",
        seo_description: "Cẩm nang nhận diện và phòng ngừa rủi ro pháp lý dự án bất động sản hình thành trong tương lai."
      },
      {
        id: "news-pl-3",
        title: "Điểm mới Luật Đất đai về bảng giá đất thị trường và điều kiện cấp Giấy chứng nhận",
        slug: "diem-moi-luat-dat-dai-ve-gia-dat-va-cap-giay-chung-nhan",
        excerpt: "Luật Đất đai mới bỏ khung giá đất, xác định giá đất theo nguyên tắc thị trường và mở rộng hạn mức, điều kiện cấp sổ đỏ cho đất không có giấy tờ trước ngày 01/07/2014.",
        content: `## 1. Bãi bỏ khung giá đất và xây dựng Bảng giá đất hằng năm
Quy định mới bãi bỏ cơ chế khung giá đất của Chính phủ, giao quyền cho UBND cấp tỉnh xây dựng và trình HĐND thông qua Bảng giá đất áp dụng từ ngày 01/01 hằng năm. Điều này giúp giá đất đền bù giải tỏa tiệm cận giá thị trường, hạn chế tối đa khiếu kiện kéo dài.

## 2. Mở rộng điều kiện cấp Sổ đỏ cho đất không có giấy tờ
Hộ gia đình, cá nhân sử dụng đất ổn định trước ngày 01/07/2014 mà không có giấy tờ về quyền sử dụng đất, không vi phạm pháp luật đất đai và được UBND cấp xã xác nhận không có tranh chấp sẽ được xem xét cấp Giấy chứng nhận theo các mốc thời gian luật định.

## 3. Đơn giản hóa thủ tục hành chính và số hóa cơ sở dữ liệu đất đai
Người dân có thể tra cứu thông tin quy hoạch, tình trạng pháp lý thửa đất và nộp hồ sơ đăng ký biến động trực tuyến qua Cổng dịch vụ công Quốc gia mà không cần phải xếp hàng trực tiếp.

## 4. Tác động trực tiếp đến nhà đầu tư và người mua nhà ở thực
- Chi phí chuyển mục đích sử dụng đất lên thổ cư có thể tăng theo bảng giá đất sát thị trường.
- Pháp lý minh bạch hơn, giảm thiểu hiện tượng đầu cơ đất nông nghiệp đón đầu quy hoạch không khả thi.`,
        author: "ThS. Luật sư Trần Đình Thắng",
        category: "Pháp lý",
        category_id: "cat-phap-ly",
        cover_image: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?w=800&auto=format&fit=crop&q=60",
        published: true,
        published_at: new Date(Date.now() - 86400000 * 2).toISOString(),
        created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
        tags: ["Luật Đất đai", "Pháp lý", "Bảng giá đất", "Sổ đỏ"],
        focus_keyword: "điểm mới luật đất đai bảng giá đất",
        seo_title: "Tác động của Luật Đất đai mới đến giá đất và thủ tục cấp sổ đỏ",
        seo_description: "Phân tích chuyên sâu các điểm mới trong Luật Đất đai tác động trực tiếp đến giao dịch bất động sản."
      }
    ];

    if (!data) {
      const seed: any[] = [
        ...legalSeed,
        {
          id: "news-1",
          title: "Thị trường Bất động sản Đà Nẵng quý 2/2026 tăng trưởng tích cực",
          slug: "thi-truong-bat-dong-san-da-nang-quy-2-2026-tang-truong-tich-cuc",
          excerpt: "Báo cáo thị trường cho thấy phân khúc căn hộ và đất nền vùng ven đang ghi nhận giao dịch tăng từ 15-20% so với cùng kỳ.",
          content: "Nền kinh tế phục hồi mạnh mẽ cùng các chính sách hạ lãi suất đã thúc đẩy dòng tiền quay trở lại thị trường bất động sản. Đà Nẵng với vai trò trung tâm du lịch và kinh tế miền Trung đang là điểm sáng thu hút đầu tư lớn nhờ pháp lý hoàn thiện và quy hoạch đồng bộ.",
          author: "Nguyễn Minh Khang",
          category: "Thị trường BĐS",
          category_id: "cat-thi-truong",
          cover_image: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&auto=format&fit=crop&q=60",
          published: true,
          published_at: new Date().toISOString(),
          created_at: new Date().toISOString()
        },
        {
          id: "news-2",
          title: "Đà Nẵng công bố bản đồ quy hoạch phân khu đô thị mới đến năm 2030",
          slug: "da-nang-cong-bo-ban-do-quy-hoach-phan-khu-do-thi-moi-den-nam-2030",
          excerpt: "Thông tin chi tiết quy hoạch các quận Sơn Trà, Ngũ Hành Sơn và mở rộng về phía Nam Hòa Xuân.",
          content: "Ủy ban nhân dân thành phố vừa phê duyệt đồ án quy hoạch phân khu mới nhằm kéo giãn mật độ dân cư trung tâm thành phố và mở rộng hành lang phát triển kinh tế phía Nam. Việc này tạo động lực tăng trưởng cực lớn cho khu vực...",
          author: "Phạm Thanh Thảo",
          category: "Quy hoạch & Pháp lý",
          category_id: "cat-quy-hoach",
          cover_image: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop&q=60",
          published: true,
          published_at: new Date(Date.now() - 86400000).toISOString(),
          created_at: new Date(Date.now() - 86400000).toISOString()
        }
      ];
      safeSetLocalStorage("mock_news", seed);
      return seed as NewsPostRow[];
    }

    try {
      const parsed = JSON.parse(data);
      // Ensure legal seed articles exist if missing
      if (Array.isArray(parsed) && !parsed.some((p: any) => p.category === "Pháp lý" || p.slug?.includes("so-do"))) {
        const merged = [...legalSeed, ...parsed];
        safeSetLocalStorage("mock_news", merged);
        return merged as NewsPostRow[];
      }
      return parsed;
    } catch {
      return [];
    }
  },
  saveNews: (item: Omit<NewsPostRow, "id" | "created_at" | "published_at" | "created_by" | "updated_at"> & { id?: string; created_by?: string | null; updated_at?: string }): NewsPostRow[] => {
    const list = LOCAL_DB.getNews();
    if (item.id) {
      const index = list.findIndex(p => p.id === item.id);
      if (index !== -1) {
        list[index] = { ...list[index], ...item } as NewsPostRow;
      }
    } else {
      const newItem: NewsPostRow = {
        ...item,
        id: "news-" + Math.random().toString(36).substring(2, 9),
        created_at: new Date().toISOString(),
        published_at: item.published ? new Date().toISOString() : null
      } as NewsPostRow;
      list.unshift(newItem);
    }
    safeSetLocalStorage("mock_news", list);
    return list;
  },
  deleteNews: (id: string): NewsPostRow[] => {
    const list = LOCAL_DB.getNews().filter(p => p.id !== id);
    safeSetLocalStorage("mock_news", list);
    return list;
  },
  togglePublishNews: (id: string): NewsPostRow[] => {
    const list = LOCAL_DB.getNews();
    const index = list.findIndex(p => p.id === id);
    if (index !== -1) {
      list[index].published = !list[index].published;
      list[index].published_at = list[index].published ? new Date().toISOString() : null;
    }
    safeSetLocalStorage("mock_news", list);
    return list;
  },

  // Exams Management
  getExams: (): ExamSet[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem("mock_exams");
    if (!data) {
      localStorage.setItem("mock_exams", JSON.stringify(INITIAL_MOCK_EXAMS));
      return INITIAL_MOCK_EXAMS;
    }
    return JSON.parse(data);
  },
  saveExam: (item: Partial<ExamSet> & { id?: string }): ExamSet[] => {
    const list = LOCAL_DB.getExams();
    if (item.id) {
      const index = list.findIndex(e => e.id === item.id);
      if (index !== -1) {
        list[index] = { 
          ...list[index], 
          ...item, 
          questionCount: item.questions ? item.questions.length : list[index].questionCount 
        } as ExamSet;
      }
    } else {
      const newExam: ExamSet = {
        id: "exam-" + Math.random().toString(36).substring(2, 9),
        title: item.title || "Bộ đề thi mới",
        slug: slugify(item.title || "bo-de-thi-moi"),
        certificateType: (item.certificateType as any) || "Môi giới BĐS",
        durationMinutes: Number(item.durationMinutes) || 60,
        passingScorePercent: Number(item.passingScorePercent) || 70,
        questionCount: item.questions ? item.questions.length : 0,
        published: item.published ?? true,
        createdAt: new Date().toISOString(),
        questions: item.questions || []
      };
      list.unshift(newExam);
    }
    localStorage.setItem("mock_exams", JSON.stringify(list));
    return list;
  },
  deleteExam: (id: string): ExamSet[] => {
    const list = LOCAL_DB.getExams().filter(e => e.id !== id);
    localStorage.setItem("mock_exams", JSON.stringify(list));
    return list;
  },
  togglePublishExam: (id: string): ExamSet[] => {
    const list = LOCAL_DB.getExams();
    const index = list.findIndex(e => e.id === id);
    if (index !== -1) {
      list[index].published = !list[index].published;
    }
    localStorage.setItem("mock_exams", JSON.stringify(list));
    return list;
  },
  getExamResults: (): ExamResult[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem("mock_exam_results");
    if (!data) {
      localStorage.setItem("mock_exam_results", JSON.stringify(INITIAL_MOCK_EXAM_RESULTS));
      return INITIAL_MOCK_EXAM_RESULTS;
    }
    return JSON.parse(data);
  },
  getVisitorLogs: (): VisitorLog[] => {
    return getStoredVisitorLogs();
  },
  recordVisitorLog: (path: string) => {
    return recordVisitorLog(path);
  },
  getVisitorStats: (isMock: boolean) => {
    return getVisitorStats(isMock);
  },
};

const systemNavItems: { key: SectionKey; label: string; icon: any; category: string }[] = [
  { key: "overview", label: "Tổng quan", icon: LayoutDashboard, category: "system" },
  { key: "properties", label: "Tin đăng bán/thuê", icon: Building2, category: "system" },
  { key: "projects", label: "Dự án BĐS", icon: Landmark, category: "system" },
  { key: "news", label: "Tin tức & Sự kiện", icon: Newspaper, category: "system" },
  { key: "leads", label: "Khách quan tâm", icon: Inbox, category: "system" },
  { key: "reports", label: "Báo cáo tin", icon: Flag, category: "system" },
  { key: "seo", label: "Cài đặt SEO", icon: Globe, category: "system" },
];

const accountNavItems: { key: SectionKey; label: string; icon: any; category: string }[] = [
  { key: "users", label: "Danh sách Thành viên", icon: Users, category: "account" },
  { key: "broker-plans", label: "Gói cước Môi giới", icon: BadgeCheck, category: "account" },
];

const examNavItems: { key: SectionKey; label: string; icon: any; category: string }[] = [
  { key: "exams", label: "Đề thi & Câu hỏi", icon: FileText, category: "exam" },
  { key: "exam-results", label: "Kết quả & Người thi", icon: Users, category: "exam" },
];

const navItems = [...systemNavItems, ...accountNavItems, ...examNavItems];

function AdminPage() {
  const { user: realUser, role, profile, isAdmin, isBroker, isCollaborator, isGuest, isMock, loading: authLoading, openProfileModal } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState<SectionKey>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);

  const user = realUser;
  const loading = authLoading;

  useEffect(() => {
    if (!loading && isGuest) {
      navigate({ to: "/auth" });
    }
  }, [loading, isGuest]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 text-white">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500 mb-4"></div>
        <div className="text-sm text-slate-400 font-medium">Đang xác thực tài khoản...</div>
      </div>
    );
  }

  if (isGuest) {
    return null;
  }

  // Filter sidebar navigation items based on Role
  const filteredNavItems = navItems.filter((item) => {
    if (isAdmin) return true;
    if (isBroker && (item.key === "properties" || item.key === "exams" || item.key === "leads")) return true;
    if (isCollaborator && item.key === "news") return true;
    if (role === "user" && (item.key === "properties" || item.key === "leads")) return true;
    if (role !== "user" && item.key === "overview") return true;
    return false;
  });

  const filteredSystemItems = filteredNavItems.filter((item) => item.category === "system");
  const filteredAccountItems = filteredNavItems.filter((item) => item.category === "account");
  const filteredExamItems = filteredNavItems.filter((item) => item.category === "exam");

  const currentNavKeys = filteredNavItems.map(item => item.key);
  const activeSection = currentNavKeys.includes(section) ? section : currentNavKeys[0] || "properties";
  const currentSection = navItems.find((n) => n.key === activeSection)!;

  // Render role text badge
  const roleLabel = isAdmin
    ? "Quản trị viên"
    : isBroker
      ? "Nhà Môi Giới"
      : isCollaborator
        ? "Cộng tác viên"
        : "Thành viên";

  return (
    <div className="h-screen overflow-hidden flex bg-slate-50/50 text-slate-900 relative">
      
      {/* ---------- MOBILE SIDEBAR DRAWER OVERLAY ---------- */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/40 z-40 lg:hidden backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ---------- LEFT SIDEBAR ---------- */}
      <aside className={`
        fixed inset-y-0 left-0 w-64 bg-[#0B192C] text-slate-200 flex flex-col z-50 transition-transform duration-300 ease-in-out border-r border-slate-800/80 shadow-xl
        lg:translate-x-0 lg:static lg:h-full lg:shrink-0
        ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        {/* Sidebar Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-white/10 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 hover:opacity-95 transition-opacity">
            <div className="size-8 rounded-lg bg-gradient-to-tr from-blue-600 to-teal-500 text-white flex items-center justify-center font-bold text-base shrink-0">
              H
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-wider uppercase text-white leading-tight">
                Horizon Realty
              </span>
              <span className="text-[10px] text-teal-400 font-semibold tracking-wider uppercase">
                {isAdmin ? "Bảng Quản Trị" : "Kênh Đăng Tin"}
              </span>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
            onClick={() => setMobileOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Sidebar Content (Navigation) */}
        <div className="flex-1 overflow-y-auto custom-scrollbar-dark px-3 py-4 space-y-5">
          {filteredSystemItems.length > 0 && (
            <div>
              <div className="px-3 text-[11px] font-semibold text-slate-400/70 uppercase tracking-wider mb-1.5">
                Quản lý hệ thống
              </div>
              <nav className="space-y-0.5">
                {filteredSystemItems.map((item) => {
                  const isActive = activeSection === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setSection(item.key);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] text-left transition-colors cursor-pointer ${
                        isActive
                          ? "bg-white/10 text-white font-medium"
                          : "text-slate-300/75 font-normal hover:text-white hover:bg-white/5"
                      }`}
                    >
                      <item.icon
                        className={`size-4 shrink-0 transition-colors ${
                          isActive ? "text-sky-400" : "text-slate-400"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          {filteredAccountItems.length > 0 && (
            <div>
              <div className="px-3 text-[11px] font-semibold text-slate-400/70 uppercase tracking-wider mb-1.5">
                Quản lý tài khoản
              </div>
              <nav className="space-y-0.5">
                {filteredAccountItems.map((item) => {
                  const isActive = activeSection === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setSection(item.key);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] text-left transition-colors cursor-pointer ${
                        isActive
                          ? "bg-white/10 text-white font-medium"
                          : "text-slate-300/75 font-normal hover:text-white hover:bg-white/5"
                      }`}
                    >
                      <item.icon
                        className={`size-4 shrink-0 transition-colors ${
                          isActive ? "text-sky-400" : "text-slate-400"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          {filteredExamItems.length > 0 && (
            <div>
              <div className="px-3 text-[11px] font-semibold text-slate-400/70 uppercase tracking-wider mb-1.5">
                Quản lý ôn thi
              </div>
              <nav className="space-y-0.5">
                {filteredExamItems.map((item) => {
                  const isActive = activeSection === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setSection(item.key);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] text-left transition-colors cursor-pointer ${
                        isActive
                          ? "bg-white/10 text-white font-medium"
                          : "text-slate-300/75 font-normal hover:text-white hover:bg-white/5"
                      }`}
                    >
                      <item.icon
                        className={`size-4 shrink-0 transition-colors ${
                          isActive ? "text-sky-400" : "text-slate-400"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          <div>
            <div className="px-3 text-[11px] font-semibold text-slate-400/70 uppercase tracking-wider mb-1.5">
              Trang chủ
            </div>
            <Link
              to="/"
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-normal text-slate-300/75 hover:text-white hover:bg-white/5 transition-colors"
            >
              <Home className="size-4 shrink-0 text-slate-400" />
              <span className="truncate">Trang chủ Website</span>
            </Link>
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
          <button
            type="button"
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
            onClick={handleSignOut}
          >
            <LogOut className="size-4 shrink-0" />
            <span>Đăng xuất</span>
          </button>
          <div className="text-[11px] text-slate-500 px-3">
            BDS Horizon Admin v1.2
          </div>
        </div>
      </aside>

      {/* ---------- RIGHT CONTENT INSET ---------- */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* Header */}
        <header className="h-16 flex items-center justify-between border-b bg-white px-6 sticky top-0 z-30 shadow-sm shadow-slate-100">
          <div className="flex items-center gap-3">
            <button 
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" />
            </button>
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-500">
              <span className="text-slate-400">Admin</span>
              <ChevronRight className="size-3 text-slate-300" />
              <span className="text-slate-950 font-bold flex items-center gap-2">
                <currentSection.icon className="size-4 text-blue-600" />
                {currentSection.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {isMock && (
              <div className="flex items-center gap-2">
                <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border border-amber-200 py-1 px-2.5 text-xs font-semibold rounded-full flex items-center gap-1.5 shadow-sm">
                  <span className="size-2 rounded-full bg-amber-500 animate-ping"></span>
                  Mock Mode Active ({role.toUpperCase()})
                </Badge>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Dọn dẹp và đặt lại dữ liệu mẫu (Mock DB) để giải phóng hoàn toàn bộ nhớ LocalStorage?")) {
                      localStorage.removeItem("mock_properties");
                      localStorage.removeItem("mock_projects");
                      localStorage.removeItem("mock_news");
                      toast.success("Đã dọn dẹp bộ nhớ đệm LocalStorage thành công!");
                      setTimeout(() => window.location.reload(), 300);
                    }
                  }}
                  className="hidden sm:inline-flex text-[11px] font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300/80 px-2.5 py-1 rounded-full transition-colors items-center gap-1 shadow-xs cursor-pointer"
                  title="Xóa dữ liệu rác và làm sạch bộ nhớ LocalStorage"
                >
                  <RotateCcw className="size-3 text-amber-700" /> Dọn Mock DB
                </button>
              </div>
            )}
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 font-medium">
              <Calendar className="size-3.5 text-slate-400" />
              <span>{new Date().toLocaleDateString("vi-VN", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </div>
            <div className="h-8 w-px bg-slate-200"></div>
            <HeaderProfileDropdown align="end" />
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6">
          {activeSection === "overview" && <Overview onGo={setSection} isMock={isMock} />}
          {activeSection === "properties" && <PropertiesManager isMock={isMock} />}
          {activeSection === "leads" && <LeadsManager />}
          {activeSection === "reports" && <ReportsManager />}
          {activeSection === "seo" && <SeoSettingsManager />}
          {activeSection === "projects" && <ProjectsManager isMock={isMock} />}
          {activeSection === "news" && <NewsManager isMock={isMock} />}
          {activeSection === "users" && <UsersManager isMock={isMock} />}
          {activeSection === "broker-plans" && <BrokerPlansManager isMock={isMock} />}
          {activeSection === "exams" && <ExamsManager isMock={isMock} />}
          {activeSection === "exam-results" && <ExamResultsManager isMock={isMock} />}
        </main>

      </div>
    </div>
  );
}

/* ---------- 1. OVERVIEW SECTION ---------- */
type RecentContentItem = {
  id: string;
  kind: "property" | "project" | "news";
  title: string;
  published: boolean;
  created_at: string;
  section: SectionKey;
};

function formatRelativeTimeVi(iso?: string | null) {
  if (!iso) return "";
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Vừa xong";
    if (diffMins < 60) return `${diffMins} phút trước`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} giờ trước`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) return `${diffDays} ngày trước`;
    return new Date(iso).toLocaleDateString("vi-VN");
  } catch {
    return "";
  }
}

type RecentMemberItem = {
  id: string;
  name: string;
  email: string;
  avatar?: string | null;
  role: string;
  created_at?: string | null;
};

function Overview({ onGo, isMock }: { onGo: (s: SectionKey) => void; isMock: boolean }) {
  const [counts, setCounts] = useState({
    properties: 0,
    publishedProperties: 0,
    pendingProperties: 0,
    projects: 0,
    publishedProjects: 0,
    news: 0,
    publishedNews: 0,
    members: 0,
  });
  const [recentItems, setRecentItems] = useState<RecentContentItem[]>([]);
  const [recentMembers, setRecentMembers] = useState<RecentMemberItem[]>([]);
  const [visitorStats, setVisitorStats] = useState({ todayVisits: 0, totalVisits: 0, uniqueIpsToday: 0 });
  const [loading, setLoading] = useState(true);

  const fetchOverviewData = async () => {
    setLoading(true);
    try {
      const [
        propTotal,
        propPub,
        projTotal,
        projPub,
        newsTotal,
        newsPub,
        latestProps,
        latestProjs,
        latestNews,
      ] = await Promise.all([
        supabase.from("properties").select("id", { count: "exact", head: true }),
        supabase.from("properties").select("id", { count: "exact", head: true }).eq("published", true),
        supabase.from("projects").select("id", { count: "exact", head: true }),
        supabase.from("projects").select("id", { count: "exact", head: true }).eq("published", true),
        supabase.from("news_posts").select("id", { count: "exact", head: true }),
        supabase.from("news_posts").select("id", { count: "exact", head: true }).eq("published", true),
        supabase
          .from("properties")
          .select("id, title, published, created_at")
          .order("created_at", { ascending: false })
          .limit(4),
        supabase
          .from("projects")
          .select("id, name, published, created_at")
          .order("created_at", { ascending: false })
          .limit(3),
        supabase
          .from("news_posts")
          .select("id, title, published, created_at")
          .order("created_at", { ascending: false })
          .limit(3),
      ]);

      const totalP = propTotal.count || 0;
      const pubP = propPub.count || 0;

      // Tải danh sách thành viên mới nhất từ user_roles + profiles
      let memberTotal = 0;
      let memberList: RecentMemberItem[] = [];
      try {
        const [rolesRes, profilesRes] = await Promise.all([
          supabase
            .from("user_roles")
            .select("user_id, role, created_at", { count: "exact" })
            .order("created_at", { ascending: false })
            .limit(6),
          (supabase as any)
            .from("profiles")
            .select("id, name, email, avatar, role, created_at")
            .order("created_at", { ascending: false })
            .limit(6),
        ]);

        const roleMap = new Map<string, { role: string; created_at?: string }>();
        for (const r of rolesRes.data || []) {
          roleMap.set(r.user_id, { role: r.role, created_at: r.created_at });
        }

        const profRows: any[] = Array.isArray(profilesRes.data) ? profilesRes.data : [];
        if (profRows.length > 0) {
          memberTotal = Math.max(rolesRes.count || 0, profRows.length);
          memberList = profRows.slice(0, 5).map((p) => ({
            id: p.id,
            name: p.name || p.email?.split("@")[0] || `Thành viên`,
            email: p.email || "",
            avatar: p.avatar || null,
            role: roleMap.get(p.id)?.role || p.role || "user",
            created_at: p.created_at || roleMap.get(p.id)?.created_at,
          }));
        } else if ((rolesRes.data || []).length > 0) {
          memberTotal = rolesRes.count || (rolesRes.data || []).length;
          memberList = (rolesRes.data || []).slice(0, 5).map((r) => ({
            id: r.user_id,
            name: `Tài khoản #${r.user_id.slice(0, 6)}`,
            email: "",
            avatar: null,
            role: r.role,
            created_at: r.created_at,
          }));
        }
      } catch (memberErr) {
        console.warn("Could not load recent members:", memberErr);
      }

      setRecentMembers(memberList);
      setCounts({
        properties: totalP,
        publishedProperties: pubP,
        pendingProperties: Math.max(0, totalP - pubP),
        projects: projTotal.count || 0,
        publishedProjects: projPub.count || 0,
        news: newsTotal.count || 0,
        publishedNews: newsPub.count || 0,
        members: memberTotal,
      });

      const merged: RecentContentItem[] = [
        ...(latestProps.data || []).map((x) => ({
          id: `prop-${x.id}`,
          kind: "property" as const,
          title: x.title,
          published: Boolean(x.published),
          created_at: x.created_at,
          section: "properties" as SectionKey,
        })),
        ...(latestProjs.data || []).map((x) => ({
          id: `proj-${x.id}`,
          kind: "project" as const,
          title: x.name,
          published: Boolean(x.published),
          created_at: x.created_at,
          section: "projects" as SectionKey,
        })),
        ...(latestNews.data || []).map((x) => ({
          id: `news-${x.id}`,
          kind: "news" as const,
          title: x.title,
          published: Boolean(x.published),
          created_at: x.created_at,
          section: "news" as SectionKey,
        })),
      ]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 6);

      setRecentItems(merged);
    } catch (e) {
      console.error("Overview error:", e);
    }

    try {
      const vStats = await getVisitorStats(isMock);
      setVisitorStats(vStats);
    } catch (e) {
      console.error("Error loading visitor stats:", e);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchOverviewData();
  }, [isMock]);

  const cards: {
    key: string;
    label: string;
    value: number;
    icon: any;
    subtext: string;
    highlightPending?: boolean;
    onClick?: () => void;
  }[] = [
    {
      key: "properties",
      label: "Tin đăng BĐS",
      value: counts.properties,
      icon: Building2,
      subtext:
        counts.pendingProperties > 0
          ? `${counts.pendingProperties} tin đang chờ duyệt`
          : `${counts.publishedProperties} tin đang công khai`,
      highlightPending: counts.pendingProperties > 0,
    },
    {
      key: "projects",
      label: "Dự án BĐS",
      value: counts.projects,
      icon: Landmark,
      subtext: `${counts.publishedProjects} dự án đang hiển thị`,
    },
    {
      key: "news",
      label: "Tin tức & Pháp lý",
      value: counts.news,
      icon: Newspaper,
      subtext: `${counts.publishedNews} bài đã xuất bản`,
    },
    {
      key: "visitor_logs",
      label: "Truy cập hôm nay",
      value: visitorStats.todayVisits,
      icon: Users,
      subtext: `Tổng ${visitorStats.totalVisits.toLocaleString("vi-VN")} lượt · ${visitorStats.uniqueIpsToday} IP hôm nay`,
      onClick: () => {
        const el = document.getElementById("visitor-logs-table");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      },
    },
  ];

  const propPct = counts.properties > 0 ? Math.round((counts.publishedProperties / counts.properties) * 100) : 0;
  const projPct = counts.projects > 0 ? Math.round((counts.publishedProjects / counts.projects) * 100) : 0;
  const newsPct = counts.news > 0 ? Math.round((counts.publishedNews / counts.news) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Compact Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-xl font-semibold text-foreground tracking-tight">Tổng quan hệ thống</h2>
          <p className="text-xs text-muted-foreground">
            Số liệu thực từ Supabase về tin đăng, dự án, bài viết và lưu lượng truy cập website.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchOverviewData}
            disabled={loading}
            className="h-9 px-3 text-xs border-border bg-card cursor-pointer"
          >
            <RotateCcw className={`size-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onGo("properties")}
            className="h-9 px-4 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-medium cursor-pointer"
          >
            <Plus className="size-3.5 mr-1.5" />
            Quản lý tin đăng
          </Button>
        </div>
      </div>

      {/* 4 Flat KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.key}
            onClick={() => (c.onClick ? c.onClick() : onGo(c.key as SectionKey))}
            className="group rounded-xl border border-border/80 bg-card p-5 cursor-pointer hover:border-primary/40 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">{c.label}</span>
              <div className="size-8 rounded-lg bg-muted/70 text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 flex items-center justify-center transition-colors">
                <c.icon className="size-4" />
              </div>
            </div>

            {loading ? (
              <div className="h-8 w-16 bg-muted animate-pulse rounded mt-2.5" />
            ) : (
              <div className="text-3xl font-semibold text-foreground tracking-tight tabular-nums mt-2">
                {c.value.toLocaleString("vi-VN")}
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-border/50 flex items-center justify-between gap-2 text-xs">
              <span
                className={`truncate ${
                  c.highlightPending ? "text-amber-700 font-medium" : "text-muted-foreground"
                }`}
              >
                {c.subtext}
              </span>
              <ArrowUpRight className="size-3.5 text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
            </div>
          </div>
        ))}
      </div>

      {/* Real Activity + Real Content Health */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Recent Real Content Updates */}
        <div className="lg:col-span-2 rounded-xl border border-border/80 bg-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border/70 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Cập nhật nội dung gần đây</h3>
            <span className="text-xs text-muted-foreground">Dữ liệu thực từ Supabase</span>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-9 bg-muted/60 animate-pulse rounded-lg" />
              ))}
            </div>
          ) : recentItems.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              Chưa có tin đăng, dự án hoặc bài viết nào trên hệ thống.
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {recentItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onGo(item.section)}
                  className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-muted/30 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-muted text-muted-foreground shrink-0">
                      {item.kind === "property"
                        ? "Tin BĐS"
                        : item.kind === "project"
                          ? "Dự án"
                          : "Tin tức"}
                    </span>
                    <span className="text-sm font-medium text-foreground truncate">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        item.published ? "text-emerald-700" : "text-amber-700"
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          item.published ? "bg-emerald-600" : "bg-amber-500"
                        }`}
                      />
                      {item.published ? "Công khai" : "Chờ duyệt"}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums hidden sm:inline">
                      {formatRelativeTimeVi(item.created_at)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Real Content Status Summary */}
        <div className="rounded-xl border border-border/80 bg-card overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-border/70 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Tình trạng xuất bản</h3>
            <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Production
            </span>
          </div>

          <div className="p-5 space-y-4 flex-1">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Tin BĐS công khai</span>
                <span className="font-medium text-foreground tabular-nums">
                  {counts.publishedProperties}/{counts.properties} ({propPct}%)
                </span>
              </div>
              <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${propPct}%` }} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Dự án hiển thị</span>
                <span className="font-medium text-foreground tabular-nums">
                  {counts.publishedProjects}/{counts.projects} ({projPct}%)
                </span>
              </div>
              <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-teal rounded-full transition-all" style={{ width: `${projPct}%` }} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Bài viết xuất bản</span>
                <span className="font-medium text-foreground tabular-nums">
                  {counts.publishedNews}/{counts.news} ({newsPct}%)
                </span>
              </div>
              <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary/70 rounded-full transition-all" style={{ width: `${newsPct}%` }} />
              </div>
            </div>

            {counts.pendingProperties > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onGo("properties")}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-amber-50 hover:bg-amber-100/80 border border-amber-200/80 text-amber-900 text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span>Có {counts.pendingProperties} tin đang chờ duyệt</span>
                  <span className="font-semibold">Duyệt ngay →</span>
                </button>
              </div>
            )}

            <div className="pt-2 border-t border-border/60 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cơ sở dữ liệu</span>
                <span className="font-medium text-foreground">Supabase PostgreSQL</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">IP duy nhất hôm nay</span>
                <span className="font-medium text-foreground tabular-nums">
                  {visitorStats.uniqueIpsToday.toLocaleString("vi-VN")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Visitor Logs (5 rows) + Recent Members */}
      <div className="grid lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 min-w-0">
          <VisitorLogsSection
            isMock={isMock}
            pageSize={5}
            onLogsUpdated={() => {
              getVisitorStats(isMock).then(setVisitorStats);
            }}
          />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-border/80 bg-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border/70 flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">Thành viên gần đây</h3>
                <span className="text-xs tabular-nums px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
                  {counts.members}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Tài khoản đã đăng ký &amp; phân quyền hệ thống.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onGo("users")}
              className="h-8 px-3 text-xs border-border bg-background cursor-pointer shrink-0"
            >
              Xem tất cả
              <ArrowUpRight className="size-3.5 ml-1" />
            </Button>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-11 bg-muted/60 animate-pulse rounded-lg" />
              ))}
            </div>
          ) : recentMembers.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Users className="size-8 mx-auto text-muted-foreground/40" />
              <p className="text-xs text-muted-foreground">Chưa có dữ liệu thành viên.</p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {recentMembers.map((m) => {
                const roleBadge =
                  m.role === "admin"
                    ? { label: "Quản trị viên", cls: "bg-primary/10 text-primary" }
                    : m.role === "broker"
                      ? { label: "Môi giới", cls: "bg-emerald-50 text-emerald-700" }
                      : m.role === "collaborator"
                        ? { label: "Cộng tác viên", cls: "bg-amber-50 text-amber-800" }
                        : { label: "Thành viên", cls: "bg-muted text-muted-foreground" };
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onGo("users")}
                    className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-muted/25 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="size-8 border border-border/70 shrink-0">
                        <AvatarImage src={m.avatar || undefined} alt={m.name} className="object-cover" />
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                          {m.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">{m.name}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {m.email || formatRelativeTimeVi(m.created_at)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${roleBadge.cls}`}>
                        {roleBadge.label}
                      </span>
                      {m.created_at && m.email && (
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {formatRelativeTimeVi(m.created_at)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- 2. PROPERTIES MANAGER ---------- */
type AuthorInfo = {
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
};

function PropertiesManager({ isMock }: { isMock: boolean }) {
  const { user, isAdmin } = useAuth();
  const [items, setItems] = useState<PropertyRow[]>([]);
  const [authorMap, setAuthorMap] = useState<Record<string, AuthorInfo>>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDistrict, setFilterDistrict] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterListingType, setFilterListingType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterAuthor, setFilterAuthor] = useState("all");
  
  // Editor Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PropertyRow | null>(null);

  const load = async () => {
    setLoading(true);
    if (isMock) {
      const mockRole = localStorage.getItem("bds_mock_role");
      let mockList = LOCAL_DB.getProperties();
      if (mockRole === "broker") {
        mockList = mockList.map((p, idx) => idx < 2 ? { ...p, created_by: "mock-broker-id" } : p);
        mockList = mockList.filter(p => p.created_by === "mock-broker-id");
      }
      setItems(mockList);
    } else {
      try {
        let query = supabase.from("properties").select("*");
        if (!isAdmin) {
          query = query.eq("created_by", user?.id || "");
        }
        const { data, error } = await query.order("created_at", { ascending: false });
        if (error) throw error;
        const rows = data || [];
        setItems(rows);

        // Admin: tải thông tin người đăng từ bảng profiles để hiển thị & lọc
        if (isAdmin && rows.length > 0) {
          const authorIds = Array.from(
            new Set(rows.map((r) => r.created_by).filter((id): id is string => Boolean(id)))
          );
          if (authorIds.length > 0) {
            try {
              const { data: profilesData } = await (supabase as any)
                .from("profiles")
                .select("id, name, email, phone, role")
                .in("id", authorIds);
              if (Array.isArray(profilesData)) {
                const map: Record<string, AuthorInfo> = {};
                for (const p of profilesData) {
                  map[p.id] = p;
                }
                setAuthorMap(map);
              }
            } catch (profileErr) {
              console.warn("Could not load author profiles:", profileErr);
            }
          }
        }
      } catch (err) {
        console.warn("Supabase fetch failed, falling back to mock storage:", err);
        setItems(LOCAL_DB.getProperties());
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [isMock]);

  const handleOpenCreateModal = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (it: PropertyRow) => {
    setEditingItem(it);
    setModalOpen(true);
  };

  const handleSaveModal = async (formData: PropertyFormData) => {
    let finalImageUrl = formData.image_url;
    let finalImages = formData.images;

    if (isMock) {
      if (finalImageUrl && finalImageUrl.startsWith("data:image/")) {
        finalImageUrl = await compressDataUrl(finalImageUrl, { maxWidth: 1000, maxHeight: 750, quality: 0.65 });
      }
      if (Array.isArray(finalImages) && finalImages.length > 0) {
        finalImages = await compressImagesArray(finalImages, { maxWidth: 1000, maxHeight: 750, quality: 0.65 });
      }
    }

    // Chỉ Admin mới được tự công khai ngay; thành viên/môi giới đăng hoặc sửa sẽ vào hàng đợi Chờ duyệt
    const isPublic = isAdmin ? formData.publishStatus === "public" : false;
    const isScheduled = isAdmin ? formData.publishStatus === "scheduled" : false;

    const payload = {
      title: formData.title,
      slug: formData.slug || slugify(formData.title),
      description: formData.description || null,
      price_label: formData.price_label || null,
      price: formData.price ?? null,
      area: formData.area ? Number(formData.area) : null,
      address: formData.address || null,
      district: formData.district || null,
      property_type: formData.property_type,
      listing_type: formData.listing_type,
      bedrooms: formData.bedrooms ? Number(formData.bedrooms) : null,
      bathrooms: formData.bathrooms ? Number(formData.bathrooms) : null,
      image_url: finalImageUrl || null,
      images: finalImages as Json,
      published: isPublic,
      status: !isAdmin ? "pending" : isScheduled ? "scheduled" : isPublic ? "available" : "draft",
      tags: formData.tags,
      created_by: editingItem ? editingItem.created_by : (user?.id || null),
      // Extended fields
      excerpt: formData.excerpt,
      direction: formData.direction,
      legal_status: formData.legal_status,
      scheduled_at: isScheduled ? new Date(formData.scheduledAt).toISOString() : null,
      focus_keyword: formData.focusKeyword,
      seo_title: formData.seoTitle,
      seo_description: formData.seoDescription,
      ...(typeof formData.latitude === "number" ? { latitude: formData.latitude } : { latitude: null }),
      ...(typeof formData.longitude === "number" ? { longitude: formData.longitude } : { longitude: null }),
    };

    if (isMock) {
      try {
        if (editingItem) {
          LOCAL_DB.saveProperty({ ...payload, id: editingItem.id });
          toast.success("Đã cập nhật tin đăng BĐS thành công");
        } else {
          LOCAL_DB.saveProperty(payload);
          toast.success("Đã đăng tin BĐS mới thành công");
        }
        load();
      } catch (err: any) {
        console.error("Local save error:", err);
        toast.error(`Không thể lưu tin đăng: ${err.message}`);
      }
    } else {
      try {
        const supabasePayload = {
          title: payload.title,
          slug: payload.slug,
          description: payload.description,
          price_label: payload.price_label,
          price: payload.price,
          area: payload.area,
          address: payload.address,
          district: payload.district,
          property_type: payload.property_type,
          listing_type: payload.listing_type,
          bedrooms: payload.bedrooms,
          bathrooms: payload.bathrooms,
          image_url: payload.image_url,
          images: payload.images,
          published: payload.published,
          status: payload.status,
          tags: payload.tags,
          created_by: payload.created_by,
        };

        let error;
        if (editingItem) {
          const res = await supabase.from("properties").update(supabasePayload as any).eq("id", editingItem.id);
          error = res.error;
        } else {
          const res = await supabase.from("properties").insert(supabasePayload as any);
          error = res.error;
        }
        if (error) throw error;
        toast.success(
          !isAdmin
            ? "Tin đăng đã được gửi và đang chờ Quản trị viên duyệt!"
            : editingItem
              ? "Đã lưu thay đổi tin đăng BĐS"
              : "Đã đăng tin BĐS thành công!"
        );
        load();
      } catch (err: any) {
        toast.error(`Có lỗi xảy ra: ${err.message}`);
      }
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa tin đăng BĐS này?")) return;
    
    if (isMock) {
      LOCAL_DB.deleteProperty(id);
      toast.success("Đã xóa tin đăng BĐS (Mock DB)");
      load();
    } else {
      try {
        const { error } = await supabase.from("properties").delete().eq("id", id);
        if (error) throw error;
        toast.success("Đã xóa tin đăng BĐS thành công");
        load();
      } catch (err: any) {
        toast.error(`Không thể xóa: ${err.message}`);
      }
    }
  };

  const togglePublish = async (it: PropertyRow) => {
    if (!isAdmin) {
      toast.info("Tin đăng cần Quản trị viên phê duyệt để hiển thị công khai.");
      return;
    }
    if (isMock) {
      LOCAL_DB.togglePublishProperty(it.id);
      toast.success("Đã cập nhật trạng thái hiển thị (Mock DB)");
      load();
    } else {
      try {
        const nextPublished = !it.published;
        const rowAny = it as any;
        const currentExpMs = rowAny.expires_at ? new Date(rowAny.expires_at).getTime() : 0;
        const shouldSetExpiry = nextPublished && (!currentExpMs || currentExpMs < Date.now());
        const updateData: Record<string, any> = {
          published: nextPublished,
          status: nextPublished ? "available" : "pending",
        };
        if (shouldSetExpiry) {
          updateData.expires_at = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        }
        const { error } = await supabase
          .from("properties")
          .update(updateData as any)
          .eq("id", it.id);
        if (error) throw error;
        toast.success(
          nextPublished
            ? "Đã duyệt công khai tin đăng (hạn hiển thị 30 ngày)!"
            : "Đã ẩn tin đăng (Chờ duyệt)"
        );
        load();
      } catch (err: any) {
        toast.error(`Lỗi: ${err.message}`);
      }
    }
  };

  const toggleVip = async (it: PropertyRow) => {
    if (!isAdmin) return;
    const nextVip = !Boolean((it as any).is_vip);
    try {
      const { error } = await (supabase as any)
        .from("properties")
        .update({ is_vip: nextVip })
        .eq("id", it.id);
      if (error) throw error;
      toast.success(nextVip ? "Đã gắn nhãn Tin VIP (ưu tiên đầu trang)" : "Đã gỡ nhãn Tin VIP");
      load();
    } catch (err: any) {
      toast.error(`Chưa cập nhật được VIP (kiểm tra đã chạy SQL Gói 3): ${err.message}`);
    }
  };

  const toggleVerified = async (it: PropertyRow) => {
    if (!isAdmin) return;
    const nextVerified = !Boolean((it as any).is_verified);
    try {
      const { error } = await (supabase as any)
        .from("properties")
        .update({ is_verified: nextVerified })
        .eq("id", it.id);
      if (error) throw error;
      toast.success(nextVerified ? "Đã gắn nhãn Tin xác thực" : "Đã gỡ nhãn Tin xác thực");
      load();
    } catch (err: any) {
      toast.error(`Chưa cập nhật được Xác thực (kiểm tra đã chạy SQL Gói 3): ${err.message}`);
    }
  };

  const renewListing = async (it: PropertyRow) => {
    const newExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    try {
      const { error } = await (supabase as any)
        .from("properties")
        .update({ expires_at: newExpiry })
        .eq("id", it.id);
      if (error) throw error;
      toast.success("Đã gia hạn tin đăng thêm 30 ngày!");
      load();
    } catch (err: any) {
      toast.error(`Không gia hạn được: ${err.message}`);
    }
  };

  const getExpiryInfo = (expiresAt?: string | null) => {
    if (!expiresAt) return null;
    const diffDays = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    if (diffDays <= 0) return { daysLeft: 0, isExpired: true, label: "Hết hạn" };
    return { daysLeft: diffDays, isExpired: false, label: `Còn ${diffDays} ngày` };
  };
  const isItemRent = (it: PropertyRow) =>
    (it.listing_type || "").toLowerCase().includes("thuê") || it.listing_type === "rent";

  // Filtering items
  const filteredItems = items.filter((it) => {
    const isRent = isItemRent(it);
    const author = it.created_by ? authorMap[it.created_by] : undefined;
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      it.title.toLowerCase().includes(q) || 
      (it.address && it.address.toLowerCase().includes(q)) ||
      (it.district && it.district.toLowerCase().includes(q)) ||
      (author?.name && author.name.toLowerCase().includes(q)) ||
      (author?.email && author.email.toLowerCase().includes(q));
    const matchesDistrict = filterDistrict === "all" || it.district === filterDistrict;
    const matchesType = filterType === "all" || it.property_type === filterType;
    const matchesListing =
      filterListingType === "all" ||
      (filterListingType === "Cho thuê" && isRent) ||
      (filterListingType === "Bán" && !isRent);
    const matchesStatus = filterStatus === "all" || (filterStatus === "published" ? it.published : !it.published);
    const matchesAuthor = filterAuthor === "all" || it.created_by === filterAuthor;
    return matchesSearch && matchesDistrict && matchesType && matchesListing && matchesStatus && matchesAuthor;
  });

  const saleCount = items.filter((i) => !isItemRent(i)).length;
  const rentCount = items.filter((i) => isItemRent(i)).length;
  const pendingCount = items.filter((i) => !i.published).length;

  const uniqueDistricts = Array.from(new Set(items.map((i) => i.district).filter(Boolean)));
  const uniqueTypes = Array.from(new Set(items.map((i) => i.property_type).filter(Boolean)));

  const handleResetFilters = () => {
    setSearchTerm("");
    setFilterDistrict("all");
    setFilterType("all");
    setFilterListingType("all");
    setFilterStatus("all");
    setFilterAuthor("all");
  };

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    filterDistrict !== "all" ||
    filterType !== "all" ||
    filterListingType !== "all" ||
    filterStatus !== "all" ||
    filterAuthor !== "all";

  return (
    <div className="space-y-5">
      {/* TOP HEADER BAR — Flat & aligned with BDS Horizon brand */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-semibold text-foreground text-xl tracking-tight">
            {isAdmin ? "Quản lý tin đăng BĐS" : "Tin đăng BĐS của tôi"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isAdmin
              ? "Quản lý và kiểm duyệt toàn bộ tin bán, cho thuê từ thành viên và môi giới trên sàn."
              : "Đăng tin bán hoặc cho thuê BĐS. Tin mới sẽ ở trạng thái Chờ duyệt trước khi hiển thị công khai."}
          </p>
        </div>

        <Button
          onClick={handleOpenCreateModal}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs h-9 px-4 rounded-lg inline-flex items-center gap-1.5 cursor-pointer w-full sm:w-auto justify-center shrink-0"
        >
          <Plus className="size-4" /> Đăng tin mới
        </Button>
      </div>

      {/* UNIFIED MANAGEMENT CONTAINER (Tabs + Filters + Data List) */}
      <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
        {/* 1. FLAT UNDERLINE TABS */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 border-b border-border/70">
          <div className="flex items-center gap-1 overflow-x-auto -mb-px">
            <button
              type="button"
              onClick={() => {
                setFilterListingType("all");
                if (filterStatus === "draft") setFilterStatus("all");
              }}
              className={`px-3 py-3 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                filterListingType === "all" && filterStatus !== "draft"
                  ? "border-primary text-primary font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>Tất cả</span>
              <span className="text-xs tabular-nums px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
                {items.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterListingType("Bán");
                if (filterStatus === "draft") setFilterStatus("all");
              }}
              className={`px-3 py-3 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                filterListingType === "Bán" && filterStatus !== "draft"
                  ? "border-primary text-primary font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>Nhà đất Bán</span>
              <span className="text-xs tabular-nums px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
                {saleCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterListingType("Cho thuê");
                if (filterStatus === "draft") setFilterStatus("all");
              }}
              className={`px-3 py-3 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                filterListingType === "Cho thuê" && filterStatus !== "draft"
                  ? "border-primary text-primary font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>Nhà đất Cho thuê</span>
              <span className="text-xs tabular-nums px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
                {rentCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (filterStatus === "draft") {
                  setFilterStatus("all");
                } else {
                  setFilterListingType("all");
                  setFilterStatus("draft");
                }
              }}
              className={`px-3 py-3 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                filterStatus === "draft"
                  ? "border-primary text-primary font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {pendingCount > 0 && (
                <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
              )}
              <span>Chờ duyệt</span>
              <span
                className={`text-xs tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                  pendingCount > 0
                    ? "bg-amber-50 text-amber-700"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {pendingCount}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 py-2">
            {isAdmin && filterAuthor !== "all" && (
              <button
                type="button"
                onClick={() => setFilterAuthor("all")}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium bg-primary/10 text-primary hover:bg-primary/15 transition-colors cursor-pointer"
                title="Bấm để bỏ lọc người đăng"
              >
                <User className="size-3.5" />
                <span className="max-w-[140px] truncate">
                  {authorMap[filterAuthor]?.name ||
                    authorMap[filterAuthor]?.email ||
                    filterAuthor.slice(0, 8)}
                </span>
                <X className="size-3" />
              </button>
            )}

            <span className="hidden sm:inline-block text-xs text-muted-foreground tabular-nums">
              {filteredItems.length} kết quả · Mới nhất trước
            </span>
          </div>
        </div>

        {/* 2. SEARCH & SHADCN SELECT FILTER BAR */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 px-4 sm:px-5 py-3 bg-muted/20 border-b border-border/70">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Tìm theo tiêu đề, địa chỉ, quận huyện hoặc người đăng..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 bg-background border-border text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={filterDistrict} onValueChange={setFilterDistrict}>
              <SelectTrigger className="h-9 w-full sm:w-[155px] bg-background border-border text-xs font-medium">
                <SelectValue placeholder="Tất cả Quận/Huyện" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả Quận/Huyện</SelectItem>
                {uniqueDistricts.map((d) => (
                  <SelectItem key={d} value={d!}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="h-9 w-full sm:w-[145px] bg-background border-border text-xs font-medium">
                <SelectValue placeholder="Tất cả Loại BĐS" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả Loại BĐS</SelectItem>
                {uniqueTypes.map((t) => (
                  <SelectItem key={t} value={t!}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-9 w-full sm:w-[145px] bg-background border-border text-xs font-medium">
                <SelectValue placeholder="Tất cả Trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả Trạng thái</SelectItem>
                <SelectItem value="published">Đang công khai</SelectItem>
                <SelectItem value="draft">Chờ duyệt</SelectItem>
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 px-3 text-xs text-muted-foreground hover:text-foreground border-border bg-background cursor-pointer"
              >
                <RotateCcw className="size-3.5 mr-1.5" /> Đặt lại
              </Button>
            )}
          </div>
        </div>

        {/* 3. TABLE COLUMN HEADER (Desktop) */}
        {!loading && filteredItems.length > 0 && (
          <div className="hidden lg:grid lg:grid-cols-[minmax(0,1fr)_160px_145px_112px] items-center gap-4 px-5 py-2.5 bg-muted/35 border-b border-border/60 text-xs font-medium text-muted-foreground">
            <div>Tin đăng</div>
            <div className="text-right">Giá &amp; Diện tích</div>
            <div className="text-center">Trạng thái</div>
            <div className="text-right">Thao tác</div>
          </div>
        )}

        {/* 4. DATA ROWS */}
        {loading ? (
          <div className="p-12 text-center text-muted-foreground space-y-2">
            <div className="animate-spin size-7 border-2 border-primary/20 border-t-primary rounded-full mx-auto" />
            <p className="text-xs font-medium">Đang tải danh sách tin đăng...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-14 text-center space-y-3">
            <Building2 className="size-10 mx-auto text-muted-foreground/40 stroke-[1.5]" />
            <div className="space-y-1">
              <p className="font-semibold text-foreground text-sm">Không tìm thấy tin đăng nào</p>
              <p className="text-xs text-muted-foreground">
                Thử điều chỉnh bộ lọc hiện tại hoặc tạo một tin đăng bất động sản mới.
              </p>
            </div>
            <Button
              onClick={handleOpenCreateModal}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium h-9 px-4 rounded-lg cursor-pointer"
            >
              <Plus className="size-3.5 mr-1.5" /> Đăng tin mới
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {filteredItems.map((it) => {
              const isRent = isItemRent(it);
              const targetPath = isRent ? `/nha-dat-cho-thue/${it.slug}` : `/nha-dat-ban/${it.slug}`;
              const author = it.created_by ? authorMap[it.created_by] : undefined;
              return (
                <div
                  key={it.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_160px_145px_112px] items-start lg:items-center gap-3.5 lg:gap-4 hover:bg-muted/25 transition-colors group"
                >
                  {/* Column 1: Thumbnail + Title + Meta + Target URL */}
                  <div className="flex items-start gap-3.5 min-w-0 w-full">
                    <div className="size-16 sm:size-20 rounded-lg overflow-hidden bg-muted shrink-0 border border-border/60 relative">
                      {it.image_url ? (
                        <img
                          src={it.image_url}
                          alt={it.title}
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="size-full flex items-center justify-center text-muted-foreground/50">
                          <Building2 className="size-5" />
                        </div>
                      )}
                      <span
                        className={`absolute top-1 left-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          isRent
                            ? "bg-primary text-primary-foreground"
                            : "bg-emerald-600 text-white"
                        }`}
                      >
                        {isRent ? "Thuê" : "Bán"}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md border ${
                            isRent
                              ? "bg-primary/5 text-primary border-primary/20"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                          }`}
                        >
                          {isRent ? "BĐS Cho thuê" : "BĐS Bán"}
                        </span>

                        <h4
                          onClick={() => handleOpenEditModal(it)}
                          className="font-semibold text-foreground text-sm hover:text-primary transition-colors cursor-pointer line-clamp-1"
                        >
                          {it.title}
                        </h4>
                      </div>

                      {/* Location & Specs row */}
                      <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
                        {it.district && (
                          <span className="inline-flex items-center gap-1 text-foreground/80">
                            <MapPin className="size-3.5 text-muted-foreground shrink-0" />
                            Quận {it.district}
                          </span>
                        )}
                        {it.address && (
                          <>
                            <span className="text-border">·</span>
                            <span className="truncate max-w-[260px]" title={it.address}>
                              {it.address}
                            </span>
                          </>
                        )}
                        {it.property_type && (
                          <>
                            <span className="text-border">·</span>
                            <span>{it.property_type}</span>
                          </>
                        )}
                        {Number(it.bedrooms) > 0 && (
                          <>
                            <span className="text-border">·</span>
                            <span className="tabular-nums">{it.bedrooms} PN</span>
                          </>
                        )}
                        {Number(it.bathrooms) > 0 && (
                          <>
                            <span className="text-border">·</span>
                            <span className="tabular-nums">{it.bathrooms} WC</span>
                          </>
                        )}
                      </div>

                      {/* Author, Governance (VIP / Verified / Expiry) & Target Path row */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleVip(it)}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${
                                (it as any).is_vip
                                  ? "bg-amber-50 text-amber-800 border-amber-300"
                                  : "bg-background text-muted-foreground border-border hover:text-foreground"
                              }`}
                              title="Bấm để bật/tắt ưu tiên Tin VIP"
                            >
                              <Star className={`size-3 ${(it as any).is_vip ? "fill-amber-500 text-amber-500" : ""}`} />
                              <span>VIP</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleVerified(it)}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${
                                (it as any).is_verified
                                  ? "bg-primary/10 text-primary border-primary/30"
                                  : "bg-background text-muted-foreground border-border hover:text-foreground"
                              }`}
                              title="Bấm để bật/tắt nhãn Tin xác thực"
                            >
                              <ShieldCheck className="size-3" />
                              <span>Xác thực</span>
                            </button>
                          </>
                        )}
                        {(() => {
                          const exp = getExpiryInfo((it as any).expires_at);
                          if (!exp) return null;
                          return (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md tabular-nums ${
                                exp.isExpired
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : exp.daysLeft <= 5
                                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                                    : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <Clock className="size-3" />
                              <span>{exp.label}</span>
                              {(exp.isExpired || exp.daysLeft <= 5) && isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => renewListing(it)}
                                  className="ml-1 underline font-semibold hover:opacity-80 cursor-pointer"
                                  title="Gia hạn thêm 30 ngày"
                                >
                                  +30 ngày
                                </button>
                              )}
                            </span>
                          );
                        })()}
                        {isAdmin && it.created_by && (
                          <button
                            type="button"
                            onClick={() =>
                              setFilterAuthor(it.created_by === filterAuthor ? "all" : it.created_by!)
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-primary/10 text-primary hover:bg-primary/15 transition-colors cursor-pointer"
                            title={`Lọc tin của ${author?.name || author?.email || it.created_by}${author?.phone ? ` · ${author.phone}` : ""}`}
                          >
                            <User className="size-3" />
                            <span>
                              {author?.name ||
                                author?.email ||
                                `User #${it.created_by.slice(0, 6)}`}
                            </span>
                          </button>
                        )}
                        {it.slug && (
                          <a
                            href={targetPath}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary/80 hover:text-primary hover:underline font-mono inline-flex items-center gap-1 max-w-full truncate"
                          >
                            <span className="truncate">Trang đích: {targetPath}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Price & Area */}
                  <div className="flex lg:flex-col items-baseline lg:items-end justify-start lg:justify-center gap-2 lg:gap-0.5 w-full lg:w-auto pl-[78px] sm:pl-[94px] lg:pl-0">
                    <span className="text-sm font-semibold text-foreground tabular-nums">
                      {it.price_label || "Thỏa thuận"}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {it.area ? `${it.area} m²` : "—"}
                    </span>
                  </div>

                  {/* Column 3: Status */}
                  <div className="flex lg:justify-center w-full lg:w-auto pl-[78px] sm:pl-[94px] lg:pl-0">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => isAdmin && togglePublish(it)}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium py-1 px-2.5 rounded-full transition-colors ${
                        isAdmin ? "cursor-pointer" : "cursor-default"
                      } ${
                        it.published
                          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80"
                          : "bg-amber-50 text-amber-800 hover:bg-amber-100/80"
                      }`}
                      title={
                        isAdmin
                          ? it.published
                            ? "Bấm để ẩn tin"
                            : "Bấm để duyệt công khai tin này"
                          : it.published
                            ? "Tin đã được duyệt công khai"
                            : "Đang chờ Quản trị viên phê duyệt"
                      }
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          it.published ? "bg-emerald-600" : "bg-amber-500"
                        }`}
                      />
                      <span>
                        {it.published
                          ? isAdmin
                            ? "Công khai"
                            : "Đã duyệt"
                          : isAdmin
                            ? "Chờ duyệt"
                            : "Chờ duyệt"}
                      </span>
                    </button>
                  </div>

                  {/* Column 4: Actions */}
                  <div className="flex items-center justify-end gap-1 w-full lg:w-auto border-t lg:border-t-0 pt-2.5 lg:pt-0 border-border/50">
                    <a
                      href={targetPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="size-8 inline-flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-muted rounded-md transition-colors"
                      title="Xem trực tiếp trên website"
                    >
                      <Eye className="size-4" />
                    </a>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenEditModal(it)}
                      className="size-8 text-muted-foreground hover:text-primary hover:bg-muted rounded-md cursor-pointer"
                      title="Chỉnh sửa tin đăng"
                    >
                      <Edit2 className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => remove(it.id)}
                      className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md cursor-pointer"
                      title="Xóa tin đăng"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* WORDPRESS & REAL ESTATE STYLE EDITOR MODAL */}
      <PropertyEditorModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveModal}
        editingItem={editingItem}
        isMock={isMock}
      />
    </div>
  );
}

/* ---------- 3. PROJECTS MANAGER (WordPress & Real Estate Project Style) ---------- */
function ProjectsManager({ isMock }: { isMock: boolean }) {
  const [items, setItems] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDeveloper, setFilterDeveloper] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPublish, setFilterPublish] = useState("all");
  const [editingItem, setEditingItem] = useState<ProjectRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    if (isMock) {
      setItems(LOCAL_DB.getProjects());
    } else {
      try {
        const { data, error } = await supabase
          .from("projects")
          .select("*")
          .order("created_at", { ascending: false });
        if (error) throw error;
        setItems(data || []);
      } catch (err) {
        console.warn("Supabase fetch failed, falling back to mock storage:", err);
        setItems(LOCAL_DB.getProjects());
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [isMock]);

  const handleStartCreate = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const handleStartEdit = (it: ProjectRow) => {
    setEditingItem(it);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditingItem(null);
  };

  const handleSaveProject = async (data: ProjectFormData) => {
    let finalImageUrl = data.image_url;
    let finalImages = data.images;

    if (isMock) {
      if (finalImageUrl && finalImageUrl.startsWith("data:image/")) {
        finalImageUrl = await compressDataUrl(finalImageUrl, { maxWidth: 1200, maxHeight: 800, quality: 0.7 });
      }
      if (Array.isArray(finalImages) && finalImages.length > 0) {
        finalImages = await compressImagesArray(finalImages, { maxWidth: 1200, maxHeight: 800, quality: 0.7 });
      }
    }

    const isPublished = data.publishStatus === "public";
    const fullLocation = data.location 
      ? (data.location.includes(data.district) ? data.location : `${data.location}, ${data.district}, Đà Nẵng`)
      : `Quận ${data.district}, Đà Nẵng`;

    const payload = {
      name: data.name,
      slug: data.slug || slugify(data.name),
      description: data.description || null,
      developer: data.developer || null,
      location: fullLocation,
      scale: data.scale || null,
      status: data.status || null,
      price_from: data.price_from || null,
      image_url: finalImageUrl || null,
      images: finalImages as Json,
      published: isPublished,
      // Extended fields preserved in local state / mock
      district: data.district,
      categories: data.categories,
      legal_status: data.legal_status,
      handover: data.handover,
      tags: data.tags,
      excerpt: data.excerpt,
      focus_keyword: data.focusKeyword,
      seo_title: data.seoTitle,
      seo_description: data.seoDescription,
      scheduled_at: data.publishStatus === "scheduled" ? data.scheduledAt : null,
    };

    if (isMock) {
      try {
        if (editingItem) {
          LOCAL_DB.saveProject({ ...payload, id: editingItem.id });
          toast.success("Đã cập nhật dự án thành công (Mock DB)");
        } else {
          LOCAL_DB.saveProject(payload);
          toast.success("Đã phát hành dự án mới thành công (Mock DB)");
        }
        handleCloseModal();
        load();
      } catch (err: any) {
        console.error("Local save error:", err);
        toast.error(`Không thể lưu (Mock DB): ${err.message}`);
      }
    } else {
      try {
        let error;
        if (editingItem) {
          const res = await supabase.from("projects").update({
            name: payload.name,
            slug: payload.slug,
            description: payload.description,
            developer: payload.developer,
            location: payload.location,
            scale: payload.scale,
            status: payload.status,
            price_from: payload.price_from,
            image_url: payload.image_url,
            images: payload.images,
            published: payload.published,
          }).eq("id", editingItem.id);
          error = res.error;
        } else {
          const res = await supabase.from("projects").insert({
            name: payload.name,
            slug: payload.slug,
            description: payload.description,
            developer: payload.developer,
            location: payload.location,
            scale: payload.scale,
            status: payload.status,
            price_from: payload.price_from,
            image_url: payload.image_url,
            images: payload.images,
            published: payload.published,
          });
          error = res.error;
        }
        if (error) throw error;
        toast.success(editingItem ? "Đã cập nhật dự án thành công" : "Đã phát hành dự án thành công");
        handleCloseModal();
        load();
      } catch (err: any) {
        toast.error(`Lỗi: ${err.message}`);
      }
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa dự án này?")) return;
    
    if (isMock) {
      LOCAL_DB.deleteProject(id);
      toast.success("Đã xóa dự án (Mock DB)");
      if (editingItem && editingItem.id === id) handleCloseModal();
      load();
    } else {
      try {
        const { error } = await supabase.from("projects").delete().eq("id", id);
        if (error) throw error;
        toast.success("Đã xóa dự án thành công");
        if (editingItem && editingItem.id === id) handleCloseModal();
        load();
      } catch (err: any) {
        toast.error(`Lỗi: ${err.message}`);
      }
    }
  };

  const togglePublish = async (it: ProjectRow) => {
    if (isMock) {
      LOCAL_DB.togglePublishProject(it.id);
      toast.success("Đã cập nhật trạng thái hiển thị (Mock DB)");
      load();
    } else {
      try {
        const { error } = await supabase
          .from("projects")
          .update({ published: !it.published })
          .eq("id", it.id);
        if (error) throw error;
        toast.success("Đã cập nhật trạng thái hiển thị");
        load();
      } catch (err: any) {
        toast.error(`Lỗi: ${err.message}`);
      }
    }
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setFilterDeveloper("all");
    setFilterStatus("all");
    setFilterPublish("all");
  };

  const filteredItems = items.filter((it) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      it.name.toLowerCase().includes(q) ||
      (it.developer && it.developer.toLowerCase().includes(q)) ||
      (it.location && it.location.toLowerCase().includes(q));
    const matchesDev = filterDeveloper === "all" || it.developer === filterDeveloper;
    const matchesStatus = filterStatus === "all" || it.status === filterStatus;
    const matchesPub =
      filterPublish === "all" ||
      (filterPublish === "published" ? it.published : !it.published);
    return matchesSearch && matchesDev && matchesStatus && matchesPub;
  });

  const uniqueDevelopers = Array.from(new Set(items.map((i) => i.developer).filter(Boolean)));
  const uniqueStatuses = Array.from(new Set(items.map((i) => i.status).filter(Boolean)));

  const getStatusBadgeClass = (status: string | null) => {
    if (!status) return "bg-slate-100 text-slate-700";
    if (status.includes("mở bán")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status.includes("Sắp") || status.includes("booking")) return "bg-amber-50 text-amber-700 border-amber-200";
    if (status.includes("bàn giao")) return "bg-blue-50 text-blue-700 border-blue-200";
    return "bg-slate-100 text-slate-700 border-slate-200";
  };

  return (
    <div className="w-full space-y-6">
      {/* TOP ACTION BAR & FILTER WORKSPACE */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200/80 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <Landmark className="size-5 text-blue-600" /> Quản lý Dự án Bất động sản
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quản lý danh mục các dự án đô thị, căn hộ cao cấp, khu nghỉ dưỡng và tiến độ thi công
            </p>
          </div>

          <Button
            onClick={handleStartCreate}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs shadow-md shadow-blue-500/10 px-5 py-2.5 h-auto rounded-xl flex items-center gap-2 cursor-pointer transition-all hover:scale-[1.01]"
          >
            <Plus className="size-4" />
            <span>Thêm dự án mới</span>
          </Button>
        </div>

        {/* SEARCH & FILTERS ROW */}
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <Input
              placeholder="Tìm kiếm theo tên dự án, chủ đầu tư, vị trí..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-slate-50/50 border-slate-200 focus-visible:ring-blue-500/30 text-xs"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto">
            <select
              value={filterDeveloper}
              onChange={(e) => setFilterDeveloper(e.target.value)}
              className="text-xs font-medium bg-white border border-slate-200 rounded-lg p-2.5 flex-1 sm:flex-none focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value="all">Tất cả Chủ đầu tư</option>
              {uniqueDevelopers.map((d) => (
                <option key={d} value={d!}>{d}</option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="text-xs font-medium bg-white border border-slate-200 rounded-lg p-2.5 flex-1 sm:flex-none focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value="all">Tất cả Trạng thái</option>
              {uniqueStatuses.map((st) => (
                <option key={st} value={st!}>{st}</option>
              ))}
            </select>

            <select
              value={filterPublish}
              onChange={(e) => setFilterPublish(e.target.value)}
              className="text-xs font-medium bg-white border border-slate-200 rounded-lg p-2.5 flex-1 sm:flex-none focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value="all">Tất cả Hiển thị</option>
              <option value="published">Công khai</option>
              <option value="draft">Bản nháp</option>
            </select>

            {(searchTerm || filterDeveloper !== "all" || filterStatus !== "all" || filterPublish !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="text-xs text-slate-500 hover:text-slate-800 h-9 px-2.5"
                title="Đặt lại bộ lọc"
              >
                <RotateCcw className="size-3.5 mr-1" /> Đặt lại
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* PROJECT LIST TABLE / CARDS */}
      <Card className="border-slate-200/90 overflow-hidden shadow-sm bg-white rounded-2xl">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-900 text-sm">Danh sách dự án ({filteredItems.length})</h3>
            <Badge variant="outline" className="text-[10px] bg-white text-slate-600 font-semibold">
              Tổng {items.length} dự án
            </Badge>
          </div>
          <Badge className="bg-slate-100 text-slate-600 hover:bg-slate-100 border-none font-semibold text-xs">
            Mới nhất xếp trước
          </Badge>
        </div>

        {loading ? (
          <div className="p-16 text-center text-slate-400 space-y-2">
            <div className="animate-spin size-8 border-t-2 border-b-2 border-blue-600 rounded-full mx-auto"></div>
            <p className="text-xs font-medium">Đang tải danh sách dự án...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-16 text-center text-slate-400 bg-slate-50/20 space-y-3">
            <Landmark className="size-12 mx-auto text-slate-300 stroke-[1.5]" />
            <div>
              <p className="font-semibold text-slate-800 text-sm">Không tìm thấy dự án nào</p>
              <p className="text-xs text-slate-400 mt-0.5">Vui lòng thay đổi từ khóa hoặc bấm nút thêm dự án mới</p>
            </div>
            <Button
              onClick={handleStartCreate}
              variant="outline"
              size="sm"
              className="text-xs border-blue-200 text-blue-600 hover:bg-blue-50"
            >
              <Plus className="size-3.5 mr-1" /> Thêm dự án mới
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredItems.map((it) => (
              <div
                key={it.id}
                className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors group"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  {/* Thumbnail */}
                  <div className="w-24 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/80 shadow-xs relative">
                    {it.image_url ? (
                      <img src={it.image_url} alt={it.name} className="size-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <div className="size-full flex items-center justify-center bg-slate-100 text-slate-400">
                        <Landmark className="size-6" />
                      </div>
                    )}
                    {it.status && (
                      <span className={`absolute bottom-1 left-1 right-1 text-center text-[9px] font-bold py-0.5 px-1 rounded backdrop-blur-xs border shadow-xs ${getStatusBadgeClass(it.status)}`}>
                        {it.status}
                      </span>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4
                        onClick={() => handleStartEdit(it)}
                        className="font-bold text-slate-900 text-base truncate group-hover:text-blue-600 transition-colors cursor-pointer"
                        title={it.name}
                      >
                        {it.name}
                      </h4>

                      <Badge
                        variant={it.published ? "default" : "secondary"}
                        className={`cursor-pointer text-[10px] font-bold py-0.5 px-2 rounded-full border shadow-xs transition-colors ${
                          it.published
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                        }`}
                        onClick={() => togglePublish(it)}
                      >
                        {it.published ? "● Công khai" : "○ Bản nháp"}
                      </Badge>
                    </div>

                    {/* Metadata tags */}
                    <div className="text-xs text-slate-500 font-medium flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-slate-800 font-bold flex items-center gap-1">
                        <Building2 className="size-3 text-slate-400" />
                        {it.developer || "Chưa rõ CĐT"}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="flex items-center gap-1 text-slate-600">
                        <MapPin className="size-3 text-slate-400" />
                        {it.location || "Đà Nẵng"}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-blue-600 font-bold flex items-center gap-0.5">
                        <DollarSign className="size-3 text-blue-500" />
                        Giá từ {it.price_from || "Liên hệ"}
                      </span>
                      {it.scale && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-600 flex items-center gap-1">
                            <Layers className="size-3 text-slate-400" />
                            {it.scale}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Preview URL */}
                    <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1 pt-0.5">
                      <span>URL:</span>
                      <a
                        href={`/du-an/${it.slug || slugify(it.name)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline flex items-center gap-0.5"
                      >
                        /du-an/{it.slug || slugify(it.name)}
                        <ArrowUpRight className="size-3" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  <a
                    href={`/du-an/${it.slug || slugify(it.name)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="size-8 flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Xem dự án trên website"
                  >
                    <Eye className="size-4" />
                  </a>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleStartEdit(it)}
                    className="size-8 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                    title="Chỉnh sửa dự án"
                  >
                    <Edit2 className="size-4" />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => remove(it.id)}
                    className="size-8 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    title="Xóa dự án"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* WORDPRESS & REAL ESTATE PROJECT MODAL */}
      <ProjectEditorModal
        open={modalOpen}
        onClose={handleCloseModal}
        onSave={handleSaveProject}
        editingItem={editingItem}
        isMock={isMock}
      />
    </div>
  );
}

/* ---------- 4. NEWS MANAGER (WordPress Style Rich Editor & SEO Preview) ---------- */
function NewsManager({ isMock }: { isMock: boolean }) {
  const { user, isAdmin } = useAuth();
  const [items, setItems] = useState<NewsPostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  
  // Editor Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<NewsPostRow | null>(null);

  const load = async () => {
    setLoading(true);
    if (isMock) {
      const mockRole = localStorage.getItem("bds_mock_role");
      let mockList = LOCAL_DB.getNews();
      if (mockRole === "collaborator") {
        mockList = mockList.map((n, idx) => idx < 1 ? { ...n, created_by: "mock-collaborator-id" } : n);
        mockList = mockList.filter(n => n.created_by === "mock-collaborator-id");
      }
      setItems(mockList);
    } else {
      try {
        let query = supabase.from("news_posts").select("*");
        if (!isAdmin) {
          query = query.eq("created_by", user?.id || "");
        }
        const { data, error } = await query.order("created_at", { ascending: false });
        if (error) throw error;
        setItems(data || []);
      } catch (err) {
        console.warn("Supabase fetch failed, falling back to mock storage:", err);
        setItems(LOCAL_DB.getNews());
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [isMock]);

  const handleOpenCreateModal = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (it: NewsPostRow) => {
    setEditingItem(it);
    setModalOpen(true);
  };

  const handleSaveModal = async (formData: NewsFormData) => {
    const isPublic = formData.publishStatus === "public";
    const isScheduled = formData.publishStatus === "scheduled";
    
    let publishedAt: string | null = null;
    if (isPublic) {
      publishedAt = editingItem?.published_at || new Date().toISOString();
    } else if (isScheduled) {
      publishedAt = new Date(formData.scheduledAt).toISOString();
    }

    const payload = {
      title: formData.title,
      slug: formData.slug || slugify(formData.title),
      excerpt: formData.excerpt || null,
      content: formData.content || null,
      author: formData.author || null,
      category: formData.category || null,
      category_id: formData.category_id || null,
      cover_image: formData.cover_image || null,
      images: formData.images as Json,
      published: isPublic,
      published_at: publishedAt,
      created_by: editingItem ? editingItem.created_by : (user?.id || null),
      // Extended Metadata
      tags: formData.tags,
      focus_keyword: formData.focusKeyword,
      seo_title: formData.seoTitle,
      seo_description: formData.seoDescription,
    };

    if (isMock) {
      try {
        if (editingItem) {
          LOCAL_DB.saveNews({ ...payload, id: editingItem.id });
          toast.success("Đã cập nhật bài viết thành công");
        } else {
          LOCAL_DB.saveNews(payload);
          toast.success("Đã phát hành bài viết mới thành công");
        }
        load();
      } catch (err: any) {
        console.error("Local save error:", err);
        toast.error(`Không thể lưu bài viết: Dung lượng LocalStorage có thể đã đầy! ${err.message}`);
      }
    } else {
      try {
        let error;
        if (editingItem) {
          const res = await supabase.from("news_posts").update(payload as any).eq("id", editingItem.id);
          error = res.error;
        } else {
          const res = await supabase.from("news_posts").insert(payload as any);
          error = res.error;
        }
        if (error) throw error;
        toast.success(editingItem ? "Đã lưu cập nhật bài viết" : "Đã đăng bài tin tức thành công!");
        load();
      } catch (err: any) {
        toast.error(`Lỗi: ${err.message}`);
      }
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa bài viết này?")) return;
    
    if (isMock) {
      LOCAL_DB.deleteNews(id);
      toast.success("Đã xóa bài viết (Mock DB)");
      load();
    } else {
      try {
        const { error } = await supabase.from("news_posts").delete().eq("id", id);
        if (error) throw error;
        toast.success("Đã xóa bài viết thành công");
        load();
      } catch (err: any) {
        toast.error(`Lỗi: ${err.message}`);
      }
    }
  };

  const togglePublish = async (it: NewsPostRow) => {
    if (isMock) {
      LOCAL_DB.togglePublishNews(it.id);
      toast.success("Đã thay đổi trạng thái hiển thị bài viết");
      load();
    } else {
      try {
        const { error } = await supabase
          .from("news_posts")
          .update({ 
            published: !it.published,
            published_at: !it.published ? new Date().toISOString() : null
          })
          .eq("id", it.id);
        if (error) throw error;
        toast.success("Đã cập nhật hiển thị bài viết");
        load();
      } catch (err: any) {
        toast.error(`Lỗi: ${err.message}`);
      }
    }
  };

  const filteredItems = items.filter((it) => {
    const matchesSearch = it.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (it.excerpt && it.excerpt.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCat = filterCategory === "all" || it.category === filterCategory;
    return matchesSearch && matchesCat;
  });

  const uniqueCategories = Array.from(new Set(["Pháp lý", ...items.map((i) => i.category).filter(Boolean)]));

  return (
    <div className="space-y-6">
      {/* TOP HEADER BAR */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h2 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
            <Newspaper className="size-5 text-blue-600" /> Quản lý Bài viết & Sự kiện
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Soạn thảo bài viết chuẩn SEO, định dạng Rich Text chuyên nghiệp
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => setCategoryModalOpen(true)}
            className="border-purple-200 text-purple-700 hover:bg-purple-50 text-xs font-semibold py-5 px-4 rounded-xl flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <FolderOpen className="size-4 text-purple-600" /> Quản lý Chuyên mục
          </Button>

          <Button
            onClick={handleOpenCreateModal}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs py-5 px-5 rounded-xl shadow-lg shadow-blue-500/10 flex items-center gap-2 transition-all duration-300 cursor-pointer"
          >
            <Plus className="size-4" /> Viết bài mới
          </Button>
        </div>
      </div>

      {/* FILTER & LIST SECTION */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl shadow-sm border border-slate-100">
          <div className="relative w-full flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <Input
              placeholder="Tìm kiếm theo tiêu đề, tóm tắt..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-slate-50/50 border-slate-200/80 focus-visible:ring-blue-500/30"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-lg p-2 w-full sm:w-auto focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">Tất cả Chuyên mục</option>
            {uniqueCategories.map((c) => (
              <option key={c} value={c!}>{c}</option>
            ))}
          </select>
        </div>

        <Card className="border-slate-100 overflow-hidden shadow-sm bg-white rounded-2xl">
          <div className="px-5 py-4 border-b border-slate-50 flex items-center justify-between bg-slate-50/20">
            <h3 className="font-bold text-slate-900 text-sm">Danh sách tin bài ({filteredItems.length})</h3>
            <Badge className="bg-slate-100 text-slate-600 hover:bg-slate-100 border-none font-semibold text-xs">
              Mới nhất xếp trước
            </Badge>
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <div className="animate-spin size-8 border-t-2 border-b-2 border-blue-600 rounded-full mx-auto"></div>
              <p className="text-xs font-medium">Đang tải danh sách bài viết...</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-16 text-center text-slate-400 bg-slate-50/20">
              <Newspaper className="size-12 mx-auto text-slate-300 stroke-[1.5] mb-2" />
              <p className="font-semibold text-slate-800 text-sm">Không tìm thấy bài viết nào</p>
              <p className="text-xs text-slate-400 mt-0.5">Bấm nút "Viết bài mới" phía trên để tạo bài viết đầu tiên</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredItems.map((it) => (
                <div key={it.id} className="p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 hover:bg-slate-50/40 transition-colors group">
                  <div className="w-24 h-16 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/40 relative">
                    {it.cover_image ? (
                      <img src={it.cover_image} alt={it.title} className="size-full object-cover" />
                    ) : (
                      <div className="size-full flex items-center justify-center bg-slate-100 text-slate-400">
                        <Newspaper className="size-5" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 
                        onClick={() => handleOpenEditModal(it)}
                        className="font-bold text-slate-900 text-sm truncate group-hover:text-blue-600 transition-colors cursor-pointer"
                      >
                        {it.title}
                      </h4>
                      <Badge
                        variant={it.published ? "default" : "secondary"}
                        className={`cursor-pointer text-[10px] font-bold py-0.5 px-2.5 rounded-full border-none shadow-xs shrink-0 ${
                          it.published ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                        onClick={() => togglePublish(it)}
                      >
                        {it.published ? "Công khai" : "Nháp"}
                      </Badge>
                    </div>
                    
                    <p className="text-xs text-slate-500 line-clamp-1 mt-1">{it.excerpt || "Chưa có đoạn tóm tắt..."}</p>
                    
                    <div className="text-xs text-slate-400 font-medium flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-2">
                      <span className="text-slate-700 font-bold flex items-center gap-1">
                        <User className="size-3 text-slate-400" />
                        {it.author || "Ban Biên Tập"}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="flex items-center gap-1 text-purple-600 font-semibold">
                        <Tag className="size-3" />
                        {it.category || "Thị trường BĐS"}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="flex items-center gap-1 text-slate-500">
                        <Calendar className="size-3 text-slate-400" />
                        {new Date(it.created_at).toLocaleDateString("vi-VN")}
                      </span>

                      {/* Display Tag Pills if available */}
                      {Array.isArray((it as any).tags) && (it as any).tags.length > 0 && (
                        <>
                          <span className="text-slate-300">•</span>
                          <div className="flex items-center gap-1">
                            {(it as any).tags.slice(0, 3).map((t: string) => (
                              <Badge key={t} variant="outline" className="text-[9px] py-0 px-1 border-slate-200 bg-slate-50">
                                #{t}
                              </Badge>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center pt-2 sm:pt-0">
                    <Button
                      asChild
                      variant="ghost"
                      size="icon"
                      className="size-8 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                      title="Xem bài viết trên trang chủ"
                    >
                      <Link 
                        to="/tin-tuc/$slug" 
                        params={{ slug: it.slug }} 
                        target="_blank"
                      >
                        <Eye className="size-4" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenEditModal(it)}
                      className="h-8 px-2.5 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg flex items-center gap-1"
                    >
                      <Edit2 className="size-3.5" /> Chỉnh sửa
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => remove(it.id)}
                      className="size-8 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                      title="Xóa bài viết"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* WORDPRESS-STYLE FULL RICH EDITOR MODAL */}
      <NewsEditorModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveModal}
        editingItem={editingItem}
        isMock={isMock}
      />

      {/* CATEGORY MANAGEMENT MODAL */}
      <CategoryManagerModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        isMock={isMock}
        onCategoriesUpdated={load}
      />
    </div>
  );
}

/* ---------- 5. EXAMS MANAGER (Trang 1: Quản lý Đề thi & Câu hỏi) ---------- */
function ExamsManager({ isMock }: { isMock: boolean }) {
  const [items, setItems] = useState<ExamSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCertType, setFilterCertType] = useState("all");
  const [editingItem, setEditingItem] = useState<ExamSet | null>(null);

  // Form state
  const [form, setForm] = useState({
    title: "",
    certificateType: "Môi giới BĐS" as "Môi giới BĐS" | "Định giá BĐS" | "Quản lý Sàn BĐS",
    durationMinutes: 60,
    passingScorePercent: 70,
    published: true,
    questions: [] as ExamQuestion[],
  });

  // Question editing sub-form state
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQIndex, setEditingQIndex] = useState<number | null>(null);
  const [qForm, setQForm] = useState({
    id: "",
    content: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctOption: "A" as "A" | "B" | "C" | "D",
    explanation: "",
  });

  const [saving, setSaving] = useState(false);
  const [showSmartImporter, setShowSmartImporter] = useState(false);

  const handleImportParsedQuestions = (parsedList: ParsedQuestion[]) => {
    const convertedQuestions: ExamQuestion[] = parsedList.map((pq) => {
      let options = pq.options || [];
      if (options.length === 0 && pq.subStatements && pq.subStatements.length > 0) {
        options = pq.subStatements.map((sub) => ({
          key: sub.key.toUpperCase() as any,
          text: sub.text,
        }));
      }
      if (options.length === 0) {
        options = [
          { key: "A", text: "Đáp án A" },
          { key: "B", text: "Đáp án B" },
          { key: "C", text: "Đáp án C" },
          { key: "D", text: "Đáp án D" },
        ];
      }
      let correctOption = "A";
      if (pq.answer) {
        const match = pq.answer.match(/([A-D])/i);
        if (match) correctOption = match[1].toUpperCase();
      }
      return {
        id: pq.id || "q-smart-" + Math.random().toString(36).substring(2, 9),
        content: pq.title,
        options,
        correctOption: correctOption as any,
        explanation: pq.explanation || "",
        type: pq.type,
        context: pq.context,
        subStatements: pq.subStatements,
      };
    });

    setForm((prev) => ({
      ...prev,
      questions: [...prev.questions, ...convertedQuestions],
    }));
  };

  const load = () => {
    setLoading(true);
    setItems(LOCAL_DB.getExams());
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [isMock]);

  const handleStartEdit = (it: ExamSet) => {
    setEditingItem(it);
    setForm({
      title: it.title,
      certificateType: it.certificateType,
      durationMinutes: it.durationMinutes,
      passingScorePercent: it.passingScorePercent,
      published: it.published,
      questions: it.questions || [],
    });
    setShowQuestionForm(false);
    setEditingQIndex(null);
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    setForm({
      title: "",
      certificateType: "Môi giới BĐS",
      durationMinutes: 60,
      passingScorePercent: 70,
      published: true,
      questions: [],
    });
    setShowQuestionForm(false);
    setEditingQIndex(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("Vui lòng nhập tên đề thi!");
      return;
    }
    setSaving(true);
    try {
      if (editingItem) {
        LOCAL_DB.saveExam({ ...form, id: editingItem.id });
        toast.success("Đã cập nhật bộ đề thi thành công!");
      } else {
        LOCAL_DB.saveExam(form);
        toast.success("Đã tạo bộ đề thi mới thành công!");
      }
      handleCancelEdit();
      load();
    } catch (err: any) {
      toast.error("Lỗi khi lưu đề thi: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa bộ đề thi này?")) return;
    LOCAL_DB.deleteExam(id);
    toast.success("Đã xóa bộ đề thi");
    if (editingItem && editingItem.id === id) handleCancelEdit();
    load();
  };

  const togglePublish = (it: ExamSet) => {
    LOCAL_DB.togglePublishExam(it.id);
    toast.success("Đã thay đổi trạng thái phát hành đề thi");
    load();
  };

  // Question sub-form handlers
  const handleAddOrUpdateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qForm.content.trim()) {
      toast.error("Vui lòng nhập nội dung câu hỏi!");
      return;
    }
    const newQuestion: ExamQuestion = {
      id: qForm.id || "q-" + Math.random().toString(36).substring(2, 9),
      content: qForm.content,
      options: [
        { key: "A", text: qForm.optionA || "Đáp án A" },
        { key: "B", text: qForm.optionB || "Đáp án B" },
        { key: "C", text: qForm.optionC || "Đáp án C" },
        { key: "D", text: qForm.optionD || "Đáp án D" },
      ],
      correctOption: qForm.correctOption,
      explanation: qForm.explanation,
    };

    if (editingQIndex !== null) {
      const updated = [...form.questions];
      updated[editingQIndex] = newQuestion;
      setForm(prev => ({ ...prev, questions: updated }));
      toast.success("Đã cập nhật câu hỏi!");
    } else {
      setForm(prev => ({ ...prev, questions: [...prev.questions, newQuestion] }));
      toast.success("Đã thêm câu hỏi vào bộ đề!");
    }

    setQForm({
      id: "",
      content: "",
      optionA: "",
      optionB: "",
      optionC: "",
      optionD: "",
      correctOption: "A",
      explanation: "",
    });
    setEditingQIndex(null);
    setShowQuestionForm(false);
  };

  const handleEditQuestion = (index: number, q: ExamQuestion) => {
    setEditingQIndex(index);
    setQForm({
      id: q.id,
      content: q.content,
      optionA: q.options.find(o => o.key === "A")?.text || "",
      optionB: q.options.find(o => o.key === "B")?.text || "",
      optionC: q.options.find(o => o.key === "C")?.text || "",
      optionD: q.options.find(o => o.key === "D")?.text || "",
      correctOption: (["A", "B", "C", "D"].includes(q.correctOption) ? q.correctOption : "A") as "A" | "B" | "C" | "D",
      explanation: q.explanation || "",
    });
    setShowQuestionForm(true);
  };

  const handleDeleteQuestion = (index: number) => {
    setForm(prev => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== index)
    }));
    toast.success("Đã xóa câu hỏi khỏi danh sách");
  };

  const handleImportMockExcel = () => {
    const mockQuestionsPreset: ExamQuestion[] = [
      {
        id: "q-imp-1",
        content: "Theo quy định, tổ chức kinh doanh dịch vụ môi giới BĐS phải công khai thông tin gì tại trụ sở?",
        options: [
          { key: "A", text: "Thông tin về bất động sản đưa vào kinh doanh và giấy chứng nhận hành nghề của môi giới." },
          { key: "B", text: "Số tài khoản cá nhân của giám đốc doanh nghiệp." },
          { key: "C", text: "Thông tin danh sách người thân của khách hàng." },
          { key: "D", text: "Bản sao chứng minh nhân dân của người mua." }
        ],
        correctOption: "A",
        explanation: "Doanh nghiệp kinh doanh dịch vụ BĐS có trách nhiệm công khai thông tin minh bạch về BĐS và chứng chỉ hành nghề."
      },
      {
        id: "q-imp-2",
        content: "Trường hợp đơn phương chấm dứt hợp đồng môi giới BĐS, bên vi phạm phải chịu trách nhiệm gì?",
        options: [
          { key: "A", text: "Bồi thường thiệt hại và chịu phạt vi phạm theo thỏa thuận trong hợp đồng." },
          { key: "B", text: "Không chịu bất kỳ trách nhiệm nào." },
          { key: "C", text: "Tự động gia hạn hợp đồng thêm 1 năm." },
          { key: "D", text: "Chịu phạt hành chính tối đa 500 triệu đồng." }
        ],
        correctOption: "A",
        explanation: "Theo pháp luật dân sự và kinh doanh BĐS, bên vi phạm nghĩa vụ hợp đồng phải bồi thường thiệt hại thực tế phát sinh."
      }
    ];

    setForm(prev => ({
      ...prev,
      questions: [...prev.questions, ...mockQuestionsPreset]
    }));
    toast.success("Đã nhập thành công 2 câu hỏi trắc nghiệm từ Excel/JSON!");
  };

  const filteredItems = items.filter((it) => {
    const matchesSearch = it.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCert = filterCertType === "all" || it.certificateType === filterCertType;
    return matchesSearch && matchesCert;
  });

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      
      {/* LEFT COLUMN: EXAM SETS LIST */}
      <div className="lg:col-span-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl shadow-sm border border-slate-100">
          <div className="relative w-full flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <Input
              placeholder="Tìm tên đề thi..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-slate-50/50 border-slate-200/80 focus-visible:ring-teal-500/30"
            />
          </div>
          <div className="w-full sm:w-auto">
            <select
              value={filterCertType}
              onChange={(e) => setFilterCertType(e.target.value)}
              className="text-xs font-medium bg-white border border-slate-200 rounded-lg p-2.5 w-full focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              <option value="all">Tất cả Loại chứng chỉ</option>
              <option value="Môi giới BĐS">Môi giới BĐS</option>
              <option value="Định giá BĐS">Định giá BĐS</option>
              <option value="Quản lý Sàn BĐS">Quản lý Sàn BĐS</option>
            </select>
          </div>
        </div>

        <Card className="border-slate-100 overflow-hidden shadow-sm bg-white">
          <div className="px-5 py-4 border-b border-slate-50 flex items-center justify-between bg-slate-50/20">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FileText className="size-4 text-teal-600" />
              Danh sách bộ đề thi ({filteredItems.length})
            </h3>
            <Badge className="bg-teal-50 text-teal-700 hover:bg-teal-50 border-none font-semibold text-xs">
              Mới nhất xếp trước
            </Badge>
          </div>

          {loading ? (
            <div className="p-8 text-center text-slate-400 space-y-2">
              <div className="animate-spin size-8 border-t-2 border-b-2 border-teal-600 rounded-full mx-auto"></div>
              <p className="text-xs font-medium">Đang tải danh sách đề thi...</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-16 text-center text-slate-400 bg-slate-50/20">
              <GraduationCap className="size-12 mx-auto text-slate-300 stroke-[1.5] mb-2" />
              <p className="font-semibold text-slate-800 text-sm">Không tìm thấy bộ đề thi nào</p>
              <p className="text-xs text-slate-400 mt-0.5">Vui lòng điều chỉnh bộ lọc hoặc thêm bộ đề mới bên phải</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[72vh] overflow-y-auto">
              {filteredItems.map((it) => (
                <div key={it.id} className="p-4 space-y-3 hover:bg-slate-50/40 transition-colors group">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] font-bold py-0 h-4 px-2 border-teal-200 bg-teal-50 text-teal-700">
                          {it.certificateType}
                        </Badge>
                        <Badge
                          variant={it.published ? "default" : "secondary"}
                          className={`cursor-pointer text-[10px] font-bold py-0.5 px-2 rounded-full border-none shadow-sm ${
                            it.published ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                          onClick={() => togglePublish(it)}
                        >
                          {it.published ? "Công khai" : "Bản nháp"}
                        </Badge>
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm group-hover:text-teal-600 transition-colors line-clamp-2">
                        {it.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleStartEdit(it)}
                        className="size-8 text-slate-500 hover:text-teal-600 hover:bg-teal-50 rounded-lg"
                        title="Chỉnh sửa bộ đề & câu hỏi"
                      >
                        <Edit2 className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(it.id)}
                        className="size-8 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        title="Xóa bộ đề"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Exam metadata bar */}
                  <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50/60 rounded-lg text-xs font-medium text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <HelpCircle className="size-3.5 text-teal-600" />
                      <span><strong>{it.questions ? it.questions.length : it.questionCount}</strong> câu hỏi</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="size-3.5 text-amber-600" />
                      <span><strong>{it.durationMinutes}</strong> phút</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="size-3.5 text-emerald-600" />
                      <span>Điểm Đạt: <strong>{it.passingScorePercent}%</strong></span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* RIGHT COLUMN: ACTION FORM */}
      <div className="lg:col-span-6 space-y-4">
        <Card className="p-6 border-slate-100 shadow-sm bg-white space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              {editingItem ? (
                <>
                  <Edit2 className="size-4 text-teal-600" /> Cập nhật bộ đề thi
                </>
              ) : (
                <>
                  <Plus className="size-4 text-teal-600" /> Tạo bộ đề thi mới
                </>
              )}
            </h3>
            {editingItem && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleCancelEdit}
                className="h-7 text-xs hover:bg-slate-100 text-slate-500 hover:text-slate-900"
              >
                <ArrowLeft className="size-3 mr-1" /> Tạo mới
              </Button>
            )}
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider text-slate-500 font-bold">Tên bộ đề thi <span className="text-red-500">*</span></Label>
              <Input
                required
                placeholder="Ví dụ: Đề thi thử Chứng chỉ Môi giới BĐS - Bộ đề số 01..."
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="border-slate-200/80 focus-visible:ring-teal-500/30"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider text-slate-500 font-bold">Loại chứng chỉ</Label>
                <select
                  value={form.certificateType}
                  onChange={(e) => setForm({ ...form, certificateType: e.target.value as any })}
                  className="w-full text-xs font-medium bg-white border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-teal-500"
                >
                  <option value="Môi giới BĐS">Môi giới BĐS</option>
                  <option value="Định giá BĐS">Định giá BĐS</option>
                  <option value="Quản lý Sàn BĐS">Quản lý Sàn BĐS</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider text-slate-500 font-bold flex items-center gap-0.5">
                  <Clock className="size-3 text-slate-400" /> Thời gian (phút)
                </Label>
                <Input
                  type="number"
                  required
                  min={5}
                  max={180}
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                  className="border-slate-200/80 focus-visible:ring-teal-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-wider text-slate-500 font-bold flex items-center gap-0.5">
                  <Award className="size-3 text-slate-400" /> Điểm Đạt (%)
                </Label>
                <Input
                  type="number"
                  required
                  min={10}
                  max={100}
                  value={form.passingScorePercent}
                  onChange={(e) => setForm({ ...form, passingScorePercent: Number(e.target.value) })}
                  className="border-slate-200/80 focus-visible:ring-teal-500/30"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 bg-slate-50/40">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-slate-800">Trạng thái phát hành</div>
                <div className="text-[10px] text-slate-400 font-medium">Bật để thí sinh có thể chọn làm bài thi này</div>
              </div>
              <Switch 
                checked={form.published} 
                onCheckedChange={(v) => setForm({ ...form, published: v })} 
              />
            </div>

            {/* QUESTION MANAGEMENT SECTION */}
            <div className="pt-2 space-y-3 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-slate-100">
                <div className="space-y-0.5 min-w-0">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5 flex-wrap">
                    <HelpCircle className="size-4 text-teal-600 shrink-0" />
                    <span>Danh sách câu hỏi</span>
                    <Badge variant="outline" className="text-[11px] font-bold py-0 h-4 px-2 border-teal-300 bg-teal-50 text-teal-700">
                      {form.questions.length} câu
                    </Badge>
                  </h4>
                  <p className="text-[11px] text-slate-400">Quản lý câu hỏi trắc nghiệm, tình huống & tự luận</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setShowSmartImporter(true)}
                    className="h-8 text-xs bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-semibold shadow-sm"
                    title="Nhập tự động từ văn bản thô AI Smart Importer"
                  >
                    <Sparkles className="size-3.5 mr-1 animate-pulse" />
                    Thêm thông minh (AI)
                  </Button>
                </div>
              </div>

              {/* Secondary Action Toolbar Bar */}
              <div className="flex items-center justify-between gap-2 p-2 bg-slate-50/70 border border-slate-200/80 rounded-xl text-xs">
                <span className="text-[11px] text-slate-500 font-medium pl-1 hidden sm:inline">
                  Tùy chọn nạp câu hỏi khác:
                </span>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleImportMockExcel}
                    className="h-7 text-xs border-slate-200 text-slate-700 hover:bg-white bg-white font-medium"
                    title="Nhập nhanh dữ liệu mẫu Excel/JSON"
                  >
                    <FileSpreadsheet className="size-3 mr-1 text-teal-600" />
                    Nhập Excel
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingQIndex(null);
                      setQForm({
                        id: "",
                        content: "",
                        optionA: "",
                        optionB: "",
                        optionC: "",
                        optionD: "",
                        correctOption: "A",
                        explanation: "",
                      });
                      setShowQuestionForm(!showQuestionForm);
                    }}
                    className="h-7 text-xs border-teal-300 text-teal-800 bg-teal-50/50 hover:bg-teal-100 font-semibold"
                  >
                    <Plus className="size-3 mr-1 text-teal-600" />
                    Thêm thủ công
                  </Button>
                </div>
              </div>

              {/* Sub-form to Add/Edit a Question */}
              {showQuestionForm && (
                <div className="p-4 bg-teal-50/40 border border-teal-200/80 rounded-xl space-y-3 transition-all duration-200">
                  <div className="flex items-center justify-between pb-2 border-b border-teal-100">
                    <h5 className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                      <Sparkles className="size-3.5 text-teal-600" />
                      {editingQIndex !== null ? "Chỉnh sửa câu hỏi" : "Tạo câu hỏi trắc nghiệm mới"}
                    </h5>
                    <button
                      type="button"
                      onClick={() => setShowQuestionForm(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-bold text-slate-700">Nội dung câu hỏi <span className="text-red-500">*</span></Label>
                    <Textarea
                      placeholder="Nhập nội dung câu hỏi trắc nghiệm..."
                      rows={2}
                      value={qForm.content}
                      onChange={(e) => setQForm({ ...qForm, content: e.target.value })}
                      className="text-xs bg-white border-slate-200 focus-visible:ring-teal-500/30"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">Đáp án A</Label>
                      <Input
                        placeholder="Nội dung đáp án A"
                        value={qForm.optionA}
                        onChange={(e) => setQForm({ ...qForm, optionA: e.target.value })}
                        className="text-xs bg-white border-slate-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">Đáp án B</Label>
                      <Input
                        placeholder="Nội dung đáp án B"
                        value={qForm.optionB}
                        onChange={(e) => setQForm({ ...qForm, optionB: e.target.value })}
                        className="text-xs bg-white border-slate-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">Đáp án C</Label>
                      <Input
                        placeholder="Nội dung đáp án C"
                        value={qForm.optionC}
                        onChange={(e) => setQForm({ ...qForm, optionC: e.target.value })}
                        className="text-xs bg-white border-slate-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">Đáp án D</Label>
                      <Input
                        placeholder="Nội dung đáp án D"
                        value={qForm.optionD}
                        onChange={(e) => setQForm({ ...qForm, optionD: e.target.value })}
                        className="text-xs bg-white border-slate-200"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-emerald-700">Đáp án đúng chuẩn</Label>
                      <select
                        value={qForm.correctOption}
                        onChange={(e) => setQForm({ ...qForm, correctOption: e.target.value as any })}
                        className="w-full text-xs font-bold text-emerald-800 bg-white border border-emerald-300 rounded-lg p-2 focus:outline-none"
                      >
                        <option value="A">Đáp án A</option>
                        <option value="B">Đáp án B</option>
                        <option value="C">Đáp án C</option>
                        <option value="D">Đáp án D</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">Giải thích đáp án</Label>
                      <Input
                        placeholder="Trích dẫn điều luật hoặc căn cứ..."
                        value={qForm.explanation}
                        onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
                        className="text-xs bg-white border-slate-200"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowQuestionForm(false)}
                      className="h-7 text-xs text-slate-500"
                    >
                      Hủy
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleAddOrUpdateQuestion}
                      className="h-7 text-xs bg-teal-700 hover:bg-teal-600 text-white font-semibold"
                    >
                      {editingQIndex !== null ? "Lưu thay đổi câu hỏi" : "Thêm vào danh sách"}
                    </Button>
                  </div>
                </div>
              )}

              {/* Questions List preview */}
              {form.questions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  Chưa có câu hỏi nào trong bộ đề này. Bấm <strong className="text-teal-700">"Thêm thông minh (AI)"</strong>, <strong>"Nhập Excel"</strong> hoặc <strong>"Thêm thủ công"</strong> để nạp câu hỏi.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {form.questions.map((q, idx) => (
                    <div key={q.id || idx} className="p-3 bg-slate-50/70 border border-slate-200/70 rounded-lg text-xs space-y-1.5 relative group">
                      <div className="flex items-start justify-between gap-2 pr-14">
                        <span className="font-bold text-slate-800">
                          Câu {idx + 1}: {q.content}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Đáp án đúng: {q.correctOption}
                        </span>
                        {q.explanation && (
                          <span className="text-slate-500 truncate">
                            - {q.explanation}
                          </span>
                        )}
                      </div>

                      <div className="absolute right-2 top-2.5 flex items-center gap-1 opacity-80 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => handleEditQuestion(idx, q)}
                          className="p-1 text-slate-400 hover:text-teal-600"
                          title="Sửa câu hỏi"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(idx)}
                          className="p-1 text-slate-400 hover:text-red-600"
                          title="Xóa câu hỏi"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button 
              type="submit" 
              disabled={saving} 
              className="w-full bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-semibold shadow-lg shadow-teal-500/10 transition-all duration-300 py-5 h-auto rounded-xl"
            >
              {saving ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="animate-spin size-4 border-2 border-t-transparent border-white rounded-full"></span>
                  Đang lưu...
                </span>
              ) : editingItem ? (
                "Cập nhật đề thi"
              ) : (
                "Lưu bộ đề thi"
              )}
            </Button>
          </form>
        </Card>
      </div>

      {/* SMART QUESTION IMPORTER MODAL */}
      <SmartQuestionImporterModal
        isOpen={showSmartImporter}
        onClose={() => setShowSmartImporter(false)}
        examTitle={form.title || "Bộ đề thi mới"}
        onImportQuestions={handleImportParsedQuestions}
      />

    </div>
  );
}

/* ---------- 6. EXAM RESULTS MANAGER (Trang 2: Kết quả & Người thi) ---------- */
function ExamResultsManager({ isMock }: { isMock: boolean }) {
  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);

  useEffect(() => {
    setLoading(true);
    setResults(LOCAL_DB.getExamResults());
    setLoading(false);
  }, [isMock]);

  const filteredResults = results.filter((res) => {
    const matchesSearch =
      res.candidateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      res.candidatePhone.includes(searchTerm) ||
      res.candidateEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      res.examTitle.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      filterStatus === "all"
        ? true
        : filterStatus === "passed"
        ? res.passed
        : !res.passed;

    return matchesSearch && matchesStatus;
  });

  const totalAttempts = results.length;
  const passedAttempts = results.filter(r => r.passed).length;
  const passRate = totalAttempts > 0 ? ((passedAttempts / totalAttempts) * 100).toFixed(1) : "0";
  const newTodayCount = results.filter(r => r.submittedAt.includes("2026-07-23")).length;

  return (
    <div className="space-y-6">
      
      {/* Quick Stats Header Cards */}
      <div className="grid sm:grid-cols-3 gap-5">
        <Card className="p-5 border-slate-100 bg-white shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Tổng lượt thi</p>
            <p className="text-2xl font-bold text-slate-900 tracking-tight">{totalAttempts}</p>
          </div>
          <div className="size-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users className="size-5" />
          </div>
        </Card>

        <Card className="p-5 border-slate-100 bg-white shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Tỷ lệ Đạt (%)</p>
            <p className="text-2xl font-bold text-emerald-600 tracking-tight">{passRate}%</p>
          </div>
          <div className="size-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Award className="size-5" />
          </div>
        </Card>

        <Card className="p-5 border-slate-100 bg-white shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Thí sinh mới hôm nay</p>
            <p className="text-2xl font-bold text-indigo-600 tracking-tight">{newTodayCount}</p>
          </div>
          <div className="size-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <GraduationCap className="size-5" />
          </div>
        </Card>
      </div>

      {/* Filter and Search controls */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl shadow-sm border border-slate-100">
        <div className="relative w-full flex-1">
          <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
          <Input
            placeholder="Tìm theo Tên thí sinh, SĐT, Email hoặc Tên bộ đề..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 bg-slate-50/50 border-slate-200/80 focus-visible:ring-blue-500/30"
          />
        </div>
        <div className="w-full sm:w-auto">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-lg p-2.5 w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">Tất cả Kết quả</option>
            <option value="passed">ĐẠT (Pass)</option>
            <option value="failed">KHÔNG ĐẠT (Fail)</option>
          </select>
        </div>
      </div>

      {/* Full Results Table */}
      <Card className="border-slate-100 overflow-hidden shadow-sm bg-white">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Users className="size-4 text-blue-600" />
            Danh sách kết quả thi ({filteredResults.length})
          </h3>
          <Badge className="bg-slate-100 text-slate-600 border-none font-semibold text-xs">
            Cập nhật thời gian thực
          </Badge>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 space-y-2">
            <div className="animate-spin size-8 border-t-2 border-b-2 border-blue-600 rounded-full mx-auto"></div>
            <p className="text-xs font-medium">Đang nạp dữ liệu thi...</p>
          </div>
        ) : filteredResults.length === 0 ? (
          <div className="p-16 text-center text-slate-400">
            <Users className="size-12 mx-auto text-slate-300 stroke-[1.5] mb-2" />
            <p className="font-semibold text-slate-800 text-sm">Không tìm thấy lượt thi nào</p>
            <p className="text-xs text-slate-400 mt-0.5">Thử tìm kiếm với từ khóa khác</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px] font-bold border-b border-slate-100">
                <tr>
                  <th className="py-3.5 px-6">Thí sinh</th>
                  <th className="py-3.5 px-4">Bộ đề đã thi</th>
                  <th className="py-3.5 px-4">Điểm số & Thời gian</th>
                  <th className="py-3.5 px-4 text-center">Trạng thái</th>
                  <th className="py-3.5 px-4">Ngày thi</th>
                  <th className="py-3.5 px-6 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredResults.map((res) => (
                  <tr key={res.id} className="hover:bg-slate-50/50 transition-colors">
                    
                    {/* Col 1: Candidate Info */}
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <img
                          src={res.candidateAvatar}
                          alt={res.candidateName}
                          className="size-9 rounded-full object-cover border border-slate-200"
                        />
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{res.candidateName}</div>
                          <div className="text-[11px] text-slate-400">{res.candidatePhone} • {res.candidateEmail}</div>
                        </div>
                      </div>
                    </td>

                    {/* Col 2: Exam set */}
                    <td className="py-4 px-4">
                      <div className="space-y-0.5 max-w-xs">
                        <Badge variant="outline" className="text-[10px] font-bold py-0 h-4 px-1.5 border-blue-200 bg-blue-50 text-blue-700">
                          {res.certificateType}
                        </Badge>
                        <div className="font-semibold text-slate-800 text-xs line-clamp-1">{res.examTitle}</div>
                      </div>
                    </td>

                    {/* Col 3: Score & Time */}
                    <td className="py-4 px-4">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900">{res.scoreText} ({res.scorePercent}%)</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="size-3 text-slate-400" /> Làm trong {res.timeSpentMinutes} phút
                        </div>
                      </div>
                    </td>

                    {/* Col 4: Result Badge */}
                    <td className="py-4 px-4 text-center">
                      {res.passed ? (
                        <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 font-bold border border-emerald-200 text-xs py-1 px-3 rounded-full inline-flex items-center gap-1">
                          <CheckCircle className="size-3.5 text-emerald-600" />
                          ĐẠT
                        </Badge>
                      ) : (
                        <Badge className="bg-red-100 text-red-800 hover:bg-red-100 font-bold border border-red-200 text-xs py-1 px-3 rounded-full inline-flex items-center gap-1">
                          <XCircle className="size-3.5 text-red-600" />
                          KHÔNG ĐẠT
                        </Badge>
                      )}
                    </td>

                    {/* Col 5: Date */}
                    <td className="py-4 px-4 whitespace-nowrap text-slate-500">
                      {res.submittedAt}
                    </td>

                    {/* Col 6: Actions */}
                    <td className="py-4 px-6 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedResult(res)}
                        className="text-xs border-slate-200 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 font-semibold"
                      >
                        <Eye className="size-3.5 mr-1.5" />
                        Xem chi tiết bài làm
                      </Button>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ---------- MODAL REVIEW CANDIDATE SUBMISSION DETAILS ---------- */}
      {selectedResult && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <Card className="max-w-3xl w-full bg-white border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col my-auto">
            
            {/* Modal Header */}
            <div className="p-6 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <img
                  src={selectedResult.candidateAvatar}
                  alt={selectedResult.candidateName}
                  className="size-11 rounded-full object-cover border-2 border-blue-400"
                />
                <div>
                  <h3 className="font-bold text-lg text-white flex items-center gap-2">
                    Chi tiết bài làm: {selectedResult.candidateName}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {selectedResult.candidatePhone} • {selectedResult.candidateEmail}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedResult(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Exam Summary Banner inside Modal */}
            <div className="p-4 bg-slate-50 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-medium shrink-0">
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Bài thi</span>
                <span className="font-bold text-slate-800 line-clamp-1">{selectedResult.examTitle}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Điểm kết quả</span>
                <span className="font-bold text-slate-900">{selectedResult.scoreText} ({selectedResult.scorePercent}%)</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Thời gian nộp</span>
                <span className="font-bold text-slate-800">{selectedResult.submittedAt}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Kết quả chung cuộc</span>
                {selectedResult.passed ? (
                  <span className="font-extrabold text-emerald-600">ĐẠT ĐẦU RÀO</span>
                ) : (
                  <span className="font-extrabold text-red-600">KHÔNG ĐẠT</span>
                )}
              </div>
            </div>

            {/* Modal Body: Answer items list */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-white">
              <h4 className="font-bold text-slate-900 text-sm uppercase tracking-wider text-slate-500 border-b pb-2">
                Chi tiết từng câu hỏi ({selectedResult.answers.length} câu)
              </h4>

              <div className="space-y-5">
                {selectedResult.answers.map((ans, qIdx) => (
                  <div key={ans.questionId || qIdx} className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/30 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <h5 className="font-bold text-slate-900 text-sm">
                        Câu {qIdx + 1}: {ans.questionContent}
                      </h5>
                      {ans.isCorrect ? (
                        <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 font-bold border-none text-[11px] shrink-0">
                          <Check className="size-3 mr-1 text-emerald-600" /> ĐÚNG
                        </Badge>
                      ) : (
                        <Badge className="bg-red-100 text-red-800 hover:bg-red-100 font-bold border-none text-[11px] shrink-0">
                          <X className="size-3 mr-1 text-red-600" /> SAI
                        </Badge>
                      )}
                    </div>

                    {/* Options list */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                      {ans.options.map((opt) => {
                        const isChosen = opt.key === ans.selectedOption;
                        const isCorrectKey = opt.key === ans.correctOption;

                        let style = "bg-white border-slate-200 text-slate-700";
                        if (isCorrectKey) {
                          style = "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold";
                        } else if (isChosen && !isCorrectKey) {
                          style = "bg-red-50 border-red-300 text-red-900 font-bold";
                        }

                        return (
                          <div
                            key={opt.key}
                            className={`p-2.5 rounded-lg border flex items-center justify-between ${style}`}
                          >
                            <span>
                              <strong>{opt.key}.</strong> {opt.text}
                            </span>
                            {isChosen && (
                              <Badge variant="outline" className="text-[9px] py-0 h-4 bg-white/80">
                                Lựa chọn của thí sinh
                              </Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Explanation */}
                    {ans.explanation && (
                      <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-lg text-xs text-blue-900 space-y-0.5">
                        <strong className="block text-blue-700">Giải thích đáp án:</strong>
                        <p>{ans.explanation}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <Button
                onClick={() => setSelectedResult(null)}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-6"
              >
                Đóng cửa sổ
              </Button>
            </div>

          </Card>
        </div>
      )}

    </div>
  );
}

/* ---------- USERS & BROKER MANAGEMENT COMPONENT ---------- */
function UsersManager({ isMock }: { isMock: boolean }) {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [verificationFilter, setVerificationFilter] = useState<string>("all");
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<UserAccount | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = () => {
    const list = LOCAL_USERS_DB.getUsers();
    setUsers(list);
  };

  const handleSaveUser = (updated: UserAccount) => {
    const newList = LOCAL_USERS_DB.saveUser(updated);
    setUsers(newList);
  };

  const handleToggleLock = (user: UserAccount) => {
    const isCurrentlyLocked = user.status === "locked";
    const newList = LOCAL_USERS_DB.toggleLockStatus(user.id);
    setUsers(newList);
    if (isCurrentlyLocked) {
      toast.success(`Đã mở khóa tài khoản cho ${user.name}`);
    } else {
      toast.warning(`Đã khóa tài khoản của ${user.name}`);
    }
  };

  const handleDeleteUser = (user: UserAccount) => {
    if (confirm(`Bạn có chắc chắn muốn xóa tài khoản "${user.name}"?`)) {
      const newList = LOCAL_USERS_DB.deleteUser(user.id);
      setUsers(newList);
      toast.success(`Đã xóa tài khoản ${user.name}`);
    }
  };

  // 4 Top Stat Cards
  const totalUsers = users.length;
  const brokerCount = users.filter((u) => u.role === "broker").length;
  const pendingBrokerCount = users.filter((u) => u.role === "broker" && !u.isVerified).length;
  const custAndCollabCount = users.filter((u) => u.role === "user" || u.role === "collaborator").length;

  // Filtered Users List
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.phone.includes(searchTerm);

    const matchesRole = roleFilter === "all" || u.role === roleFilter;

    let matchesVerification = true;
    if (verificationFilter === "verified") {
      matchesVerification = u.isVerified === true;
    } else if (verificationFilter === "unverified") {
      matchesVerification = u.isVerified === false && u.status === "active";
    } else if (verificationFilter === "locked") {
      matchesVerification = u.status === "locked";
    }

    return matchesSearch && matchesRole && matchesVerification;
  });

  return (
    <div className="space-y-6">
      {/* HEADER TITLE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="size-6 text-blue-600" /> Quản lý Thành viên & Phân quyền
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý tài khoản Admin, Nhà Môi Giới, Cộng tác viên, Khách hàng và cấp Huy hiệu Xác thực (Tick Xanh)
          </p>
        </div>
      </div>

      {/* 4 TOP STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Tổng Thành viên</span>
            <div className="text-2xl font-extrabold text-slate-900">{totalUsers}</div>
            <span className="text-[11px] text-emerald-600 font-medium">Đang hoạt động trên hệ thống</span>
          </div>
          <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Users className="size-6" />
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Môi giới (Broker)</span>
            <div className="text-2xl font-extrabold text-blue-600">{brokerCount}</div>
            <span className="text-[11px] text-blue-600 font-medium">Chuyên gia BĐS Đà Nẵng</span>
          </div>
          <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <BadgeCheck className="size-6 text-blue-600" />
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Chờ xác thực Tick Xanh</span>
            <div className="text-2xl font-extrabold text-amber-600">{pendingBrokerCount}</div>
            <span className="text-[11px] text-amber-600 font-medium">Cần kiểm duyệt hồ sơ</span>
          </div>
          <div className="size-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <ShieldAlert className="size-6" />
          </div>
        </div>

        {/* Card 4 */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Khách hàng & CTV</span>
            <div className="text-2xl font-extrabold text-teal-600">{custAndCollabCount}</div>
            <span className="text-[11px] text-teal-600 font-medium">Khách tìm mua / Đăng bài</span>
          </div>
          <div className="size-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
            <UserCheck className="size-6" />
          </div>
        </div>
      </div>

      {/* SEARCH & FILTERS BAR */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <Input
            placeholder="Tìm theo Tên, Email, Số điện thoại người dùng..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 bg-slate-50/50 border-slate-200 text-xs h-10"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          {/* Role Filter */}
          <div className="flex-1 md:w-48">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Tất cả Vai trò (Role)</option>
              <option value="admin">👑 Admin (Quản trị)</option>
              <option value="broker">💎 Môi giới (Broker)</option>
              <option value="collaborator">🟧 Cộng tác viên (CTV)</option>
              <option value="user">👤 Khách hàng thông thường</option>
            </select>
          </div>

          {/* Verification Status Filter */}
          <div className="flex-1 md:w-52">
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Tất cả Trạng thái</option>
              <option value="verified">✅ Đã xác minh (Tick Xanh)</option>
              <option value="unverified">⚠️ Chưa xác minh / Chờ duyệt</option>
              <option value="locked">🔒 Tài khoản bị khóa</option>
            </select>
          </div>
        </div>
      </div>

      {/* USER TABLE */}
      <Card className="bg-white border-slate-200 shadow-sm overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Thông tin người dùng</th>
                <th className="py-3.5 px-4">Phân loại / Vai trò</th>
                <th className="py-3.5 px-4">Trạng thái Môi giới</th>
                <th className="py-3.5 px-4">Số dư ví / Gói tin</th>
                <th className="py-3.5 px-4">Ngày tham gia</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400">
                    Không tìm thấy thành viên phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Col 1: User Info */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <img
                            src={u.avatar}
                            alt={u.name}
                            className="size-10 rounded-full object-cover border border-slate-200"
                          />
                          {u.status === "locked" && (
                            <span className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-0.5 shadow-sm">
                              <Lock className="size-3" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5 truncate">
                            {u.name}
                            {u.isVerified && (
                              <BadgeCheck className="size-3.5 text-blue-600 fill-blue-100 shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{u.email}</div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">{u.phone}</div>
                        </div>
                      </div>
                    </td>

                    {/* Col 2: Role Badge */}
                    <td className="py-3.5 px-4">
                      {u.role === "admin" && (
                        <Badge className="bg-purple-100 text-purple-800 border-purple-200 font-bold hover:bg-purple-100 text-[11px] px-2.5 py-0.5">
                          👑 Admin
                        </Badge>
                      )}
                      {u.role === "broker" && (
                        <Badge className="bg-blue-100 text-blue-800 border-blue-200 font-bold hover:bg-blue-100 text-[11px] px-2.5 py-0.5">
                          💎 Môi giới
                        </Badge>
                      )}
                      {u.role === "collaborator" && (
                        <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-bold hover:bg-amber-100 text-[11px] px-2.5 py-0.5">
                          🟧 Cộng tác viên
                        </Badge>
                      )}
                      {u.role === "user" && (
                        <Badge className="bg-slate-100 text-slate-700 border-slate-200 font-medium hover:bg-slate-100 text-[11px] px-2.5 py-0.5">
                          👤 Khách hàng
                        </Badge>
                      )}
                    </td>

                    {/* Col 3: Broker Verification */}
                    <td className="py-3.5 px-4">
                      {u.role === "broker" ? (
                        u.isVerified ? (
                          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50 text-[11px] font-semibold flex items-center gap-1 w-fit">
                            <BadgeCheck className="size-3 text-emerald-600" /> Đã xác minh
                          </Badge>
                        ) : (
                          <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50 text-[11px] font-semibold flex items-center gap-1 w-fit">
                            <Clock className="size-3 text-amber-600" /> Chưa xác thực / Chờ duyệt
                          </Badge>
                        )
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>

                    {/* Col 4: Wallet / Post Balance */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-800">
                          Còn <span className="text-blue-600 font-extrabold">{u.remainingPosts}</span> tin
                        </div>
                        {u.activePlan && u.activePlan !== "free" && (
                          <div className="text-[10px] text-teal-600 font-semibold flex items-center gap-1">
                            <Award className="size-3" /> Gói {u.activePlan.toUpperCase()} (Hạn: {u.planExpiry || "2026-12-31"})
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Col 5: Join Date */}
                    <td className="py-3.5 px-4 text-[11px] text-slate-500">
                      {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                    </td>

                    {/* Col 6: Actions */}
                    <td className="py-3.5 px-4 text-right space-x-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedUserForEdit(u);
                          setIsEditModalOpen(true);
                        }}
                        className="h-8 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold"
                      >
                        <Edit2 className="size-3.5 mr-1" /> Sửa / Phân quyền
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleLock(u)}
                        className={`h-8 text-xs font-semibold ${
                          u.status === "locked"
                            ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            : "border-red-200 text-red-600 hover:bg-red-50"
                        }`}
                      >
                        {u.status === "locked" ? (
                          <>
                            <Unlock className="size-3.5 mr-1" /> Mở khóa
                          </>
                        ) : (
                          <>
                            <Lock className="size-3.5 mr-1" /> Khóa
                          </>
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteUser(u)}
                        className="h-8 text-xs text-red-500 hover:text-red-700 hover:bg-red-50 px-2"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* EDIT & PERMISSION MODAL */}
      <UserEditModal
        open={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        user={selectedUserForEdit}
        onSave={handleSaveUser}
      />
    </div>
  );
}

/* ---------- BROKER PLANS & VERIFICATION QUEUE COMPONENT ---------- */
function BrokerPlansManager({ isMock }: { isMock: boolean }) {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [districtFilter, setDistrictFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [selectedBrokerForEdit, setSelectedBrokerForEdit] = useState<UserAccount | null>(null);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = () => {
    setUsers(LOCAL_USERS_DB.getUsers());
  };

  const allBrokers = users.filter((u) => u.role === "broker");
  const pendingVerificationList = allBrokers.filter((u) => !u.isVerified);

  const handleSaveBroker = (brokerData: UserAccount) => {
    const updatedUsers = LOCAL_USERS_DB.saveUser(brokerData);
    setUsers(updatedUsers);
  };

  const handleDeleteBroker = (broker: UserAccount) => {
    if (confirm(`Bạn có chắc chắn muốn xóa hồ sơ Môi giới "${broker.name}"? Thao tác này sẽ gỡ bỏ tài khoản khỏi hệ thống và website.`)) {
      const updatedUsers = LOCAL_USERS_DB.deleteUser(broker.id);
      setUsers(updatedUsers);
      toast.success(`Đã xóa hồ sơ môi giới ${broker.name}!`);
    }
  };

  const handleToggleLock = (broker: UserAccount) => {
    const isCurrentlyLocked = broker.status === "locked";
    const updatedUsers = LOCAL_USERS_DB.toggleLockStatus(broker.id);
    setUsers(updatedUsers);
    if (isCurrentlyLocked) {
      toast.success(`Đã mở khóa tài khoản môi giới ${broker.name}`);
    } else {
      toast.warning(`Đã tạm khóa tài khoản môi giới ${broker.name}`);
    }
  };

  const handleToggleVerification = (broker: UserAccount) => {
    if (!broker.isVerified) {
      const updatedUsers = LOCAL_USERS_DB.approveVerification(broker.id);
      setUsers(updatedUsers);
      toast.success(`Đã cấp Tick Xanh xác minh cho môi giới ${broker.name}!`);
    } else {
      const updatedUsers = LOCAL_USERS_DB.saveUser({ ...broker, isVerified: false });
      setUsers(updatedUsers);
      toast.info(`Đã thu hồi Tick Xanh của môi giới ${broker.name}`);
    }
  };

  const handleApproveVerification = (id: string, name: string) => {
    const updatedUsers = LOCAL_USERS_DB.approveVerification(id);
    setUsers(updatedUsers);
    toast.success(`Đã phê duyệt Tick Xanh xác minh danh tính cho Môi giới ${name}!`);
  };

  const filteredBrokers = allBrokers.filter((b) => {
    const matchesSearch =
      b.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.phone.includes(searchTerm) ||
      (b.district && b.district.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesDistrict = districtFilter === "all" || b.district === districtFilter;
    const matchesPlan = planFilter === "all" || b.activePlan === planFilter;

    let matchesStatus = true;
    if (statusFilter === "verified") {
      matchesStatus = b.isVerified === true;
    } else if (statusFilter === "unverified") {
      matchesStatus = b.isVerified === false;
    } else if (statusFilter === "locked") {
      matchesStatus = b.status === "locked";
    } else if (statusFilter === "active") {
      matchesStatus = b.status === "active";
    }

    return matchesSearch && matchesDistrict && matchesPlan && matchesStatus;
  });

  const toBrokerSlug = (name: string) =>
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  return (
    <div className="space-y-8 pb-12">
      {/* 1. TOP HEADER TITLE & ACTION BUTTON */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <BadgeCheck className="size-6 text-blue-600 fill-blue-100" /> Quản lý Chuyên gia Môi giới & Gói cước
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Thêm mới, quản lý thông tin nhà môi giới, phê duyệt tick xanh chính chủ và cấu hình gói cước hội viên
          </p>
        </div>

        <Button
          onClick={() => {
            setSelectedBrokerForEdit(null);
            setIsEditorOpen(true);
          }}
          className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs h-10 px-5 rounded-xl shadow-md shadow-blue-500/20 flex items-center gap-2 shrink-0 transition-all hover:scale-[1.02]"
        >
          <Plus className="size-4" /> Thêm Môi giới Mới
        </Button>
      </div>

      {/* 2. STAT CARDS SUMMARY */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Tổng Môi giới</span>
            <div className="text-2xl font-extrabold text-slate-900">{allBrokers.length}</div>
            <span className="text-[11px] text-blue-600 font-medium">Chuyên gia đang hoạt động</span>
          </div>
          <div className="size-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Users className="size-5.5" />
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Đã xác minh Tick Xanh</span>
            <div className="text-2xl font-extrabold text-emerald-600">
              {allBrokers.filter((b) => b.isVerified).length}
            </div>
            <span className="text-[11px] text-emerald-600 font-medium">Hồ sơ chính chủ uy tín</span>
          </div>
          <div className="size-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <BadgeCheck className="size-5.5" />
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Chờ duyệt Tick Xanh</span>
            <div className="text-2xl font-extrabold text-amber-600">{pendingVerificationList.length}</div>
            <span className="text-[11px] text-amber-600 font-medium">Cần quản trị viên duyệt</span>
          </div>
          <div className="size-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <ShieldAlert className="size-5.5" />
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">Gói PRO / VIP Broker</span>
            <div className="text-2xl font-extrabold text-purple-600">
              {allBrokers.filter((b) => b.activePlan !== "free").length}
            </div>
            <span className="text-[11px] text-purple-600 font-medium">Hội viên trả phí</span>
          </div>
          <div className="size-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Award className="size-5.5" />
          </div>
        </div>
      </div>

      {/* 3. PENDING BROKER IDENTITY VERIFICATION QUEUE */}
      {pendingVerificationList.length > 0 && (
        <div className="space-y-3 bg-amber-50/40 p-4 rounded-2xl border border-amber-200/70">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-amber-900 text-sm flex items-center gap-2">
              <ShieldAlert className="size-4.5 text-amber-600" />
              Hồ sơ Môi giới chờ Duyệt Tick Xanh ({pendingVerificationList.length})
            </h3>
            <span className="text-xs text-amber-700 font-medium">Cần xem xét danh tính trước khi duyệt</span>
          </div>

          <Card className="bg-white border-amber-200/80 shadow-xs overflow-hidden rounded-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-amber-50/60 border-b border-amber-100 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  <tr>
                    <th className="py-3 px-4">Môi giới</th>
                    <th className="py-3 px-4">Khu vực</th>
                    <th className="py-3 px-4">Gói cước</th>
                    <th className="py-3 px-4">Ngày yêu cầu</th>
                    <th className="py-3 px-4 text-right">Thao tác duyệt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {pendingVerificationList.map((broker) => (
                    <tr key={broker.id} className="hover:bg-amber-50/20 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={broker.avatar}
                            alt={broker.name}
                            className="size-9 rounded-full object-cover border border-slate-200"
                          />
                          <div>
                            <div className="font-bold text-slate-900 text-xs">{broker.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {broker.email} · {broker.phone}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                        {broker.district || "Toàn thành phố"}
                      </td>

                      <td className="py-3 px-4">
                        <Badge className="bg-blue-50 text-blue-700 border-blue-200 uppercase font-bold text-[10px]">
                          {broker.activePlan}
                        </Badge>
                      </td>

                      <td className="py-3 px-4 text-slate-500 text-[11px]">
                        {broker.verificationRequestDate
                          ? new Date(broker.verificationRequestDate).toLocaleDateString("vi-VN")
                          : "Gần đây"}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 ml-auto">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedBrokerForEdit(broker);
                              setIsEditorOpen(true);
                            }}
                            className="h-7.5 text-xs text-slate-600 border-slate-200 hover:bg-slate-100"
                          >
                            <Eye className="size-3.5 mr-1" /> Xem hồ sơ
                          </Button>
                          <Button
                            onClick={() => handleApproveVerification(broker.id, broker.name)}
                            className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs h-7.5 px-3.5 rounded-lg shadow-xs flex items-center gap-1.5"
                          >
                            <BadgeCheck className="size-3.5" /> Duyệt Tick Xanh
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* 4. MAIN BROKER LIST & CRUD MANAGEMENT */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Users className="size-5 text-blue-600" />
              Danh sách Chuyên gia Môi giới BĐS ({filteredBrokers.length})
            </h3>
            <p className="text-xs text-slate-500">
              Quản lý thông tin chi tiết, chỉnh sửa hồ sơ năng lực, cấp quyền và quản lý tài khoản
            </p>
          </div>
        </div>

        {/* SEARCH & FILTER BAR */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
            <Input
              placeholder="Tìm theo Tên môi giới, Số điện thoại, Email, Quận/Huyện..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-slate-50/50 border-slate-200 text-xs h-10"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto shrink-0 flex-wrap sm:flex-nowrap">
            {/* Filter by District */}
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Tất cả Khu vực</option>
              <option value="Hải Châu">Hải Châu</option>
              <option value="Sơn Trà">Sơn Trà</option>
              <option value="Ngũ Hành Sơn">Ngũ Hành Sơn</option>
              <option value="Cẩm Lệ">Cẩm Lệ</option>
              <option value="Thanh Khê">Thanh Khê</option>
              <option value="Liên Chiểu">Liên Chiểu</option>
              <option value="Hòa Vang">Hòa Vang</option>
              <option value="Toàn thành phố">Toàn thành phố</option>
            </select>

            {/* Filter by Plan */}
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Tất cả Gói cước</option>
              <option value="free">Gói Cơ Bản (Free)</option>
              <option value="pro">Gói PRO Broker</option>
              <option value="vip">Gói VIP Broker</option>
            </select>

            {/* Filter by Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Tất cả Trạng thái</option>
              <option value="verified">✅ Đã xác minh Tick Xanh</option>
              <option value="unverified">⚠️ Chưa xác minh</option>
              <option value="active">🟢 Đang hoạt động</option>
              <option value="locked">🔒 Bị khóa</option>
            </select>
          </div>
        </div>

        {/* BROKER TABLE */}
        <Card className="bg-white border-slate-200 shadow-sm overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Chuyên gia Môi giới</th>
                  <th className="py-3.5 px-4">Khu vực & Chuyên môn</th>
                  <th className="py-3.5 px-4">Kinh nghiệm & Đánh giá</th>
                  <th className="py-3.5 px-4">Gói cước / Tin đăng</th>
                  <th className="py-3.5 px-4">Xác thực Tick Xanh</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredBrokers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-400">
                      <div className="space-y-2">
                        <Users className="size-8 mx-auto text-slate-300" />
                        <p>Không tìm thấy môi giới nào phù hợp với điều kiện tìm kiếm.</p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSearchTerm("");
                            setDistrictFilter("all");
                            setPlanFilter("all");
                            setStatusFilter("all");
                          }}
                          className="text-xs"
                        >
                          Xóa bộ lọc
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredBrokers.map((broker) => {
                    const slug = toBrokerSlug(broker.name);
                    const isLocked = broker.status === "locked";
                    return (
                      <tr key={broker.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* Col 1: Broker info */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative shrink-0">
                              <img
                                src={broker.avatar}
                                alt={broker.name}
                                className="size-11 rounded-full object-cover border-2 border-slate-200 shadow-xs"
                              />
                              {isLocked ? (
                                <span className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-0.5 shadow-xs">
                                  <Lock className="size-3" />
                                </span>
                              ) : broker.isVerified ? (
                                <span className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow-xs">
                                  <BadgeCheck className="size-3.5 text-blue-600 fill-blue-100" />
                                </span>
                              ) : null}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                                {broker.name}
                                <Link
                                  to="/moi-gioi/$slug"
                                  params={{ slug }}
                                  target="_blank"
                                  title="Xem trang hồ sơ công khai"
                                  className="text-slate-400 hover:text-blue-600 transition-colors"
                                >
                                  <ArrowUpRight className="size-3.5" />
                                </Link>
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">{broker.email}</div>
                              <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                                <Phone className="size-3 text-slate-400" /> {broker.phone}
                              </div>
                              {(broker.license_number || broker.id_card_number) && (
                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                  {broker.license_number && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/80 font-mono font-semibold flex items-center gap-1">
                                      <Award className="size-2.5 text-blue-600" /> {broker.license_number}
                                    </span>
                                  )}
                                  {broker.id_card_number && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200/80 font-mono font-medium flex items-center gap-1" title={`CCCD: ${broker.id_card_number}`}>
                                      <CreditCard className="size-2.5 text-cyan-600" /> Đã xác thực CCCD
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Col 2: District & Specialties */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1.5 max-w-xs">
                            <div className="flex items-center gap-1 text-xs font-semibold text-slate-800">
                              <MapPin className="size-3 text-teal-600 shrink-0" />
                              {broker.district || "Toàn thành phố"}
                            </div>
                            {broker.specialties && broker.specialties.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {broker.specialties.slice(0, 2).map((s, idx) => (
                                  <span
                                    key={idx}
                                    className="text-[10px] px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200/60 font-medium truncate max-w-[120px]"
                                  >
                                    {s}
                                  </span>
                                ))}
                                {broker.specialties.length > 2 && (
                                  <span className="text-[10px] text-slate-400 self-center">
                                    +{broker.specialties.length - 2}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Col 3: Experience & Rating */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <div className="text-xs font-semibold text-slate-800">
                              {broker.yearsExperience || broker.yearsExp || 3} năm kinh nghiệm
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-amber-600 font-semibold">
                              <Star className="size-3 fill-amber-500 text-amber-500" />
                              {(broker.rating || 5.0).toFixed(1)}
                              <span className="text-slate-400 font-normal">
                                ({broker.reviewsCount || broker.reviews || 0} reviews)
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Col 4: Plan & Posts */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            {broker.activePlan === "vip" && (
                              <Badge className="bg-purple-100 text-purple-800 border-purple-200 font-bold text-[10px] uppercase">
                                👑 VIP Broker
                              </Badge>
                            )}
                            {broker.activePlan === "pro" && (
                              <Badge className="bg-blue-100 text-blue-800 border-blue-200 font-bold text-[10px] uppercase">
                                💎 PRO Broker
                              </Badge>
                            )}
                            {broker.activePlan === "free" && (
                              <Badge className="bg-slate-100 text-slate-700 border-slate-200 text-[10px] uppercase font-medium">
                                Cơ bản (Free)
                              </Badge>
                            )}
                            <div className="text-[11px] text-slate-500">
                              Còn <span className="text-blue-600 font-bold">{broker.remainingPosts}</span> tin
                            </div>
                          </div>
                        </td>

                        {/* Col 5: Verification Toggle */}
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleVerification(broker)}
                            title={broker.isVerified ? "Click để thu hồi Tick Xanh" : "Click để cấp Tick Xanh ngay"}
                            className="cursor-pointer hover:opacity-85 transition-opacity"
                          >
                            {broker.isVerified ? (
                              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 text-[11px] font-semibold flex items-center gap-1">
                                <BadgeCheck className="size-3.5 text-emerald-600 fill-emerald-100" /> Đã xác minh
                              </Badge>
                            ) : (
                              <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 text-[11px] font-semibold flex items-center gap-1">
                                <Clock className="size-3 text-amber-600" /> Chưa xác thực
                              </Badge>
                            )}
                          </button>
                        </td>

                        {/* Col 6: Actions */}
                        <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {/* SỬA / CẬP NHẬT THÔNG TIN */}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedBrokerForEdit(broker);
                              setIsEditorOpen(true);
                            }}
                            className="h-8 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold"
                          >
                            <Edit2 className="size-3.5 mr-1" /> Sửa
                          </Button>

                          {/* KHÓA / MỞ KHÓA */}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleLock(broker)}
                            className={`h-8 text-xs font-semibold ${
                              isLocked
                                ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                : "border-slate-200 text-slate-600 hover:bg-slate-100"
                            }`}
                            title={isLocked ? "Mở khóa tài khoản" : "Tạm khóa tài khoản"}
                          >
                            {isLocked ? (
                              <>
                                <Unlock className="size-3.5 mr-1 text-emerald-600" /> Mở khóa
                              </>
                            ) : (
                              <>
                                <Lock className="size-3.5 mr-1" /> Khóa
                              </>
                            )}
                          </Button>

                          {/* XÓA MÔI GIỚI */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteBroker(broker)}
                            className="h-8 text-xs text-red-500 hover:text-red-700 hover:bg-red-50 px-2.5"
                            title="Xóa môi giới này"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* 5. BROKER MEMBER PLAN TIERS OVERVIEW (PRICING TIERS) */}
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div>
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Award className="size-5 text-blue-600" /> Cấu hình & Bảng quyền lợi Gói cước Hội viên
          </h3>
          <p className="text-xs text-slate-500">
            Hạn mức số lượng tin đăng, vị trí hiển thị ưu tiên và quyền lợi xác thực theo từng gói
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Plan 1 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge className="bg-slate-100 text-slate-700 border-slate-200">Gói Cơ Bản</Badge>
                <span className="text-xs text-slate-400 font-semibold">Miễn phí</span>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900">
                  0 VNĐ <span className="text-xs text-slate-400 font-normal">/tháng</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">Dành cho Khách hàng & Môi giới cá nhân mới bắt đầu</p>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-emerald-600 shrink-0" /> Cho phép đăng tối đa 5 tin/tháng
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-emerald-600 shrink-0" /> Hiển thị cơ bản trên danh sách tìm kiếm
                </li>
              </ul>
            </div>
          </div>

          {/* Plan 2: PRO */}
          <div className="bg-gradient-to-b from-blue-900 to-slate-900 text-white p-6 rounded-2xl border border-blue-800 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="absolute -top-3 -right-3 bg-blue-500 text-white text-[10px] font-extrabold px-6 py-1 rotate-12 uppercase shadow-md">
              Phổ biến nhất
            </div>
            <div className="space-y-4 relative z-10">
              <div className="flex items-center justify-between">
                <Badge className="bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold">
                  Gói PRO Broker
                </Badge>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-white">
                  500.000 VNĐ <span className="text-xs text-slate-300 font-normal">/tháng</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">Dành cho Nhà Môi giới chuyên nghiệp tại Đà Nẵng</p>
              </div>
              <ul className="space-y-2 text-xs text-slate-200 pt-2 border-t border-slate-800">
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-teal-400 shrink-0" /> Đăng 20 tin đăng cao cấp/tháng
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-teal-400 shrink-0" /> Badge Tick Xanh Xác thực chính chủ
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-teal-400 shrink-0" /> Ưu tiên xuất hiện top đầu danh bạ /moi-gioi
                </li>
              </ul>
            </div>
          </div>

          {/* Plan 3: VIP */}
          <div className="bg-white p-6 rounded-2xl border border-purple-200 shadow-sm relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge className="bg-purple-100 text-purple-800 border-purple-200 font-bold">Gói VIP Broker</Badge>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-purple-900">
                  1.200.000 VNĐ <span className="text-xs text-slate-400 font-normal">/tháng</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">Gói cao cấp nhất dành cho Sàn giao dịch & Team BĐS</p>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-purple-600 shrink-0" /> Đăng tin KHÔNG GIỚI HẠN
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-purple-600 shrink-0" /> Tự động đẩy tin HOT mỗi ngày
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-4 text-purple-600 shrink-0" /> Huy hiệu VIP độc quyền trên tất cả bài viết
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 6. MODAL THÊM & CẬP NHẬT MÔI GIỚI */}
      <BrokerEditorModal
        open={isEditorOpen}
        onClose={() => {
          setIsEditorOpen(false);
          setSelectedBrokerForEdit(null);
        }}
        broker={selectedBrokerForEdit}
        onSave={handleSaveBroker}
      />
    </div>
  );
}
