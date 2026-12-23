import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/** The address this page was requested at, for canonical and structured-data URLs. */
export const getRequestOrigin = createServerFn({ method: "GET" }).handler(() => {
  const req = getRequest();
  const url = new URL(req.url);
  // x-forwarded-host is only trustworthy behind the sandbox's localhost rewrite.
  const sandboxHost = url.hostname === "localhost" ? req.headers.get("x-forwarded-host") : null;
  return { origin: sandboxHost ? `https://${sandboxHost}` : url.origin };
});
