"use client";

import { useActionState, useState } from "react";
import { login } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  const [username, setUsername] = useState("");
  return (
    <form action={action} className="mt-8 grid gap-5">
      <label>
        <span className="font-semibold">Username</span>
        <input
          name="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          required
          className="isian"
        />
      </label>
      <label>
        <span className="font-semibold">Password</span>
        <PasswordInput
          name="password"
          autoComplete="current-password"
          required
          inputClassName="isian"
        />
      </label>
      {state.error && (
        <p role="alert" className="kabar kabar-salah">
          {state.error}
        </p>
      )}
      <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk mt-2 text-lg">
        {pending ? "Memeriksa…" : "Masuk"}
      </button>
    </form>
  );
}
