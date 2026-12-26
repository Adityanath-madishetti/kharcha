"use client";

import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { Screen, btn } from "@/components/kharcha/ui";

// Any page that fails to load lands here instead of a blank screen. The
// error's details stay in the server logs; the person gets a way back.
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Screen>
      <Band title="Kharcha" subtitle="That page didn't load" />
      <main className="flex flex-1 flex-col gap-4 px-5 pt-1.5 pb-5">
        <p className="text-base leading-snug">
          Kharcha couldn&apos;t reach your khata just now. Your saved entries are safe. Check your connection and try again.
        </p>
        <button type="button" onClick={() => retry()} className={btn.primary}>
          <RotateCw className="size-5" strokeWidth={2.4} />
          Try again
        </button>
        <Link href="/" className={btn.link}>Go to Khata</Link>
      </main>
    </Screen>
  );
}
