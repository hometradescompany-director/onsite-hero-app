/**
 * The site's public address, written as a fixed value: page addresses given to
 * search engines and share previews must never be built from the request host.
 */
export const SITE_URL = "https://endless-technologies.tech";

/** Full public address of a path on the site. */
export function siteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Head tags for a page that has no listing of its own yet: a page-specific
 * title and summary, mirrored into the share preview, so no page falls back to
 * the home page's wording.
 */
export function pageHead(title: string, description: string) {
  const fullTitle = `${title} — Atlas`;
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
    ],
  };
}
