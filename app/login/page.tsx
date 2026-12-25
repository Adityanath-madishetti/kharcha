import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { KHATA_ART } from "@/components/kharcha/khata-art";
import { Scallop } from "@/components/kharcha/band";
import { Screen, Soon, btn } from "@/components/kharcha/ui";
import { currentUserId } from "@/lib/supabase/server";

export default async function LoginPage() {
  // Already signed in: go straight to the khata.
  if (await currentUserId()) redirect("/");
  return (
    <Screen>
      <div className="relative h-[min(470px,52dvh)] flex-none overflow-hidden bg-plum">
        <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: KHATA_ART }} />
        <Scallop />
      </div>

      <main className="flex flex-1 flex-col px-6 pt-1.5 pb-[max(18px,env(safe-area-inset-bottom))]">
        <h1 className="text-[46px] leading-none font-extrabold tracking-[-0.01em] text-plum">Kharcha</h1>
        <p className="mt-2.5 text-lg leading-[1.35] font-medium text-ink-soft">
          Your ghar ka khata, now in your pocket. Scan a bill, say it or type it, and know where
          every rupee went.
        </p>

        <div className="mt-auto flex flex-col gap-2.5 pt-6">
          <button
            type="button"
            disabled
            className="flex h-14 items-center justify-center gap-3 rounded-[14px] border-2 border-ink bg-ink text-[17px] font-bold text-white disabled:opacity-55"
          >
            <span
              aria-hidden="true"
              className="flex size-7 items-center justify-center rounded-full bg-white text-lg leading-none font-extrabold text-[#4285F4]"
            >
              G
            </span>
            Sign in with Google
          </button>
          <p className="-mt-1 text-center text-[13px] text-muted-ink">Google sign-in is being switched on today.</p>
          <Link href="/login/email" className={`${btn.outline} no-underline`}>
            <Mail className="size-[22px]" aria-hidden="true" />
            Continue with email
          </Link>
          <p className="flex min-h-11 items-center justify-center gap-1.5 text-base font-bold text-faint-ink">
            Try with sample data <Soon />
          </p>
        </div>
      </main>
    </Screen>
  );
}
