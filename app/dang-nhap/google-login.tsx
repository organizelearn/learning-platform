"use client";

import Script from "next/script";
import { useCallback, useRef, useState } from "react";

type Identity = {
  initialize(options: {
    client_id: string;
    nonce: string;
    auto_select: false;
    callback: (reply: { credential: string }) => void;
  }): void;
  renderButton(node: HTMLElement, options: Record<string, string | number>): void;
};

function post(route: string, body: Record<string,string>) {
  return fetch("/api/auth/study-google/" + route, {
    method: "POST", credentials: "same-origin", redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function GoogleLogin() {
  const target = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const unavailable = "Chưa kết nối được với Google. Bạn vẫn có thể đăng nhập bằng mật khẩu.";
  const start = useCallback(async () => {
    setError("");
    try {
      const api = (window as Window & { google?: { accounts: { id: Identity } } }).google?.accounts.id;
      if (!api) throw Error();
      const response = await post("challenge", {});
      if (!response.ok) throw Error();
      const {clientId, nonce} = await response.json();
      const node = target.current;
      if (!node) return;
      api.initialize({
        client_id: clientId, nonce, auto_select: false,
        callback: async ({credential}) => {
          setBusy(true);
          try {
            const login = await post("login", {credential});
            if (login.ok && (await login.json()).ok === true) {
              window.location.replace("/hoc");
              return;
            }
            setError("Tài khoản chưa được cấp quyền hoặc phiên Google đã hết hạn.");
          } catch { setError(unavailable); }
          setBusy(false);
        },
      });
      node.replaceChildren();
      api.renderButton(node, {
        type: "standard", text: "signin_with", shape: "rectangular", theme: "outline",
        size: "large", width: Math.min(400, node.clientWidth), locale: "vi",
      });
    } catch { setError(unavailable); }
  }, []);

  return <div className="mb-5">
    <Script src="https://accounts.google.com/gsi/client?hl=vi" onReady={() => { void start(); }}
      onError={() => setError(unavailable)} />
    <div ref={target} hidden={!!error || busy} className="min-h-10 w-full" />
    {busy && <p role="status">Đang xác nhận tài khoản…</p>}
    {error && <p role="alert" className="text-meta text-destructive">
      {error} <button type="button" className="underline" onClick={start}>Thử lại</button>
    </p>}
    <div className="my-5 flex items-center gap-3 text-meta text-muted-foreground">
      <span className="h-px flex-1 bg-border"/>hoặc dùng email<span className="h-px flex-1 bg-border"/>
    </div>
  </div>;
}
