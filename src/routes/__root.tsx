import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import defaultOgImage from "@/assets/hero-danang.jpg?url";
import { VisitorTracker } from "@/components/site/VisitorTracker";
import { CookieConsentBanner } from "@/components/site/CookieConsentBanner";
import { AuthProvider } from "@/hooks/use-auth";
import { UserProfileModal } from "@/components/profile/UserProfileModal";
import {
  SITE_NAME,
  SITE_URL,
  toAbsoluteUrl,
  buildOrganizationSchema,
  buildWebSiteSchema,
} from "@/lib/seo";
import { DEFAULT_SEO_MAP, fetchSeoForPage } from "@/lib/seoSettings";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async () => {
    const homeSeo = await fetchSeoForPage("/");
    return { homeSeo };
  },
  head: ({ loaderData }) => {
    const homeSeo = loaderData?.homeSeo ?? DEFAULT_SEO_MAP["/"];
    const title = homeSeo.meta_title || DEFAULT_SEO_MAP["/"].meta_title;
    const description = homeSeo.meta_description || DEFAULT_SEO_MAP["/"].meta_description;
    const ogImg = toAbsoluteUrl(homeSeo.og_image || defaultOgImage);
    const faviconHref = homeSeo.favicon_url?.trim() || "/favicon.svg";
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title },
        { name: "description", content: description },
        { name: "author", content: SITE_NAME },
        { property: "og:site_name", content: SITE_NAME },
        { property: "og:locale", content: "vi_VN" },
        { property: "og:url", content: SITE_URL },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:image", content: ogImg },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:site", content: "@BDSHorizon" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: ogImg },
      ],
      links: [
        {
          rel: "icon",
          href: faviconHref,
          ...(faviconHref.endsWith(".svg") ? { type: "image/svg+xml" } : {}),
        },
        {
          rel: "apple-touch-icon",
          href: faviconHref,
        },
        {
          rel: "stylesheet",
          href: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
        },
        {
          rel: "stylesheet",
          href: appCss,
        },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify([buildOrganizationSchema(), buildWebSiteSchema()]),
        },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <VisitorTracker />
        <Outlet />
        <UserProfileModal />
        <CookieConsentBanner />
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </QueryClientProvider>
  );
}
