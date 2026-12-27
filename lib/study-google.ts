import { randomBytes } from "node:crypto";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { verifyGoogleIdToken } from "better-auth/social-providers";
import { z } from "zod";

export const primaryEmail = "nhatphanhk102@gmail.com";
const allowed = new Set([primaryEmail, "nhatph102.work@gmail.com", "nhatph.hk@gmail.com"]);
const ttl = 600;

export function googleClientId() {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  return id && /^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id) ? id : undefined;
}

export function allowedGoogleClaims(claims: Record<string, unknown> | null, audience: string) {
  return !!claims && typeof claims.sub === "string" && claims.sub.length > 0 &&
    claims.email_verified === true && typeof claims.email === "string" &&
    allowed.has(claims.email.toLowerCase()) && claims.aud === audience &&
    (!claims.azp || claims.azp === audience) &&
    typeof claims.exp === "number" && claims.exp > Date.now() / 1000;
}

function checkOrigin(headers: Headers | undefined, baseURL: string) {
  if (headers?.get("origin") !== new URL(baseURL).origin)
    throw new APIError("FORBIDDEN");
  const clientId = googleClientId();
  if (!clientId || !process.env.STUDY_OWNER_ID?.trim()) throw new APIError("NOT_FOUND");
  return clientId;
}

// Each approved Google identity opens the same owner account. No third-party
// tokens, new users or account links are stored in the database.
export function studyGoogle(verify = verifyGoogleIdToken) {
  return {
    id: "study-google",
    endpoints: {
      studyGoogleChallenge: createAuthEndpoint("/study-google/challenge", {
        method: "POST", body: z.object({}).strict(), requireHeaders: true,
      }, async ctx => {
        const clientId = checkOrigin(ctx.headers, ctx.context.baseURL);
        const nonce = Date.now() + "." + randomBytes(32).toString("base64url");
        const cookie = ctx.context.createAuthCookie("google_nonce", { maxAge: ttl, sameSite: "strict" });
        await ctx.setSignedCookie(cookie.name, nonce, ctx.context.secret, cookie.attributes);
        ctx.setHeader("Cache-Control", "private, no-store");
        return ctx.json({ clientId, nonce });
      }),
      studyGoogleLogin: createAuthEndpoint("/study-google/login", {
        method: "POST", requireHeaders: true,
        body: z.object({ credential: z.string().min(1).max(16384) }).strict(),
      }, async ctx => {
        const audience = checkOrigin(ctx.headers, ctx.context.baseURL);
        const cookie = ctx.context.createAuthCookie("google_nonce");
        const nonce = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
        ctx.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
        if (!nonce || !/^\d{13}\.[A-Za-z0-9_-]{43}$/.test(nonce) ||
          Date.now() - Number(nonce.split(".")[0]) > ttl * 1000) throw new APIError("UNAUTHORIZED");
        const claims = await verify({ token: ctx.body.credential, audience, nonce });
        if (!allowedGoogleClaims(claims, audience) || claims?.nonce !== nonce)
          throw new APIError("UNAUTHORIZED");
        const ownerId = process.env.STUDY_OWNER_ID!.trim();
        const user = await ctx.context.internalAdapter.findUserById(ownerId);
        if (!user || user.email.toLowerCase() !== primaryEmail) throw new APIError("FORBIDDEN");
        const session = await ctx.context.internalAdapter.createSession(ownerId, true);
        if (!session) throw new APIError("UNAUTHORIZED");
        await setSessionCookie(ctx, { session, user }, true);
        ctx.setHeader("Cache-Control", "private, no-store");
        return ctx.json({ ok: true });
      }),
    },
  };
}
