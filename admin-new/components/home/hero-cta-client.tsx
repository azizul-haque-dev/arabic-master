"use client";

import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { useUser } from "@/lib/auth/user-context";
import type { SafeUser } from "@/lib/types/auth";

export function HeroCtaClient({
  initialUser,
}: {
  initialUser: SafeUser | null;
}) {
  const { user, hasClientOverride } = useUser();
  const isLoggedIn = Boolean(hasClientOverride ? user : initialUser);

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center justify-center gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:items-center">
      <Link
        href={isLoggedIn ? "/courses" : "/register"}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-white transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-auto sm:text-base"
      >
        <span>{isLoggedIn ? "Continue learning" : "Start learning free"}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
      <Link
        href="/courses"
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-white px-6 text-sm font-medium text-text transition-colors hover:bg-neutral-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-auto sm:text-base"
      >
        <BookOpen className="h-4 w-4 text-text-secondary" aria-hidden="true" />
        <span>Browse Courses</span>
      </Link>
    </div>
  );
}
