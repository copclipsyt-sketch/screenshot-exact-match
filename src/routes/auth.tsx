import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { COMPANY } from "@/site/content";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/admin" });
  },
  head: () => ({
    meta: [
      { title: `Admin sign in — ${COMPANY}` },
      { name: "description", content: `Sign in to the ${COMPANY} admin portal.` },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: `Admin sign in — ${COMPANY}` },
      { property: "og:description", content: `Sign in to the ${COMPANY} admin portal.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const signIn = async () => {
    setBusy(true);
    setFailed(false);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/auth` });
    if (result.error) {
      setFailed(true);
      setBusy(false);
      return;
    }
    if (result.redirected) return;
    await navigate({ to: "/admin", replace: true });
  };

  return (
    <main className="admin admin--center">
      <div className="admin-card">
        <p className="label">{COMPANY}</p>
        <h1 className="display admin-title">Admin</h1>
        <p className="admin-lede">Sign in with an admin Google account to read applications and visitor stats.</p>
        <button
          type="button"
          className="btn btn--solid admin-wide"
          disabled={busy}
          onClick={() => {
            signIn().catch(() => {
              setFailed(true);
              setBusy(false);
            });
          }}
        >
          {busy ? "Signing in…" : "Sign in with Google"}
        </button>
        {failed ? (
          <p className="label field-error" role="alert">
            Sign-in did not finish. Please try again.
          </p>
        ) : null}
        <Link className="label admin-back" to="/">
          ← Back to the site
        </Link>
      </div>
    </main>
  );
}
