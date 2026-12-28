import { readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import Text from "@/app/hoc/markdown";
import { DocText } from "@/components/doc-text";
import { requireSession } from "@/lib/auth-guard";
import { isDemo } from "@/lib/study/access";

export const metadata = { title: "Có gì mới · Study Hub" };

export default async function News() {
  // The guide is public. This log names settings of the server, so it is for the owner only.
  if (!isDemo((await headers()).get("host"))) await requireSession();
  // The build sees this path and puts the file into the server bundle.
  const log = await readFile(path.join(process.cwd(), "CHANGELOG.md"), "utf8");
  return (
    <DocText>
      <h1>Có gì mới</h1>
      <Text>{log.replace(/^# .*$/m, "").replace(/^## Unreleased$/m, "## Mới nhất")}</Text>
    </DocText>
  );
}
