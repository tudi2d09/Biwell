import { LoginForm } from "./LoginForm";

export const metadata = { title: "Masuk — Biwell Shot" };

export default function LoginPage() {
  return (
    <main className="flex-1 grid place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-extrabold tracking-tight">Masuk toko</h1>
        <p className="mt-1 text-abu">Khusus kasir dan pemilik Biwell Shot.</p>
        <LoginForm />
      </div>
    </main>
  );
}
