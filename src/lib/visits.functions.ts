import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestHost, getRequestIP } from "@tanstack/react-start/server";

import { deviceFromUserAgent, isBot, referrerHost, visitSchema, VISIT_WINDOW_MINUTES } from "@/site/visit";

/** Records one visit to the public page for the admin portal's stats. */
export const recordVisit = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => visitSchema.parse(d))
  .handler(async ({ data }) => {
    const userAgent = (getRequestHeader("user-agent") ?? "").slice(0, 400);
    if (isBot(userAgent)) return { ok: true };
    const ip = getRequestHeader("cf-connecting-ip") ?? getRequestIP({ xForwardedFor: true }) ?? null;
    const country = getRequestHeader("cf-ipcountry") ?? null;
    const ownHost = getRequestHost().split(":")[0] ?? "";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (ip) {
      const since = new Date(Date.now() - VISIT_WINDOW_MINUTES * 60_000).toISOString();
      const recent = await supabaseAdmin
        .from("site_visits")
        .select("id", { count: "exact", head: true })
        .eq("ip", ip)
        .gte("created_at", since);
      if ((recent.count ?? 0) > 0) return { ok: true };
    }
    const { error } = await supabaseAdmin.from("site_visits").insert({
      ip,
      country,
      path: data.path,
      referrer: referrerHost(data.referrer, ownHost),
      user_agent: userAgent,
      device: deviceFromUserAgent(userAgent),
    });
    if (error) console.error("Saving a visit failed:", error.message);
    return { ok: !error };
  });
