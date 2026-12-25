import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";
import { clearOldVisits, deleteApplication } from "@/lib/admin.functions";
import { COMPANY } from "@/site/content";
import { VISIT_RETENTION_DAYS } from "@/site/visit";

import { adminQuery, type AdminData } from "./query";

type Granted = Extract<AdminData, { admin: true }>;

const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const shortDay = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
}

function SignOutButton() {
  const signOut = useSignOut();
  return (
    <button
      type="button"
      className="btn btn--line admin-small"
      onClick={() => {
        signOut().catch((error: unknown) => console.error(error));
      }}
    >
      Sign out
    </button>
  );
}

export function AdminPage({ data }: { data: AdminData }) {
  if (!data.admin) {
    return (
      <main className="admin admin--center">
        <div className="admin-card">
          <p className="label">{COMPANY}</p>
          <h1 className="display admin-title">No access</h1>
          <p className="admin-lede">
            {data.email === "" ? "This account" : data.email} is not an admin of this site. Sign out and use an admin
            account.
          </p>
          <SignOutButton />
        </div>
      </main>
    );
  }
  return <Dashboard data={data} />;
}

function Dashboard({ data }: { data: Granted }) {
  const { summary } = data;
  const stats = [
    { label: "Visits today", value: summary.today },
    { label: "Last 7 days", value: summary.last7 },
    { label: "All visits", value: summary.total },
    { label: "Different IPs", value: summary.unique_ips },
    { label: "Applications", value: data.applications.length },
  ];
  return (
    <main className="admin">
      <header className="admin-head">
        <div>
          <p className="label">{COMPANY}</p>
          <h1 className="display admin-title">Admin</h1>
        </div>
        <div className="admin-user">
          <span className="label admin-email">{data.email}</span>
          <Link className="btn btn--line admin-small" to="/">
            View site
          </Link>
          <SignOutButton />
        </div>
      </header>

      <ul className="admin-stats">
        {stats.map((s) => (
          <li key={s.label}>
            <span className="display admin-stat">{s.value}</span>
            <span className="label">{s.label}</span>
          </li>
        ))}
      </ul>

      <section className="admin-section" aria-labelledby="visits-title">
        <div className="admin-section-head">
          <h2 id="visits-title" className="display admin-h2">
            Visitors
          </h2>
          <ClearVisits />
        </div>
        <div className="admin-split">
          <DailyChart daily={summary.daily} />
          <div>
            <p className="label admin-sub">Top countries</p>
            {summary.countries.length === 0 ? (
              <p className="admin-empty">No visits yet.</p>
            ) : (
              <ul className="admin-countries">
                {summary.countries.map((c) => (
                  <li key={c.name}>
                    <span>{c.name}</span>
                    <span className="label">{c.visits}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <VisitsTable data={data} />
      </section>

      <section className="admin-section" aria-labelledby="apps-title">
        <div className="admin-section-head">
          <h2 id="apps-title" className="display admin-h2">
            Applications
          </h2>
        </div>
        {data.applications.length === 0 ? (
          <p className="admin-empty">No applications yet.</p>
        ) : (
          <ul className="admin-apps">
            {data.applications.map((a) => (
              <ApplicationCard key={a.id} application={a} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function DailyChart({ daily }: { daily: Granted["summary"]["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.visits));
  return (
    <div>
      <p className="label admin-sub">Visits per day, last 14 days</p>
      <ol className="admin-chart">
        {daily.map((d) => (
          <li key={d.day} title={`${shortDay.format(new Date(`${d.day}T00:00:00Z`))}: ${d.visits}`}>
            <span className="label admin-bar-value">{d.visits}</span>
            <span className="admin-bar" style={{ height: `${(d.visits / max) * 100}%` }} />
            <span className="label admin-bar-day">{d.day.slice(8)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function VisitsTable({ data }: { data: Granted }) {
  if (data.visits.length === 0) return <p className="admin-empty">No visits recorded yet.</p>;
  return (
    <>
      <p className="label admin-sub">
        {data.summary.total > data.visits.length
          ? `Latest ${data.visits.length} of ${data.summary.total} visits`
          : "All visits, newest first"}
      </p>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th className="label">Time</th>
              <th className="label">IP address</th>
              <th className="label">Country</th>
              <th className="label">Device</th>
              <th className="label">Came from</th>
            </tr>
          </thead>
          <tbody>
            {data.visits.map((v) => (
              <tr key={v.id}>
                <td>{when.format(new Date(v.created_at))}</td>
                <td className="admin-ip">{v.ip ?? "Unknown"}</td>
                <td>{v.country ?? "Unknown"}</td>
                <td title={v.user_agent ?? ""}>{v.device ?? "Unknown"}</td>
                <td>{v.referrer ?? "Direct"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ClearVisits() {
  const queryClient = useQueryClient();
  const clear = useServerFn(clearOldVisits);
  const mutation = useMutation({
    mutationFn: () => clear(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminQuery.queryKey }),
  });
  return (
    <button
      type="button"
      className="btn btn--line admin-small"
      disabled={mutation.isPending}
      onClick={() => {
        if (window.confirm(`Delete visits older than ${VISIT_RETENTION_DAYS} days?`)) mutation.mutate();
      }}
    >
      {mutation.isPending ? "Clearing…" : `Clear visits older than ${VISIT_RETENTION_DAYS} days`}
    </button>
  );
}

function ApplicationCard({ application }: { application: Granted["applications"][number] }) {
  const queryClient = useQueryClient();
  const remove = useServerFn(deleteApplication);
  const mutation = useMutation({
    mutationFn: () => remove({ data: { id: application.id } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminQuery.queryKey }),
  });
  return (
    <li className="admin-app">
      <div className="admin-app-head">
        <div className="admin-app-who">
          <h3>{application.name}</h3>
          <a className="admin-link" href={`mailto:${application.email}`}>
            {application.email}
          </a>
        </div>
        <span className="label admin-topic">{application.topic}</span>
      </div>
      <p className="admin-message">{application.message}</p>
      <div className="admin-app-foot">
        <span className="label">{when.format(new Date(application.created_at))}</span>
        <button
          type="button"
          className="label admin-delete"
          disabled={mutation.isPending}
          onClick={() => {
            if (window.confirm(`Delete the application from ${application.name}?`)) mutation.mutate();
          }}
        >
          {mutation.isPending ? "Deleting…" : "Delete"}
        </button>
      </div>
      {mutation.isError ? (
        <p className="label field-error" role="alert">
          Not deleted. Please try again.
        </p>
      ) : null}
    </li>
  );
}
