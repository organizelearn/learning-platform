"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";

export type SignInState = { error: string | null };

export async function signInAction(
  _prev: SignInState,
  formData: FormData
): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Nhập email và mật khẩu để đăng nhập." };
  }

  try {
    await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
  } catch (err) {
    // Messages say what to do next, and never leak whether the email exists.
    if (err instanceof APIError) {
      if (err.status === 429) {
        return {
          error: "Đã thử quá nhiều lần. Chờ khoảng một phút rồi nhập lại.",
        };
      }
      return { error: "Email hoặc mật khẩu không đúng. Kiểm tra lại giúp tôi." };
    }
    return {
      error: "Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.",
    };
  }

  redirect("/");
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/dang-nhap");
}
