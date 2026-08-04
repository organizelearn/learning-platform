import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";

/**
 * Deduped per request so a page, its layout, and any Server Action in the same
 * render don't each hit the session table.
 */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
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
