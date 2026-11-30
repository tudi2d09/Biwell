"use client";

import { useActionState, useState } from "react";
import { setupOwner } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

const field = "rounded-xl border-2 border-garis bg-white px-4 py-3 text-lg focus:border-daun outline-none";

export function SetupForm() {
  const [state, action, pending] = useActionState(setupOwner, {});
  const [username, setUsername] = useState("");
  return (
    <form action={action} className="mt-8 grid gap-4">
      <label className="grid gap-1">
        <span className="font-semibold">Username</span>
        <input
          name="username"
          value={username}
          onChange={(e) => setUsername(e.target.value.toLowerCase())}
          autoComplete="username"
          autoCapitalize="none"
          required
          minLength={3}
          maxLength={30}
          placeholder="contoh: pemilik"
          className={field}
        />
        <span className="text-sm text-abu">Huruf kecil, angka, atau _ (3–30 karakter).</span>
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Password</span>
        <PasswordInput name="password" autoComplete="new-password" required inputClassName={field} />
        <span className="text-sm text-abu">Minimal 8 karakter.</span>
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Ulangi password</span>
        <PasswordInput name="password2" autoComplete="new-password" required inputClassName={field} />
      </label>
      {state.error && (
        <p role="alert" className="rounded-xl bg-sambal-muda px-4 py-3 font-semibold text-sambal">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="rounded-2xl bg-daun py-4 text-lg font-bold text-white disabled:opacity-60">
        {pending ? "Membuat akun…" : "Buat akun & masuk"}
      </button>
    </form>
  );
}
