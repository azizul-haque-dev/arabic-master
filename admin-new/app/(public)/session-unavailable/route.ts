import { NextRequest, NextResponse } from "next/server";

function getSafeReturnPath(request: NextRequest): string {
  const candidate = request.nextUrl.searchParams.get("returnTo");
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/";
  }

  try {
    const target = new URL(candidate, request.nextUrl);
    if (target.origin !== request.nextUrl.origin) return "/";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

export function GET(request: NextRequest) {
  const safeReturnPath = getSafeReturnPath(request);
  const returnTo = escapeHtml(safeReturnPath);
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>Session temporarily unavailable — Arabic Master</title>
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #f8fafc; color: #17152b; font: 16px/1.5 system-ui, sans-serif; }
      main { width: min(100%, 34rem); padding: 32px; border: 1px solid #e2e8f0; border-radius: 16px; background: #fff; text-align: center; box-shadow: 0 12px 35px rgb(23 21 43 / 8%); }
      h1 { margin: 0 0 12px; font-size: clamp(1.5rem, 5vw, 2rem); line-height: 1.2; }
      p { margin: 0 0 24px; color: #475569; }
      nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
      a { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; padding: 0 18px; border: 1px solid #e2e8f0; border-radius: 8px; color: #635bff; font-weight: 600; text-decoration: none; }
      a.primary { background: #635bff; color: #fff; text-decoration: none; }
    </style>
  </head>
  <body>
    <main id="session-unavailable" role="status" aria-live="polite">
        <h1 id="session-error-title">We couldn&apos;t verify your session</h1>
        <p>The authentication service is temporarily unavailable. Your session cookies have not been removed. You can try again when the service is available.</p>
        <nav>
          <a id="try-again" class="primary" href="${returnTo}">Try again</a>
          <a href="/login">Sign in</a>
        </nav>
    </main>
  </body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/html; charset=utf-8",
      "Retry-After": "2",
    },
  });
}
