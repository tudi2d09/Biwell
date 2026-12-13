import { Suspense } from "react";
import { requestDb } from "@/server/request-db";
import { countUsers } from "@/server/users";
import { BrandLogo } from "@/components/BrandLogo";
import { LoginForm } from "./LoginForm";
import { SetupForm } from "./SetupForm";

export const metadata = { title: "Masuk — Biwell Shot" };

async function Content() {
  const hasUsers = (await countUsers(await requestDb())) > 0;
  if (!hasUsers) {
    return (
      <>
        <h1 className="text-3xl font-extrabold tracking-tight">Buat akun pemilik</h1>
        <p className="mt-1 text-abu">Aplikasi baru dipasang. Buat akun pertama untuk mengelola toko. Halaman ini hanya muncul sekali.</p>
        <SetupForm />
      </>
    );
  }
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Masuk toko</h1>
      <p className="mt-1 text-abu">Khusus kasir dan pemilik Biwell Shot.</p>
      <LoginForm />
    </>
  );
}

export default function LoginPage() {
  return (
    <main className="flex-1 grid place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <BrandLogo className="mb-5 h-20 w-20" />
        <Suspense fallback={<p className="text-abu">Memuat…</p>}>
          <Content />
        </Suspense>
      </div>
    </main>
  );
}
