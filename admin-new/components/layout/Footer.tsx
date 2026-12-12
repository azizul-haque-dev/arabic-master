import Link from "next/link";
import { CopyrightYear } from "@/components/shared/copyright-year";

const footerSections = [
  {
    title: "Learning",
    links: [
      { label: "Arabic Words", href: "/words" },
      { label: "Daily Sentences", href: "/sentences" },
      { label: "Conversations", href: "/conversations" },
      { label: "Courses", href: "/courses" },
    ],
  },
  {
    title: "Platform",
    links: [
      { label: "Why Arabic Master", href: "/#why-arabic-master" },
      { label: "Arabic Master Pro", href: "/pricing" },
      { label: "Create free account", href: "/register" },
      { label: "Sign In", href: "/login" },
    ],
  },
  {
    title: "Learners",
    links: [
      { label: "Bangla & English Support", href: "/words" },
      { label: "Spoken Arabic Across the Gulf", href: "/sentences" },
      { label: "My Profile", href: "/profile" },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="mt-6 w-full border-t border-border bg-white">
      <div className="mx-auto max-w-container-max px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          <div className="col-span-2 space-y-3 md:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-light text-primary"
                aria-hidden="true"
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M12 6.2C10.1 4.9 7.6 4.4 5.1 4.7C4.2 4.8 3.5 5.5 3.5 6.4V17.2C3.5 18.2 4.4 18.9 5.4 18.8C7.7 18.5 10.1 19 12 20.3C13.9 19 16.3 18.5 18.6 18.8C19.6 18.9 20.5 18.2 20.5 17.2V6.4C20.5 5.5 19.8 4.8 18.9 4.7C16.4 4.4 13.9 4.9 12 6.2Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path d="M12 6.2V20.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </span>
              <span>
                <span className="block font-heading text-base font-semibold text-text">
                  Arabic Master
                </span>
                <span className="block text-xs font-medium text-text-muted">
                  Spoken Arabic
                </span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-text-secondary">
              Spoken Arabic lessons with Bangla and English meanings for
              learners across the Gulf.
            </p>
          </div>

          {footerSections.map((column) => (
            <div key={column.title}>
              <h3 className="mb-3 text-sm font-medium text-text">
                {column.title}
              </h3>
              <ul className="space-y-1">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-11 items-center py-2 text-sm text-text-secondary transition-colors hover:text-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border/70 pt-6 text-xs text-text-muted sm:flex-row">
          <p>© <CopyrightYear /> Arabic Master. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
