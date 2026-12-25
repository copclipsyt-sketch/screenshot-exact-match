import { describe, expect, it } from "vitest";

import { deviceFromUserAgent, isBot, referrerHost } from "@/site/visit";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36";

describe("visit recording rules", () => {
  it("does not count automated visitors", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isBot("")).toBe(true);
    expect(isBot(CHROME)).toBe(false);
  });

  it("names the device type", () => {
    expect(deviceFromUserAgent(IPHONE)).toBe("Phone");
    expect(deviceFromUserAgent(CHROME)).toBe("Desktop");
  });

  it("keeps only referrers from other sites", () => {
    expect(referrerHost("https://www.linkedin.com/feed/", "example.com")).toBe("www.linkedin.com");
    expect(referrerHost("https://example.com/", "example.com")).toBeNull();
    expect(referrerHost("", "example.com")).toBeNull();
  });
});
