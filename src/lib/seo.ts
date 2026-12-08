import { COMPANY_INFO } from "@/lib/companyInfo";

export const SITE_URL = (
  import.meta.env.VITE_SITE_URL || "https://bds-horizon.vercel.app"
).replace(/\/+$/, "");

export const SITE_NAME = "BDS Horizon";

export function toAbsoluteUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl) return SITE_URL;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_URL}${cleanPath}`;
}

export function buildCanonicalLink(path: string) {
  return {
    rel: "canonical",
    href: toAbsoluteUrl(path),
  };
}

export function buildOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    name: COMPANY_INFO.brandName,
    url: SITE_URL,
    telephone: COMPANY_INFO.phone,
    email: COMPANY_INFO.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: COMPANY_INFO.address,
      addressLocality: "Đà Nẵng",
      addressRegion: "Đà Nẵng",
      addressCountry: "VN",
    },
    areaServed: {
      "@type": "City",
      name: "Đà Nẵng",
    },
  };
}

export function buildWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "vi-VN",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/nha-dat-ban?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildBreadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path),
    })),
  };
}

export function buildRealEstateListingSchema(params: {
  title: string;
  description: string;
  path: string;
  images?: string[];
  price?: number | null;
  priceLabel?: string;
  area?: number | null;
  address?: string;
  district?: string;
  listingType: "sale" | "rent";
  datePosted?: string;
}) {
  const numericPrice =
    typeof params.price === "number" && params.price > 0
      ? params.price < 1000
        ? Math.round(params.price * (params.listingType === "rent" ? 1_000_000 : 1_000_000_000))
        : params.price
      : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: params.title,
    description: params.description,
    url: toAbsoluteUrl(params.path),
    datePosted: params.datePosted || undefined,
    image: (params.images || []).filter(Boolean).map((img) => toAbsoluteUrl(img)),
    offers: {
      "@type": "Offer",
      priceCurrency: "VND",
      ...(numericPrice ? { price: numericPrice } : {}),
      availability: "https://schema.org/InStock",
      url: toAbsoluteUrl(params.path),
    },
    ...(params.area
      ? {
          floorSize: {
            "@type": "QuantitativeValue",
            value: params.area,
            unitCode: "MTK",
          },
        }
      : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: params.address || params.district || "Đà Nẵng",
      addressLocality: params.district || "Đà Nẵng",
      addressRegion: "Đà Nẵng",
      addressCountry: "VN",
    },
  };
}

export function buildProjectSchema(params: {
  name: string;
  description: string;
  path: string;
  image?: string | null;
  location?: string | null;
  developer?: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Residence",
    name: params.name,
    description: params.description,
    url: toAbsoluteUrl(params.path),
    ...(params.image ? { image: toAbsoluteUrl(params.image) } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: params.location || "Đà Nẵng",
      addressLocality: "Đà Nẵng",
      addressCountry: "VN",
    },
    ...(params.developer
      ? {
          brand: {
            "@type": "Organization",
            name: params.developer,
          },
        }
      : {}),
  };
}

export function buildArticleSchema(params: {
  headline: string;
  description: string;
  path: string;
  image?: string | null;
  datePublished?: string | null;
  dateModified?: string | null;
  authorName?: string | null;
  articleType?: "NewsArticle" | "Article";
}) {
  return {
    "@context": "https://schema.org",
    "@type": params.articleType || "NewsArticle",
    headline: params.headline,
    description: params.description,
    mainEntityOfPage: toAbsoluteUrl(params.path),
    ...(params.image ? { image: [toAbsoluteUrl(params.image)] } : {}),
    ...(params.datePublished ? { datePublished: params.datePublished } : {}),
    ...(params.dateModified ? { dateModified: params.dateModified } : {}),
    author: {
      "@type": "Organization",
      name: params.authorName || SITE_NAME,
    },
    publisher: {
      "@type": "Organization",
      name: COMPANY_INFO.brandName,
      url: SITE_URL,
    },
    inLanguage: "vi-VN",
  };
}

