import { inspectContent, type Code } from "./content";

export type DraftReport = {
  id?: string;
  kind?: string;
  title?: string;
  body: string;
  problems: { code: Code; field?: string; hint: string }[];
};
// Checks pasted text against the content standard. Nothing is stored, sent or published.
export function checkDraft(raw: string): DraftReport {
  const { metadata, body, id, problems } = inspectContent(raw);
  if (metadata && metadata.status !== "draft")
    problems.push({
      code: "VALUE",
      field: "status",
      hint: "Bản dán phải để draft. Chỉ đổi sang published trong kho Git sau khi bạn duyệt",
    });
  return {
    ...(id ? { id } : {}),
    ...(metadata ? { kind: metadata.kind, title: metadata.title } : {}),
    body,
    problems,
  };
}
