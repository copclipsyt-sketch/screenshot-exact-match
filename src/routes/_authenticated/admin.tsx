import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { AdminPage } from "@/site/admin/AdminPage";
import { adminQuery } from "@/site/admin/query";
import { COMPANY } from "@/site/content";

export const Route = createFileRoute("/_authenticated/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminQuery),
  head: () => ({
    meta: [
      { title: `Admin — ${COMPANY}` },
      { name: "description", content: `Applications and visitor stats for ${COMPANY}.` },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: `Admin — ${COMPANY}` },
      { property: "og:description", content: `Applications and visitor stats for ${COMPANY}.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
  errorComponent: AdminError,
  notFoundComponent: AdminNotFound,
});

function Admin() {
  const { data } = useSuspenseQuery(adminQuery);
  return <AdminPage data={data} />;
}

function AdminError({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <main className="admin admin--center">
      <div className="admin-card">
        <h1 className="display admin-title">Didn't load</h1>
        <p className="admin-lede">The admin data could not be loaded.</p>
        <button
          type="button"
          className="btn btn--solid admin-wide"
          onClick={() => {
            router
              .invalidate()
              .then(() => reset())
              .catch((e: unknown) => console.error(e));
          }}
        >
          Try again
        </button>
      </div>
    </main>
  );
}

function AdminNotFound() {
  return (
    <main className="admin admin--center">
      <div className="admin-card">
        <h1 className="display admin-title">Not found</h1>
        <a className="btn btn--solid admin-wide" href="/">
          Go home
        </a>
      </div>
    </main>
  );
}
