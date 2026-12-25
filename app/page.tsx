import { Capture } from "@/components/capture";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Kharcha</h1>
        <p className="text-stone-600">
          Photograph any bill — a handwritten parchi, a kirana receipt, a UPI screenshot — and
          Kharcha reads it for you.
        </p>
      </header>
      <Capture />
    </main>
  );
}
