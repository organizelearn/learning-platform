import { cache } from "react";

const MOCK_SESSION = {
  user: {
    id: "demo-user-id",
    email: "demo@example.com",
    name: "Demo User",
    emailVerified: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  session: {
    id: "demo-session-id",
    userId: "demo-user-id",
    token: "demo-token",
    expiresAt: new Date(Date.now() + 86400000),
    createdAt: new Date(),
    updatedAt: new Date(),
  },
};

/**
 * Hardcoded session mock for demo/preview without requiring Postgres auth login.
 */
export const getSession = cache(async () => {
  return MOCK_SESSION;
});

export async function requireSession() {
  return MOCK_SESSION;
}

export async function requireSessionOr401() {
  return {
    session: MOCK_SESSION,
    response: Response.json({ error: "Chưa đăng nhập" }, { status: 401 }),
  } as const;
}
