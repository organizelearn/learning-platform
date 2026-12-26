// Both the explicit npm demo command and a loopback host are required.
// No session, DB, or real catalog is ever shared with this mode.
export function isDemo(host: string | null) {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.npm_lifecycle_event === "demo" &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? "")
  );
}
