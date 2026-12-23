import { z } from "zod";

import { GENERAL_TOPIC, ROLES } from "./content";

/** What a visitor can apply for: one of the open roles, or a general note. */
export const TOPICS = [...ROLES, GENERAL_TOPIC];

/** One rule set for the form and the server, so both accept exactly the same thing. */
export const applicationSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name.").max(100, "Keep your name under 100 characters."),
  email: z.string().trim().max(255, "That email is too long.").pipe(z.email("Enter a valid email address.")),
  topic: z.string().refine((t) => TOPICS.includes(t), "Pick a topic."),
  message: z
    .string()
    .trim()
    .min(10, "Write at least a few words.")
    .max(2000, "Keep your message under 2000 characters."),
});

export type Application = z.infer<typeof applicationSchema>;
