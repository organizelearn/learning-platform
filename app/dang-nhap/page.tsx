import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-guard";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Đăng nhập · Study Hub" };

export default async function SignInPage() {
  if (await getSession()) redirect("/");

  return (
    <main className="flex min-h-dvh">
      {/* Decorative Visual Side */}
      <div className="hidden lg:flex flex-1 relative bg-zinc-950 items-center justify-center overflow-hidden">
        {/* Subtle gradients */}
        <div className="absolute inset-0 bg-gradient-to-br from-progress/20 to-transparent opacity-30" />
        <div className="absolute -left-1/4 -top-1/4 w-[500px] h-[500px] rounded-full bg-progress/30 blur-[120px]" />
        <div className="absolute -right-1/4 -bottom-1/4 w-[600px] h-[600px] rounded-full bg-primary/20 blur-[150px]" />
        
        <div className="relative z-10 p-12 text-center max-w-lg flex flex-col items-center">
          <div className="mb-6 flex items-end gap-1.5" aria-hidden="true">
            <span className="h-12 w-1.5 rounded-full bg-progress shadow-[0_0_15px_rgba(var(--progress),0.5)]" />
            <span className="h-8 w-1.5 rounded-full bg-progress/70 shadow-[0_0_10px_rgba(var(--progress),0.3)]" />
            <span className="h-4 w-1.5 rounded-full bg-progress/40" />
          </div>
          <h1 className="text-5xl font-display font-bold text-white mb-4 tracking-tight">Study Hub</h1>
          <p className="text-lg text-zinc-400 font-medium">
            Mọi thứ bạn đang học, được tổ chức thông minh ở một nơi duy nhất.
          </p>
        </div>
      </div>

      {/* Form Side */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background sm:bg-muted/30">
        <div className="w-full max-w-sm bg-card sm:border sm:border-border sm:shadow-lg sm:rounded-2xl sm:p-8">
          <div className="mb-8 lg:hidden">
            <div className="mb-5 flex items-end gap-1.5" aria-hidden="true">
              <span className="h-8 w-[3px] rounded-full bg-progress" />
              <span className="h-5 w-[3px] rounded-full bg-progress/45" />
              <span className="h-3 w-[3px] rounded-full bg-progress/25" />
            </div>
            <h1 className="text-page font-display font-bold">Study Hub</h1>
            <p className="mt-2 text-ui text-muted-foreground">
              Mọi thứ bạn đang học, ở một nơi.
            </p>
          </div>
          
          <div className="hidden lg:block mb-8">
            <h2 className="text-2xl font-display font-semibold">Đăng nhập</h2>
            <p className="text-muted-foreground mt-1 text-sm">Chào mừng bạn quay trở lại.</p>
          </div>

          <SignInForm />
        </div>
      </div>
    </main>
  );
}
