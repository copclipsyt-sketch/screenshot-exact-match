import { z } from "zod";

/** What the page sends when it is opened. The server adds IP, country and browser. */
export const visitSchema = z.object({
  path: z.string().max(200),
  referrer: z.string().max(2000),
});

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|scrapy/i;

/** Automated visitors are not counted. */
export function isBot(userAgent: string): boolean {
  return userAgent === "" || BOT.test(userAgent);
}

export function deviceFromUserAgent(userAgent: string): "Tablet" | "Phone" | "Desktop" {
  if (/ipad|tablet/i.test(userAgent)) return "Tablet";
  if (/mobi|iphone|android/i.test(userAgent)) return "Phone";
  return "Desktop";
}

/** The site a visitor came from, or null when they came directly or from this site. */
export function referrerHost(referrer: string, ownHost: string): string | null {
  if (referrer === "") return null;
  try {
    const host = new URL(referrer).hostname;
    return host === "" || host === ownHost ? null : host;
  } catch {
    return null;
  }
}

/** One visitor is counted once per this many minutes. */
export const VISIT_WINDOW_MINUTES = 30;
/** "Clear old visits" removes visits older than this many days. */
export const VISIT_RETENTION_DAYS = 90;
