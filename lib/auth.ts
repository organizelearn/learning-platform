import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { getDbUnfiltered } from "@/lib/db";
import { studyGoogle } from "@/lib/study-google";

/**
 * One owner. Password and approved Google identities share the same user ID.
 * Credentials are provisioned by the owner outside the public web routes.
 *
 * Auth tables are queried through the unfiltered client: they carry no
 * `deletedAt`, and the soft-delete extension deliberately skips them.
 */
export const auth = betterAuth({
  database: prismaAdapter(getDbUnfiltered(), { provider: "postgresql" }),
  disabledPaths: ["/change-email", "/change-password", "/delete-user", "/link-social", "/unlink-account"],

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days — I use this from a phone too
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },

  /**
   * Database-backed on purpose: the default in-memory store gets a fresh empty
   * map on every Vercel invocation, so it would never actually limit anything.
   * The app is on the public internet even though only I use it.
   */
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: "database",
    modelName: "rateLimit",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/study-google/challenge": { window: 60, max: 20 },
      "/study-google/login": { window: 60, max: 8 },
    },
  },

  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },

  // Must stay last: this is what lets Server Actions apply Set-Cookie.
  plugins: [studyGoogle(), nextCookies()],
});
