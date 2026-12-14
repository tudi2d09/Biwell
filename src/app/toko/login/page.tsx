import { Suspense } from "react";
import { requestDb } from "@/server/request-db";
import { countUsers } from "@/server/users";
import { Bottle } from "@/components/Bottle";
import { LoginForm } from "./LoginForm";
import { SetupForm } from "./SetupForm";

export const metadata = { title: "Masuk — Biwell Shot" };

async function Content() {
  const hasUsers = (await countUsers(await requestDb())) > 0;
  if (!hasUsers) {
    return (
      <>
        <h1 className="text-5xl">Buat akun pemilik</h1>
        <p className="mt-4 text-kulit-muda">Aplikasi baru dipasang. Buat akun pertama untuk mengelola toko. Halaman ini hanya muncul sekali.</p>
        <SetupForm />
      </>
    );
  }
  return (
    <>
      <h1 className="text-5xl">Masuk toko</h1>
      <p className="mt-3 text-kulit-muda">Khusus kasir dan pemilik Biwell Shot.</p>
      <LoginForm />
    </>
  );
}

export default function LoginPage() {
  return (
    <main className="grid flex-1 items-center gap-x-20 px-6 pb-16 pt-[max(28px,env(safe-area-inset-top))] lg:grid-cols-2">
      <div aria-hidden className="relative hidden justify-self-end lg:block">
        <span className="absolute -inset-x-28 inset-y-0 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(255_190_40/0.34),transparent)]" />
        <Bottle level={1} className="h-[min(64dvh,540px)]" />
      </div>
      <div className="mx-auto w-full max-w-sm lg:mx-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ui/logo.webp" alt="Biwell Shot" width={601} height={168} className="mb-10 h-11 w-auto" />
        <Suspense fallback={<p className="text-kulit-muda">Memuat…</p>}>
          <Content />
        </Suspense>
      </div>
    </main>
  );
}
