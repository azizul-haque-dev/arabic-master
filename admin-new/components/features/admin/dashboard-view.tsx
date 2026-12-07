import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Languages,
  Layers3,
  MessageSquareText,
  MessagesSquare,
  ShieldCheck,
  Type,
  UsersRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AdminRole } from "@/lib/auth/get-current-user";
import { adminRoutes } from "@/lib/admin-routes";
import type {
  AdminContentCounts,
  AdminContentItem,
  AdminDashboardData,
} from "@/lib/admin/types";

const numberFormatter = new Intl.NumberFormat("en");
const dateFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

const quickLinks: {
  label: string;
  detail: string;
  href: string;
  icon: LucideIcon;
  countKey: keyof AdminContentCounts;
}[] = [
  { label: "Courses", detail: "Build learning paths", href: adminRoutes.courses(), icon: BookOpen, countKey: "courses" },
  { label: "Sections", detail: "Organize course units", href: adminRoutes.sections(), icon: Layers3, countKey: "sections" },
  { label: "Lessons", detail: "Shape lesson content", href: adminRoutes.lessons(), icon: GraduationCap, countKey: "lessons" },
  { label: "Arabic entities", detail: "Manage canonical Arabic", href: adminRoutes.arabicEntities(), icon: Languages, countKey: "arabicEntities" },
  { label: "Words", detail: "Manage vocabulary", href: adminRoutes.words(), icon: Type, countKey: "words" },
  { label: "Sentences", detail: "Manage examples", href: adminRoutes.sentences(), icon: MessageSquareText, countKey: "sentences" },
  { label: "Conversations", detail: "Manage dialogues", href: "/admin/conversations", icon: MessagesSquare, countKey: "conversations" },
];

function formatUpdatedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently updated" : dateFormatter.format(date);
}

function ContentItemRow({ item }: { item: AdminContentItem }) {
  const statusClass =
    item.status === "PUBLISHED" || item.status === "APPROVED"
      ? "bg-success-bg text-success-text"
      : item.status === "IN_REVIEW"
        ? "bg-warning-bg text-warning-text"
        : "bg-neutral-bg text-text-secondary";
  return (
    <Link
      href={item.href}
      className="group flex min-w-0 items-center justify-between gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="min-w-0">
        <p dir="auto" className="truncate text-sm font-semibold text-text group-hover:text-primary">
          {item.title || item.key}
        </p>
        <p className="mt-1 truncate text-xs text-text-muted">
          {item.type} <span aria-hidden="true">·</span> {item.key}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClass}`}>
          {item.status.replaceAll("_", " ")}
        </span>
        <p className="mt-1.5 text-[11px] text-text-muted">{formatUpdatedAt(item.updatedAt)}</p>
      </div>
    </Link>
  );
}

function EmptyList({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
      <CheckCircle2 className="mx-auto h-5 w-5 text-primary" aria-hidden="true" />
      <p className="mt-2 text-sm font-medium text-text">{label}</p>
      <p className="mt-1 text-xs text-text-muted">There is nothing to review right now.</p>
    </div>
  );
}

export function AdminDashboardView({
  data,
  role,
}: {
  data: AdminDashboardData;
  role: AdminRole;
}) {
  const cards = [
    { label: "All content", value: data.content.total, note: "Across the learning library", icon: BookOpen, color: "bg-primary-light text-primary" },
    { label: "Needs review", value: data.content.inReview, note: "Items waiting for a decision", icon: Clock3, color: "bg-warning-bg text-warning-text" },
    { label: "Courses", value: data.content.byType.courses, note: "Course pathways", icon: GraduationCap, color: "bg-info-bg text-info-text" },
    { label: "User accounts", value: data.users.total, note: `${numberFormatter.format(data.users.active)} active accounts`, icon: UsersRound, color: "bg-neutral-bg text-text-secondary" },
  ];

  return (
    <div className="space-y-7">
      <header className="relative overflow-hidden rounded-3xl border border-border bg-surface px-5 py-6 shadow-sm sm:px-8 sm:py-8">
        <div className="absolute -right-14 -top-20 h-56 w-56 rounded-full bg-primary-light/50 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-[0.16em] text-primary uppercase">Workspace overview</p>
            <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight text-text sm:text-4xl">
              Your learning library, at a glance.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-text-secondary">
              Keep the curriculum moving: review incoming work, see what changed, and jump straight into the right workspace.
            </p>
          </div>
          <Link
            href="/admin/courses"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Open content library <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <section aria-label="Workspace metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, note, icon: Icon, color }) => (
          <article key={label} className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-text-secondary">{label}</p>
                <p className="mt-2 font-heading text-3xl font-bold tracking-tight text-text">
                  {numberFormatter.format(value)}
                </p>
              </div>
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-xs text-text-muted">{note}</p>
          </article>
        ))}
      </section>

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.9fr)]">
        <section className="min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-warning-text" aria-hidden="true" />
                <h2 className="font-heading text-lg font-bold text-text">Review queue</h2>
              </div>
              <p className="mt-1 text-sm text-text-secondary">
                {numberFormatter.format(data.content.inReview)} {data.content.inReview === 1 ? "item needs" : "items need"} attention.
              </p>
            </div>
            <span className="rounded-full bg-warning-bg px-2.5 py-1 text-xs font-bold text-warning-text">
              {numberFormatter.format(data.content.inReview)}
            </span>
          </div>
          {data.reviewQueue.length ? (
            <div className="divide-y divide-border">
              {data.reviewQueue.map((item) => <ContentItemRow key={`${item.type}-${item.id}`} item={item} />)}
            </div>
          ) : (
            <EmptyList label="Queue is clear" />
          )}
        </section>

        <section className="min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-text">Recently updated</h2>
          </div>
          {data.recentUpdates.length ? (
            <div className="divide-y divide-border">
              {data.recentUpdates.map((item) => <ContentItemRow key={`${item.type}-${item.id}`} item={item} />)}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
              <p className="text-sm font-medium text-text">No content updates yet</p>
              <p className="mt-1 text-xs text-text-muted">New work will appear here as it changes.</p>
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.9fr)]">
        <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-4">
            <p className="text-xs font-bold tracking-[0.14em] text-text-muted uppercase">Quick actions</p>
            <h2 className="mt-1 font-heading text-lg font-bold text-text">Jump into a workspace</h2>
            <p className="mt-1 text-sm text-text-secondary">Content totals and direct links to each library.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {quickLinks.map(({ label, detail, href, icon: Icon, countKey }) => (
              <Link
                key={label}
                href={href}
                className="group flex min-h-16 items-center gap-3 rounded-xl border border-border p-3 transition-all hover:border-primary/40 hover:bg-primary-light/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-bg text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-text group-hover:text-primary">{label}</span>
                  <span className="mt-0.5 block truncate text-xs text-text-muted">{detail}</span>
                </span>
                <span className="ml-auto shrink-0 rounded-lg bg-neutral-bg px-2.5 py-1 text-sm font-bold tabular-nums text-text">
                  {numberFormatter.format(data.content.byType[countKey])}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-text">User management</h2>
          </div>
          <p className="mt-1 text-sm text-text-secondary">Account health across the learning community.</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-neutral-bg p-3">
              <p className="text-xs text-text-muted">Total</p>
              <p className="mt-1 text-xl font-bold text-text">{numberFormatter.format(data.users.total)}</p>
            </div>
            <div className="rounded-xl bg-success-bg p-3">
              <p className="text-xs text-success-text">Active</p>
              <p className="mt-1 text-xl font-bold text-success-text">{numberFormatter.format(data.users.active)}</p>
            </div>
            <div className="rounded-xl bg-error-bg p-3">
              <p className="text-xs text-error-text">Suspended</p>
              <p className="mt-1 text-xl font-bold text-error-text">{numberFormatter.format(data.users.suspended)}</p>
            </div>
          </div>
          {role === "ADMIN" ? (
            <Link
              href={adminRoutes.users()}
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Manage users <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <p className="mt-4 rounded-xl bg-neutral-bg px-3 py-2.5 text-xs leading-5 text-text-muted">
              User details and account controls are restricted to Administrators.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
