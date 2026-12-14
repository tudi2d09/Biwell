"use client";

import { useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { inputClassName?: string };

/** Kolom password dengan tombol mata untuk menampilkan/menyembunyikan isinya. */
export function PasswordInput({ inputClassName = "", className = "", ...props }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <span className={`relative block ${className}`}>
      <input {...props} type={visible ? "text" : "password"} className={`${inputClassName} w-full pr-12`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
        aria-pressed={visible}
        className="absolute bottom-0.5 right-0.5 grid h-[46px] w-12 place-items-center rounded-xl text-kulit-muda hover:text-kulit"
      >
        {visible ? (
          <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
            <path d="M9.9 5.1A10.4 10.4 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 4.1M6.1 6.1C3.8 7.7 2.5 12 2.5 12S6 19 12 19a9.6 9.6 0 0 0 4.2-.9" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </span>
  );
}
