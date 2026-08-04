import { v7 as uuidv7 } from "uuid";

/**
 * UUIDv7 is time-ordered, so ids sort chronologically and index locality stays
 * good. The client generates these before calling a create action, which is what
 * makes optimistic UI and idempotent creates the same id rather than a reconcile.
 */
export function newId(): string {
  return uuidv7();
}
