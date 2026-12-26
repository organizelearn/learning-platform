import { Library } from "@/components/library";

export default async function TagPage({ params }: { params: Promise<{ name: string }> }) {
  return <Library section="home" tag={(await params).name} />;
}
