import { headers } from "next/headers";
import { requireSession } from "@/lib/auth-guard";
import { isDemo } from "@/lib/study/access";
import Study from "./study";
import "./study.css";
import "./workspace.css";

export const metadata = { title: "Kho bài học · Study Hub" };

export default async function StudyPage() {
  const demo = isDemo((await headers()).get("host"));
  if (!demo) await requireSession();
  return <Study demo={demo} />;
}
