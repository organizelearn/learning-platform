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
    <main className="kb-login flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          {/* The signature rail, standing in for a logo. */}
          <div className="kb-mark mb-5" aria-hidden="true" />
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
