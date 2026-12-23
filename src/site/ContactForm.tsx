import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { submitApplication } from "@/lib/applications.functions";

import { applicationSchema, TOPICS, type Application } from "./application";

const FIELDS = ["name", "email", "topic", "message"] as const;
type Errors = Partial<Record<(typeof FIELDS)[number], string>>;

export function ContactForm({ topic, onTopic }: { topic: string; onTopic: (topic: string) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [trap, setTrap] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const submit = useServerFn(submitApplication);
  const mutation = useMutation({
    mutationFn: (input: Application & { trap: string }) => submit({ data: input }),
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (mutation.isPending) return;
    const parsed = applicationSchema.safeParse({ name, email, topic, message });
    if (!parsed.success) {
      const found = z.flattenError(parsed.error).fieldErrors;
      const next: Errors = {};
      for (const key of FIELDS) {
        const first = found[key]?.[0];
        if (first) next[key] = first;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate({ ...parsed.data, trap });
  };

  if (mutation.data?.ok) {
    return (
      <div className="form-done" role="status">
        <h3 className="display">Received.</h3>
        <p>
          Thanks, {mutation.variables?.name}. Your application for {mutation.variables?.topic} is saved with the{" "}
          founders.
        </p>
        <button
          type="button"
          className="btn btn--signal"
          style={{ marginTop: "1.5rem" }}
          onClick={() => {
            setMessage("");
            mutation.reset();
          }}
        >
          Send another
        </button>
      </div>
    );
  }

  const failed = mutation.isError || mutation.data?.ok === false;

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <label className="field">
        <span className="label">Name</span>
        <input
          name="name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={errors.name ? true : undefined}
        />
        {errors.name ? (
          <span className="label field-error" role="alert">
            {errors.name}
          </span>
        ) : null}
      </label>
      <label className="field">
        <span className="label">Email</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={errors.email ? true : undefined}
        />
        {errors.email ? (
          <span className="label field-error" role="alert">
            {errors.email}
          </span>
        ) : null}
      </label>
      <fieldset className="topics">
        <legend className="label">Applying for</legend>
        {TOPICS.map((t) => (
          <label key={t} className="topic label">
            <input type="radio" name="topic" value={t} checked={topic === t} onChange={() => onTopic(t)} />
            {t}
          </label>
        ))}
      </fieldset>
      <label className="field">
        <span className="label">Message</span>
        <textarea
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={errors.message ? true : undefined}
        />
        {errors.message ? (
          <span className="label field-error" role="alert">
            {errors.message}
          </span>
        ) : null}
      </label>
      <div className="trap" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
        </label>
      </div>
      {failed ? (
        <p className="label field-error" role="alert">
          Your application was not saved. Please try again.
        </p>
      ) : null}
      <button type="submit" className="btn btn--signal" disabled={mutation.isPending}>
        {mutation.isPending ? "Sending…" : "Send application"}
      </button>
    </form>
  );
}
