import type { Dashboard, Receipt, Submission } from "@/lib/study/types";
import {
  expire,
  fromPack,
  received,
  setSender,
  submitThroughQueue,
  usesQueue,
} from "@/lib/study/device";
import { writeSitting } from "./session-store";

export class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, input?: unknown): Promise<T> {
  const res = await fetch(
    "/api/study" + path,
    input
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }
      : { cache: "no-store" },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new RequestError(data.error || "Không thể tải bài.", res.status);
  return data;
}

// Locks the pack before anything else is read, then asks to sign in again.
async function signedOut() {
  writeSitting();
  await expire();
  location.replace("/dang-nhap");
}
setSender((body) => call<Receipt>("", body), signedOut);

export async function request<T>(path = "", input?: unknown): Promise<T> {
  try {
    // Answers go through the encrypted queue on a trusted machine. Other writes need the server.
    if (input && path === "" && usesQueue())
      return (await submitThroughQueue(input as Submission)) as T;
    const data = await call<T>(path, input);
    return path === "" && !input
      ? ((await received(data as Dashboard)) as T)
      : data;
  } catch (e) {
    if (e instanceof RequestError && e.status === 401) await signedOut();
    // fetch rejects with TypeError when there is no connection.
    if (!(e instanceof TypeError)) throw e;
    const saved = input ? undefined : await fromPack(path);
    if (saved === undefined)
      throw Error("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");
    return saved as T;
  }
}
