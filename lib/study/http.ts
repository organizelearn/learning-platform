import { getSession } from "@/lib/auth-guard";
import { isDemo } from "./access";
import { StudyError } from "./logic";
import { testing, type Actor } from "./store";

function respond(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
}

// Checks origin, content type and owner before any study data is read.
export async function serve(
  request: Request,
  work: (actor: Actor) => Promise<unknown>,
) {
  try {
    const host = request.headers.get("host");
    if (request.headers.get("sec-fetch-site") === "cross-site")
      throw new StudyError("Sai nguồn.", 403);
    if (request.method === "POST") {
      const origin = request.headers.get("origin");
      if (
        !origin ||
        !URL.canParse(origin) ||
        new URL(origin).host !== host ||
        request.headers.get("content-type")?.split(";")[0] !==
          "application/json"
      )
        throw new StudyError("Sai nguồn yêu cầu.", 403);
    }
    let actor: Actor;
    if (isDemo(host)) {
      const space = /(?:^|; )study-space=([a-z0-9]{1,80})/i.exec(
        request.headers.get("cookie") ?? "",
      );
      actor = { demo: true, space: testing ? space?.[1] : undefined };
    } else {
      const session = await getSession();
      if (!session)
        throw new StudyError("Phiên hết hạn hoặc không phải chủ kho.", 401);
      actor = { demo: false, owner: session.user.id };
    }
    const value = await work(actor);
    // A file goes out as it is.
    return value instanceof Response ? value : respond(value);
  } catch (error) {
    if (error instanceof StudyError)
      return respond({ error: error.message }, error.status);
    // Names and codes only. A database message can quote what the owner wrote.
    const { name, code, meta } = Object(error) as {
      name?: string;
      code?: string;
      meta?: { driverAdapterError?: { cause?: { kind?: string; originalCode?: string } } };
    };
    const cause = meta?.driverAdapterError?.cause;
    console.error("study", request.method, name ?? "unknown", code ?? "", cause?.kind ?? "", cause?.originalCode ?? "");
    return respond(
      { error: "Không đọc được kho học. Kiểm tra cấu hình và thử lại." },
      503,
    );
  }
}
