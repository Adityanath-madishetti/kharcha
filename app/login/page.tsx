import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Kharcha</h1>
        <p className="text-stone-600">
          Snap any bill — handwritten, printed or a UPI screenshot — and know what you can still
          spend this month.
        </p>
      </header>
      <LoginForm />
    </main>
  );
}
