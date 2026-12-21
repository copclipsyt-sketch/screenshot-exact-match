import { COMPANY, FAQS, FOUNDERS, LAUNCH_YEAR, PRODUCTS, SEO, SITE_URL } from "./content";

/**
 * Schema.org @graph for search and AI answer engines. Built from the same
 * content the page shows, so names, roles and FAQ answers never drift.
 */
export function buildJsonLd() {
  const orgId = `${SITE_URL}/#organization`;
  const siteId = `${SITE_URL}/#website`;
  const people = FOUNDERS.map((f) => ({
    "@type": "Person",
    "@id": `${SITE_URL}/#${f.id}`,
    name: f.name,
    alternateName: f.alias,
    jobTitle: f.role,
    knowsAbout: f.focus,
    worksFor: { "@id": orgId },
    ...(f.link ? { sameAs: [f.link.href] } : {}),
  }));
  const apps = PRODUCTS.map((p) => ({
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#${p.id}`,
    name: p.name,
    description: p.body,
    applicationCategory: p.schemaCategory,
    releaseNotes: `Launching ${LAUNCH_YEAR}`,
    creator: { "@id": orgId },
  }));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": orgId,
        name: COMPANY,
        url: `${SITE_URL}/`,
        description: SEO.description,
        founders: people.map((p) => ({ "@id": p["@id"] })),
      },
      ...people,
      ...apps,
      { "@type": "WebSite", "@id": siteId, url: `${SITE_URL}/`, name: COMPANY, publisher: { "@id": orgId } },
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        url: `${SITE_URL}/`,
        name: SEO.title,
        description: SEO.description,
        isPartOf: { "@id": siteId },
        about: { "@id": orgId },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        mainEntity: FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}
