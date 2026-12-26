import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";

/**
 * Deduped per request so a page, its layout, and any Server Action in the same
 * render don't each hit the session table.
 */
export const getSession = cache(async () => {
  // Even when owner configuration arrives only at runtime, pages checking a
  // session must never be prerendered as permanently signed out.
  const incoming = await headers();
  const owner = process.env.STUDY_OWNER_ID?.trim();
  if (!owner) return null;
  const session = await auth.api.getSession({
    headers: incoming,
    query: { disableCookieCache: true },
  });
  return session?.user.id === owner ? session : null;
});

/**
 * Every Server Action and Route Handler must call this itself.
 *
 * Next's own proxy docs warn that Server Functions are POSTs to whatever route
 * they're used from, so a proxy matcher can silently stop covering them after a
 * refactor. Treating proxy.ts as the only gate would be a real vulnerability,
 * not a theoretical one.
 */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/dang-nhap");
  return session;
}

/** For Route Handlers, which should return 401 rather than redirect. */
export async function requireSessionOr401() {
  const session = await getSession();
  if (!session) {
    return {
      session: null,
      response: Response.json({ error: "Chưa đăng nhập" }, { status: 401 }),
    } as const;
  }
  return { session, response: null } as const;
}
