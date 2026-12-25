import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { VISIT_RETENTION_DAYS } from "@/site/visit";

const summarySchema = z.object({
  total: z.number(),
  today: z.number(),
  last7: z.number(),
  unique_ips: z.number(),
  daily: z.array(z.object({ day: z.string(), visits: z.number() })),
  countries: z.array(z.object({ name: z.string(), visits: z.number() })),
});

const VISIT_LIST_SIZE = 200;

/** Everything the admin portal shows. Every read runs as the signed-in person, so only admins get rows. */
export const getAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId, claims } = context;
    const email = typeof claims["email"] === "string" ? claims["email"] : "";
    const role = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (role.error) throw new Error("Checking admin access failed");
    if (role.data !== true) return { admin: false as const, email };

    const [applications, visits, summary] = await Promise.all([
      supabase
        .from("applications")
        .select("id, name, email, topic, message, created_at")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(500),
      supabase
        .from("site_visits")
        .select("id, created_at, ip, country, path, referrer, device, user_agent")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(VISIT_LIST_SIZE),
      supabase.rpc("visit_summary"),
    ]);
    if (applications.error || visits.error || summary.error) throw new Error("Loading the admin data failed");

    return {
      admin: true as const,
      email,
      applications: applications.data,
      visits: visits.data,
      visitListSize: VISIT_LIST_SIZE,
      summary: summarySchema.parse(summary.data),
    };
  });

export const deleteApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const role = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (role.data !== true) throw new Error("Forbidden");
    const { error } = await supabase.from("applications").delete().eq("id", data.id);
    if (error) throw new Error("Deleting the application failed");
    return { ok: true };
  });

export const clearOldVisits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const role = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (role.data !== true) throw new Error("Forbidden");
    const before = new Date(Date.now() - VISIT_RETENTION_DAYS * 86_400_000).toISOString();
    const { error } = await supabase.from("site_visits").delete().lt("created_at", before);
    if (error) throw new Error("Clearing old visits failed");
    return { ok: true };
  });
