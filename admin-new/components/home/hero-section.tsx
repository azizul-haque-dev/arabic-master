import { Suspense } from "react";
import { CheckCircle2 } from "lucide-react";
import { getAuthSession } from "@/lib/auth/session";
import { Skeleton } from "@/components/ui/skeleton";
import { HeroCtaClient } from "./hero-cta-client";

async function HeroAuthCtaSlot() {
  const { user } = await getAuthSession();
  return <HeroCtaClient initialUser={user ?? null} />;
}

function HeroCtaSkeleton() {
  return (
    <div className="flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row" aria-hidden="true">
      <Skeleton className="h-12 w-full max-w-sm rounded-xl sm:w-48" />
      <Skeleton className="h-12 w-full max-w-sm rounded-xl sm:w-36" />
    </div>
  );
}

const HERO_FACTS = [
  "Bangla and English meanings",
  "Gulf Arabic expressions",
  "Words, sentences, and conversations",
] as const;

export function HeroSection() {
  return (
    <section className="bg-background-soft py-12 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
        <h1 className="mx-auto max-w-4xl font-heading text-[clamp(1.625rem,7.5vw,1.875rem)] font-bold leading-[1.12] tracking-tight text-balance text-text sm:text-5xl sm:leading-[1.08] lg:text-6xl">
          <span className="block whitespace-nowrap sm:inline sm:whitespace-normal">
            Learn <span className="text-primary-dark">spoken Arabic</span>
          </span>{" "}
          <span className="mt-2 block text-[clamp(1.125rem,5.5vw,1.375rem)] font-semibold leading-snug text-text-secondary sm:mt-0 sm:inline sm:text-5xl sm:font-bold sm:leading-[1.08] sm:text-text lg:text-6xl">
            <span className="whitespace-nowrap sm:whitespace-normal">for daily life</span>{" "}
            <span className="whitespace-nowrap sm:whitespace-normal">across the Gulf.</span>
          </span>
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-[0.9375rem] leading-7 text-text-secondary sm:mt-6 sm:text-lg sm:leading-8">
          Study words and sentences with Bangla and English meanings, then read
          short conversations about daily situations.
        </p>

        <div className="mt-6 sm:mt-8">
          <Suspense fallback={<HeroCtaSkeleton />}>
            <HeroAuthCtaSlot />
          </Suspense>
        </div>

        <ul className="mx-auto mt-7 grid max-w-xs gap-3 text-left sm:mt-10 sm:max-w-4xl sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-6 sm:gap-y-3">
          {HERO_FACTS.map((fact) => (
            <li
              key={fact}
              className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary"
            >
              <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
              {fact}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
