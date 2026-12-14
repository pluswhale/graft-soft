import { type NextRequest, NextResponse } from "next/server";
import { caseSlugs } from "@/content/cases";
import { isLocale } from "@/lib/i18n";

// With Cache Components an unknown slug streams a "not found" page with status 200 (a soft 404),
// so unknown slugs are sent to a path no route matches, which answers with a real 404.
export function proxy(request: NextRequest) {
  const [, lang, , slug] = request.nextUrl.pathname.split("/");
  if (isLocale(lang) && (caseSlugs as readonly string[]).includes(slug)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/404/missing", request.url));
}

export const config = {
  matcher: "/:lang/cases/:slug",
};
