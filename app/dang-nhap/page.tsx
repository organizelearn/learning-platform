import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-guard";
import { SignInForm } from "./sign-in-form";
import { Sparkles, BookOpen, Layers, BrainCircuit } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Đăng nhập · Study Hub" };

export default async function SignInPage() {
  if (await getSession()) redirect("/");

  return (
    <main className="flex min-h-dvh">
      {/* Decorative Visual Side */}
      <div className="hidden lg:flex flex-1 relative bg-zinc-950 items-center justify-center overflow-hidden p-12">
        {/* Subtle glowing gradients */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.25),rgba(255,255,255,0))]" />
        <div className="absolute -left-1/4 -top-1/4 w-[500px] h-[500px] rounded-full bg-primary/20 blur-[130px]" />
        <div className="absolute -right-1/4 -bottom-1/4 w-[600px] h-[600px] rounded-full bg-sky-500/15 blur-[150px]" />
        
        <div className="relative z-10 p-12 text-center max-w-md flex flex-col items-center">
          <div className="size-16 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center mb-6 shadow-2xl">
            <Sparkles className="size-8 text-white animate-pulse" />
          </div>

          <Badge variant="secondary" className="mb-4 bg-white/10 text-white/90 border-white/20 px-3 py-1 font-medium">
            Không gian học tập thế hệ mới
          </Badge>

          <h1 className="text-4xl sm:text-5xl font-display font-bold text-white mb-4 tracking-tight">
            Study Hub
          </h1>
          <p className="text-base text-zinc-400 leading-relaxed font-normal">
            Sắp xếp tài liệu, theo dõi trang sách, ôn tập Flashcard và tư duy với sơ đồ Canvas — tất cả trong tầm tay.
          </p>

          <div className="grid grid-cols-3 gap-3 mt-10 w-full pt-8 border-t border-white/10">
            <div className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-white/5 border border-white/10">
              <BookOpen className="size-5 text-zinc-300" />
              <span className="text-[11px] text-zinc-400 font-medium">Sách & PDF</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-white/5 border border-white/10">
              <BrainCircuit className="size-5 text-zinc-300" />
              <span className="text-[11px] text-zinc-400 font-medium">Flashcards</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-white/5 border border-white/10">
              <Layers className="size-5 text-zinc-300" />
              <span className="text-[11px] text-zinc-400 font-medium">Bộ sưu tập</span>
            </div>
          </div>
        </div>
      </div>

      {/* Form Side */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-background sm:bg-muted/20">
        <div className="w-full max-w-sm bg-card sm:border sm:border-border/80 sm:shadow-xl sm:rounded-3xl p-6 sm:p-8">
          <div className="mb-8 lg:hidden">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground mb-4 shadow-md">
              <Sparkles className="size-6" />
            </div>
            <h1 className="text-2xl font-display font-bold tracking-tight">Study Hub</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Mọi thứ bạn đang học, ở một nơi duy nhất.
            </p>
          </div>
          
          <div className="hidden lg:block mb-8">
            <h2 className="text-2xl font-display font-bold tracking-tight">Đăng nhập</h2>
            <p className="text-muted-foreground mt-1 text-xs">Chào mừng bạn quay trở lại với góc học tập.</p>
          </div>

          <SignInForm />
        </div>
      </div>
    </main>
  );
}
