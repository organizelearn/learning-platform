import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth-guard";
import { SignInForm } from "./sign-in-form";
import { googleClientId } from "@/lib/study-google";
import { GoogleLogin } from "./google-login";

export const metadata = { title: "Đăng nhập · Study Hub" };

export default async function SignInPage() {
  if (await getSession()) redirect("/");

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          {/* The signature rail, standing in for a logo. */}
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

        {googleClientId() && <GoogleLogin />}
        <SignInForm />
        <nav aria-label="Trang chung" className="mt-6 flex justify-center gap-6 text-sm text-primary">
          <Link href="/gioi-thieu">Tìm hiểu Study Hub</Link>
          <Link href="/huong-dan">Hướng dẫn</Link>
        </nav>
      </div>
    </main>
  );
}
