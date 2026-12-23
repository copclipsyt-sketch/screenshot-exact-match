import { notifyOwner } from "@lovable.dev/email-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { applicationSchema } from "@/site/application";
import { COMPANY } from "@/site/content";

// `trap` is a hidden field a person leaves empty; a bot fills it.
const inputSchema = applicationSchema.extend({ trap: z.string().max(200) });

/** Saves one application from the public form, then tells the project's owner. */
export const submitApplication = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data }) => {
    const { name, email, topic, message, trap } = data;
    const id = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("applications").insert({ id, name, email, topic, message });
    if (error) {
      console.error("Saving an application failed:", error.message);
      return { ok: false };
    }
    if (trap !== "") return { ok: true }; // a bot: stored, not emailed
    const apiKey = process.env["LOVABLE_API_KEY"];
    await notifyOwner(
      {
        subject: `New application on the ${COMPANY} site`,
        text: `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`,
        replyTo: email,
      },
      { ...(apiKey ? { apiKey } : {}), idempotencyKey: `application-${id}` },
    );
    return { ok: true };
  });
