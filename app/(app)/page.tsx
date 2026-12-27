import { redirect } from "next/navigation";
import { Library, requireLibrary } from "@/components/library";
import { getDbUnfiltered } from "@/lib/db";

export default async function Page() {
  await requireLibrary();
  // The library lives on Windows now. This page is for what has not been moved yet, trash included.
  if (!(await getDbUnfiltered().item.count())) redirect("/hoc");
  return <Library section="home" />;
}
