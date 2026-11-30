"use client";

import { useActionState, useState } from "react";
import { login } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  const [username, setUsername] = useState("");
  return (
    <form action={action} className="mt-8 grid gap-4">
      <label className="grid gap-1">
        <span className="font-semibold">Username</span>
        <input
          name="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          required
          className="rounded-xl border-2 border-garis bg-white px-4 py-3 text-lg focus:border-daun outline-none"
        />
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Password</span>
        <PasswordInput
          name="password"
          autoComplete="current-password"
          required
          inputClassName="rounded-xl border-2 border-garis bg-white px-4 py-3 text-lg focus:border-daun outline-none"
        />
      </label>
      {state.error && (
        <p role="alert" className="rounded-xl bg-sambal-muda px-4 py-3 font-semibold text-sambal">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="rounded-2xl bg-daun py-4 text-lg font-bold text-white disabled:opacity-60">
        {pending ? "Memeriksa…" : "Masuk"}
      </button>
    </form>
  );
}
