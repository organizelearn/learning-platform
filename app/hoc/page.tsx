import { headers } from "next/headers";
import { requireSession } from "@/lib/auth-guard";
import { getDbUnfiltered } from "@/lib/db";
import { isDemo } from "@/lib/study/access";
import { serverGeminiReady } from "@/lib/study/vocab/gemini-server";
import Study from "./study";
import "./study.css";
import "./workspace.css";
import "@/components/doc.css";
import "./controls.css";

export const metadata = { title: "Học tập · Study Hub" };

export default async function StudyPage() {
  const demo = isDemo((await headers()).get("host"));
  if (!demo) await requireSession();
  // The old library on the server is only worth a link while something is still in it.
  const hasLegacyLibrary = demo ? false : (await getDbUnfiltered().item.count()) > 0;
  return (
    <Study
      demo={demo}
      hasLegacyLibrary={hasLegacyLibrary}
      hasEnvGemini={serverGeminiReady()}
    />
  );
}
