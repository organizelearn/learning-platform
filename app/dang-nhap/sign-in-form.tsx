"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import { signInAction, type SignInState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full h-11 rounded-xl shadow-xs gap-2 font-medium" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          <span>Đang đăng nhập…</span>
        </>
      ) : (
        <>
          <span>Vào Study Hub</span>
          <ArrowRight className="size-4" />
        </>
      )}
    </Button>
  );
}

export function SignInForm() {
  const [state, formAction] = useActionState<SignInState, FormData>(signInAction, {
    error: null,
  });

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-xs font-medium">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          className="h-11 rounded-xl"
          placeholder="name@example.com"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password" className="text-xs font-medium">Mật khẩu</Label>
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-11 rounded-xl"
          placeholder="••••••••"
        />
      </div>

      {state.error && (
        <Alert variant="destructive" className="rounded-xl py-2.5 px-3">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-medium">
            {state.error}
          </AlertDescription>
        </Alert>
      )}

      <div className="pt-2">
        <SubmitButton />
      </div>
    </form>
  );
}
