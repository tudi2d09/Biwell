"use client";

import { useActionState, useState } from "react";
import { setupOwner } from "./actions";
import { PasswordInput } from "@/components/PasswordInput";

export function SetupForm() {
  const [state, action, pending] = useActionState(setupOwner, {});
  const [username, setUsername] = useState("");
  return (
    <form action={action} className="mt-8 grid gap-5">
      <label>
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
          className="isian"
        />
        <span className="mt-1.5 block text-base text-kulit-muda">Huruf kecil, angka, atau _ (3–30 karakter).</span>
      </label>
      <label>
        <span className="font-semibold">Password</span>
        <PasswordInput name="password" autoComplete="new-password" required inputClassName="isian" />
        <span className="mt-1.5 block text-base text-kulit-muda">Minimal 8 karakter.</span>
      </label>
      <label>
        <span className="font-semibold">Ulangi password</span>
        <PasswordInput name="password2" autoComplete="new-password" required inputClassName="isian" />
      </label>
      {state.error && (
        <p role="alert" className="kabar kabar-salah">
          {state.error}
        </p>
      )}
      <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk mt-2 text-lg">
        {pending ? "Membuat akun…" : "Buat akun & masuk"}
      </button>
    </form>
  );
}
