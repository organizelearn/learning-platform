"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { requireSession } from "@/lib/auth-guard";
import { getDbUnfiltered } from "@/lib/db";

export type SignInState = { error: string | null };

const TOO_MANY = "Đã thử quá nhiều lần. Chờ khoảng một phút rồi nhập lại.";

// Better Auth limits its HTTP route only. A direct auth.api call, as below, skips that limit,
// so every password check here counts itself first: 5 wrong ones a minute per address.
async function passwordCheck(check: () => Promise<unknown>) {
  const address =
    (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "none";
  const id = "password:" + address.slice(0, 64);
  const now = BigInt(Date.now());
  const expired = now - BigInt(60_000);
  const db = getDbUnfiltered();
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "rateLimit" ("id", "key", "count", "lastRequest")
    VALUES (${id}, ${id}, 1, ${now})
    ON CONFLICT ("id") DO UPDATE SET
      "count" = CASE WHEN "rateLimit"."lastRequest" < ${expired}
        THEN 1 ELSE "rateLimit"."count" + 1 END,
      "lastRequest" = CASE WHEN "rateLimit"."lastRequest" < ${expired}
        THEN ${now} ELSE "rateLimit"."lastRequest" END
    RETURNING "count"`;
  if (row.count > 5) return TOO_MANY;
  await check();
  await db.rateLimit.deleteMany({ where: { id } });
  return null;
}

export async function signInAction(
  _prev: SignInState,
  formData: FormData
): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Nhập email và mật khẩu để đăng nhập." };
  }

  try {
    let owner = false;
    const refused = await passwordCheck(async () => {
      const { user } = await auth.api.signInEmail({
        // A session that ends with the browser. Trusting a machine replaces it with a longer one.
        body: { email, password, rememberMe: false },
        headers: await headers(),
      });
      owner = user.id === process.env.STUDY_OWNER_ID?.trim();
    });
    if (refused) return { error: refused };
    if (!owner)
      return { error: "Tài khoản không được cấp quyền vào kho học." };
  } catch (err) {
    // Messages say what to do next, and never leak whether the email exists.
    if (err instanceof APIError) {
      if (err.status === 429) {
        return { error: TOO_MANY };
      }
      return { error: "Email hoặc mật khẩu không đúng. Kiểm tra lại giúp tôi." };
    }
    return {
      error: "Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.",
    };
  }

  redirect("/hoc");
}

// Asks for the password again, then gives this machine a long session.
export async function trustAction(
  password: string,
): Promise<{ error?: string; old?: string }> {
  const { user, session } = await requireSession();
  try {
    const refused = await passwordCheck(async () =>
      auth.api.signInEmail({
        body: {
          email: user.email,
          password: String(password),
          rememberMe: true,
        },
        headers: await headers(),
      }),
    );
    if (refused) return { error: refused };
  } catch {
    return { error: "Mật khẩu không đúng." };
  }
  // Next renders the page again inside this call, still with the old cookie. The caller
  // revokes the old session afterwards, otherwise that render would sign the user out.
  return { old: session.id };
}

export type SessionInfo = {
  id: string;
  current: boolean;
  agent: string;
  seenAt: string;
};
export async function listSessionsAction(): Promise<SessionInfo[]> {
  const { user, session } = await requireSession();
  const rows = await getDbUnfiltered().session.findMany({
    where: { userId: user.id, expiresAt: { gt: new Date() } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, userAgent: true, updatedAt: true },
  });
  // Never the token: whoever holds it is signed in.
  return rows.map((r) => ({
    id: r.id,
    current: r.id === session.id,
    agent: r.userAgent ?? "",
    seenAt: r.updatedAt.toISOString(),
  }));
}
export async function revokeSessionAction(id: string) {
  const { user } = await requireSession();
  await getDbUnfiltered().session.deleteMany({
    where: { id: String(id), userId: user.id },
  });
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/dang-nhap");
}
