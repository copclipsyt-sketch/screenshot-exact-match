import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { getRequestOrigin } from "@/lib/origin.functions";
import { recordVisit } from "@/lib/visits.functions";
import { SEO } from "@/site/content";
import { SitePage } from "@/site/Page";
import { buildJsonLd } from "@/site/seo";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: () => getRequestOrigin(),
  head: ({ loaderData }) => ({
    meta: [
      { title: SEO.title },
      { name: "description", content: SEO.description },
      { name: "keywords", content: SEO.keywords },
      { property: "og:title", content: SEO.title },
      { property: "og:description", content: SEO.description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: loaderData ? [{ rel: "canonical", href: `${loaderData.origin}/` }] : [],
    scripts: loaderData
      ? [{ type: "application/ld+json", children: JSON.stringify(buildJsonLd(loaderData.origin)) }]
      : [],
  }),
  component: Index,
  errorComponent: IndexError,
  notFoundComponent: IndexNotFound,
});

// Counted once per page load, not once per render.
let visitSent = false;

function Index() {
  const sendVisit = useServerFn(recordVisit);
  useEffect(() => {
    if (visitSent) return;
    visitSent = true;
    sendVisit({ data: { path: window.location.pathname, referrer: document.referrer } }).catch(() => {
      // Stats are best effort; the page works without them.
    });
  }, [sendVisit]);

  // Scroll motion and 3D load after the page is readable.
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    import("@/site/motion")
      .then((m) => {
        if (!cancelled) dispose = m.initMotion();
      })
      .catch((error: unknown) => console.error("Motion failed to load", error));
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return <SitePage />;
}

function IndexError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="section">
      <h1 className="display section-title">This page didn't load</h1>
      <a className="btn btn--solid" href="/">
        Try again
      </a>
    </div>
  );
}

function IndexNotFound() {
  return (
    <div className="section">
      <h1 className="display section-title">Page not found</h1>
      <a className="btn btn--solid" href="/">
        Go home
      </a>
    </div>
  );
}
