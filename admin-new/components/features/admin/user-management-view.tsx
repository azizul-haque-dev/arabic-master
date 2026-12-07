import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CircleCheck, CircleX, Shield, UserRound, UsersRound } from "lucide-react";
import {
  revokeAdminUserSessionAction,
  updateAdminUserRoleAction,
  updateAdminUserStatusAction,
} from "@/actions/admin/user-actions";
import { adminRoutes } from "@/lib/admin-routes";
import type {
  ManagedUser,
  ManagedUserRole,
  ManagedUserSession,
  ManagedUserStatus,
  PaginatedManagedUsers,
} from "@/lib/admin/types";

const dateFormatter = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const dateTimeFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});
const numberFormatter = new Intl.NumberFormat("en");

const roleLabels: Record<ManagedUserRole, string> = {
  USER: "Learner",
  CONTENT_MANAGER: "Content manager",
  ADMIN: "Admin",
};

const detailMessages: Record<string, { tone: "success" | "error"; text: string }> = {
  "saved=status": { tone: "success", text: "Account status updated." },
  "saved=role": { tone: "success", text: "Account role updated." },
  "saved=session": { tone: "success", text: "Session revoked." },
  "error=conflict": { tone: "error", text: "This action would leave the service without an active administrator." },
  "error=not-found": { tone: "error", text: "The user or session could not be found." },
  "error=forbidden": { tone: "error", text: "You do not have permission to make this change." },
  "error=unauthorized": { tone: "error", text: "Your session has expired. Sign in again." },
  "error=validation": { tone: "error", text: "The submitted value is invalid. Review the form and try again." },
  "error=request": { tone: "error", text: "The request could not be completed. Please try again." },
};

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : dateFormatter.format(date);
}

function dateTimeLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : dateTimeFormatter.format(date);
}

function RoleBadge({ role }: { role: ManagedUserRole }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-info-bg px-2.5 py-1 text-xs font-semibold text-info-text">
      {role === "ADMIN" ? <Shield className="h-3 w-3" aria-hidden="true" /> : null}
      {roleLabels[role]}
    </span>
  );
}

function StatusBadge({ status }: { status: ManagedUserStatus }) {
  return status === "ACTIVE" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success-text">
      <CircleCheck className="h-3 w-3" aria-hidden="true" /> Active
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-error-bg px-2.5 py-1 text-xs font-semibold text-error-text">
      <CircleX className="h-3 w-3" aria-hidden="true" /> Suspended
    </span>
  );
}

function usersQueryHref(
  page: number,
  filters: { search: string; role: string; status: string },
) {
  const query = new URLSearchParams({ page: String(page) });
  if (filters.search) query.set("search", filters.search);
  if (filters.role) query.set("role", filters.role);
  if (filters.status) query.set("status", filters.status);
  return `${adminRoutes.users()}?${query.toString()}`;
}

export function UserManagementView({
  result,
  filters,
  error,
}: {
  result: PaginatedManagedUsers;
  filters: { search: string; role: string; status: string };
  error?: string;
}) {
  const totalPages = Math.max(1, result.meta.totalPages);
  const start = result.meta.total === 0 ? 0 : (result.meta.page - 1) * result.meta.limit + 1;
  const end = Math.min(result.meta.page * result.meta.limit, result.meta.total);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary hover:text-primary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Dashboard
          </Link>
          <p className="mt-4 text-xs font-bold tracking-[0.14em] text-primary uppercase">Administration</p>
          <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight text-text">User management</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-text-secondary">
            Search accounts, review access, and manage active sessions.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
          <UsersRound className="h-5 w-5 text-primary" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-text">{numberFormatter.format(result.meta.total)}</p>
            <p className="text-xs text-text-muted">matching accounts</p>
          </div>
        </div>
      </header>

      {error ? (
        <div role="alert" className="rounded-xl border border-error/30 bg-error-bg px-4 py-3 text-sm text-error-text">
          {error}
        </div>
      ) : null}

      <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
        <form method="get" className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_180px_auto]">
          <label className="min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-text-secondary">Search accounts</span>
            <input
              type="search"
              name="search"
              defaultValue={filters.search}
              placeholder="Name or email"
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-text-secondary">Role</span>
            <select
              name="role"
              defaultValue={filters.role}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">All roles</option>
              <option value="USER">Learner</option>
              <option value="CONTENT_MANAGER">Content manager</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-text-secondary">Status</span>
            <select
              name="status"
              defaultValue={filters.status}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" className="h-11 flex-1 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:flex-none">
              Apply
            </button>
            <Link href={adminRoutes.users()} className="inline-flex h-11 items-center rounded-lg border border-border px-3 text-sm font-medium text-text-secondary hover:bg-neutral-bg">
              Clear
            </Link>
          </div>
        </form>
      </section>

      {result.items.length ? (
        <>
          <div className="space-y-3 md:hidden">
            {result.items.map((user) => (
              <Link
                key={user.id}
                href={adminRoutes.user(user.id)}
                className="block rounded-2xl border border-border bg-surface p-4 shadow-sm transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary">
                      <UserRound className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-text">{user.fullName}</span>
                      <span className="mt-0.5 block truncate text-sm text-text-secondary">{user.email}</span>
                    </span>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <RoleBadge role={user.role} />
                  <StatusBadge status={user.status} />
                </div>
                <p className="mt-3 text-xs text-text-muted">Joined {dateLabel(user.createdAt)}</p>
              </Link>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-border bg-surface shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-neutral-bg text-xs font-semibold text-text-secondary">
                  <tr>
                    <th scope="col" className="px-5 py-3">Account</th>
                    <th scope="col" className="px-5 py-3">Role</th>
                    <th scope="col" className="px-5 py-3">Status</th>
                    <th scope="col" className="px-5 py-3">Joined</th>
                    <th scope="col" className="px-5 py-3"><span className="sr-only">Open account</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {result.items.map((user) => (
                    <tr key={user.id} className="hover:bg-background/70">
                      <td className="px-5 py-4">
                        <Link href={adminRoutes.user(user.id)} className="block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                          <span className="block font-semibold text-text">{user.fullName}</span>
                          <span className="mt-1 block text-sm text-text-secondary">{user.email}</span>
                        </Link>
                      </td>
                      <td className="px-5 py-4"><RoleBadge role={user.role} /></td>
                      <td className="px-5 py-4"><StatusBadge status={user.status} /></td>
                      <td className="px-5 py-4 text-sm text-text-secondary">{dateLabel(user.createdAt)}</td>
                      <td className="px-5 py-4 text-right">
                        <Link href={adminRoutes.user(user.id)} aria-label={`Manage ${user.fullName}`} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:bg-neutral-bg hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-surface px-5 py-12 text-center">
          <UsersRound className="mx-auto h-8 w-8 text-text-muted" aria-hidden="true" />
          <h2 className="mt-3 font-semibold text-text">No accounts match those filters</h2>
          <p className="mt-1 text-sm text-text-secondary">Try another name, email, role, or status.</p>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-secondary">
          Showing {numberFormatter.format(start)}–{numberFormatter.format(end)} of {numberFormatter.format(result.meta.total)}
        </p>
        <div className="flex items-center gap-2">
          <Link
            aria-disabled={result.meta.page <= 1}
            tabIndex={result.meta.page <= 1 ? -1 : undefined}
            href={usersQueryHref(Math.max(1, result.meta.page - 1), filters)}
            className={`inline-flex h-10 items-center rounded-lg border border-border px-3 text-sm font-medium ${result.meta.page <= 1 ? "pointer-events-none text-text-muted opacity-50" : "text-text-secondary hover:bg-neutral-bg"}`}
          >
            Previous
          </Link>
          <span className="px-2 text-sm text-text-secondary">
            Page {result.meta.page} of {totalPages}
          </span>
          <Link
            aria-disabled={result.meta.page >= totalPages}
            tabIndex={result.meta.page >= totalPages ? -1 : undefined}
            href={usersQueryHref(Math.min(totalPages, result.meta.page + 1), filters)}
            className={`inline-flex h-10 items-center rounded-lg border border-border px-3 text-sm font-medium ${result.meta.page >= totalPages ? "pointer-events-none text-text-muted opacity-50" : "text-text-secondary hover:bg-neutral-bg"}`}
          >
            Next
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ManagedUserDetailView({
  user,
  sessions,
  currentUserId,
  currentTime,
  saved,
  error,
}: {
  user: ManagedUser;
  sessions: ManagedUserSession[];
  currentUserId: string;
  currentTime: number;
  saved?: string;
  error?: string;
}) {
  const isSelf = user.id === currentUserId;
  const message = saved ? detailMessages[`saved=${saved}`] : error ? detailMessages[`error=${error}`] : undefined;
  return (
    <div className="space-y-6">
      <header>
        <Link href={adminRoutes.users()} className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary hover:text-primary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to users
        </Link>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-light text-primary">
              <UserRound className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-[0.14em] text-primary uppercase">User account</p>
              <h1 className="mt-1 truncate font-heading text-2xl font-bold text-text">{user.fullName}</h1>
              <p className="mt-1 truncate text-sm text-text-secondary">{user.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <RoleBadge role={user.role} />
            <StatusBadge status={user.status} />
          </div>
        </div>
      </header>

      {message ? (
        <div role={message.tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${message.tone === "error" ? "border-error/30 bg-error-bg text-error-text" : "border-success-text/20 bg-success-bg text-success-text"}`}>
          {message.text}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="space-y-5">
          <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="font-heading text-lg font-bold text-text">Account details</h2>
            </div>
            <dl className="mt-4 divide-y divide-border">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-sm text-text-secondary">Email verified</dt>
                <dd className="text-sm font-semibold text-text">{user.emailVerified ? "Yes" : "No"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-sm text-text-secondary">Joined</dt>
                <dd className="text-sm font-semibold text-text">{dateTimeLabel(user.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-sm text-text-secondary">Last account update</dt>
                <dd className="text-right text-sm font-semibold text-text">{dateTimeLabel(user.updatedAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-sm text-text-secondary">User ID</dt>
                <dd className="max-w-[60%] truncate font-mono text-xs text-text-muted">{user.id}</dd>
              </div>
            </dl>
          </article>

          <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="font-heading text-lg font-bold text-text">Access controls</h2>
            </div>
            {isSelf ? (
              <p className="mt-3 rounded-xl bg-neutral-bg px-3 py-3 text-sm leading-5 text-text-secondary">
                You are viewing your own account. To prevent accidental lockout, you cannot change your own role or status here.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <form action={updateAdminUserStatusAction} className="space-y-2">
                  <input type="hidden" name="userId" value={user.id} />
                  <label className="block text-xs font-semibold text-text-secondary" htmlFor="account-status">Account status</label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select id="account-status" name="status" defaultValue={user.status} className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-text">
                      <option value="ACTIVE">Active</option>
                      <option value="SUSPENDED">Suspended</option>
                    </select>
                    <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                      Update status
                    </button>
                  </div>
                </form>
                <form action={updateAdminUserRoleAction} className="space-y-2">
                  <input type="hidden" name="userId" value={user.id} />
                  <label className="block text-xs font-semibold text-text-secondary" htmlFor="account-role">Account role</label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select id="account-role" name="role" defaultValue={user.role} className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-text">
                      <option value="USER">Learner</option>
                      <option value="CONTENT_MANAGER">Content manager</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                    <button type="submit" className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold text-text hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      Update role
                    </button>
                  </div>
                </form>
              </div>
            )}
          </article>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <UsersRound className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-heading text-lg font-bold text-text">Sessions & devices</h2>
              </div>
              <p className="mt-1 text-sm text-text-secondary">Revoke a session to sign the device out.</p>
            </div>
            <span className="rounded-full bg-neutral-bg px-2.5 py-1 text-xs font-semibold text-text-secondary">{sessions.length}</span>
          </div>
          {sessions.length ? (
            <ul className="mt-4 space-y-3">
              {sessions.map((session) => {
                const active = session.isActive && !session.revokedAt && new Date(session.expiresAt).getTime() > currentTime;
                return (
                  <li key={session.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${active ? "bg-success-text" : "bg-text-muted"}`} aria-hidden="true" />
                          <p className="text-sm font-semibold text-text">{active ? "Active session" : "Ended session"}</p>
                        </div>
                        <p className="mt-2 break-all text-xs leading-5 text-text-secondary">{session.userAgent || "Device information unavailable"}</p>
                        <p className="mt-1 text-xs text-text-muted">
                          Started {dateTimeLabel(session.createdAt)}
                          {session.ipAddress ? ` · ${session.ipAddress}` : ""}
                        </p>
                        <p className="mt-1 text-xs text-text-muted">
                          {session.revokedAt ? `Revoked ${dateTimeLabel(session.revokedAt)}` : `Expires ${dateTimeLabel(session.expiresAt)}`}
                        </p>
                      </div>
                      {active && !session.isCurrent ? (
                        <form action={revokeAdminUserSessionAction} className="shrink-0">
                          <input type="hidden" name="userId" value={user.id} />
                          <input type="hidden" name="sessionId" value={session.id} />
                          <button type="submit" className="min-h-10 rounded-lg border border-error/30 px-3 text-sm font-semibold text-error-text hover:bg-error-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error">
                            Revoke
                          </button>
                        </form>
                      ) : null}
                      {active && session.isCurrent ? (
                        <span className="shrink-0 rounded-full bg-primary-light px-2.5 py-1 text-xs font-semibold text-primary">
                          Current session
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-border px-4 py-10 text-center">
              <p className="text-sm font-medium text-text">No sessions recorded</p>
              <p className="mt-1 text-xs text-text-muted">New devices will appear here after sign-in.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
