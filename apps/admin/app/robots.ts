import type { MetadataRoute } from 'next';

/**
 * Crawling stays allowed on purpose: link-preview bots (LINE, Facebook, Instagram) need to read the page,
 * and search engines must be able to fetch it to see `noindex` (layout metadata + X-Robots-Tag).
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' } };
}
