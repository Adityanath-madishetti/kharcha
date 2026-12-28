import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { KHATA_ART } from "@/components/kharcha/khata-art";
import { Scallop } from "@/components/kharcha/band";
import { Screen, Soon, btn } from "@/components/kharcha/ui";
import { currentUserId } from "@/lib/supabase/server";
import { demoModeAvailable } from "@/lib/demo-mode";
import { signInWithGoogle } from "./actions";
import { DemoButton } from "./demo-button";
import { LangChip } from "@/components/kharcha/lang-chip";

const ERRORS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled. Try again, or continue with email.",
  google: "Google sign-in didn't work this time. Try again, or continue with email.",
  demo: "The sample account couldn't be set up just now. Try again, or sign in.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  // Already signed in: go straight to the khata.
  if (await currentUserId()) redirect("/");
  const { error } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;
  const demo = await demoModeAvailable();
  return (
    <Screen>
      <div className="relative h-[min(470px,52dvh)] flex-none overflow-hidden bg-plum">
        <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: KHATA_ART }} />
        <div className="absolute top-[max(52px,env(safe-area-inset-top))] right-4">
          <LangChip light />
        </div>
        <Scallop />
      </div>

      <main className="flex flex-1 flex-col px-6 pt-1.5 pb-[max(18px,env(safe-area-inset-bottom))]">
        <h1 className="text-[46px] leading-none font-extrabold tracking-[-0.01em] text-plum">Kharcha</h1>
        <p className="mt-2.5 text-lg leading-[1.35] font-medium text-ink-soft">
          Your ghar ka khata, now in your pocket. Scan a bill, say it or type it, and know where
          every rupee went.
        </p>
        <Link href="/help?from=login" className="mt-2 self-start text-base font-bold text-plum underline underline-offset-4">
          How Kharcha works, tab by tab
        </Link>

        <div className="mt-auto flex flex-col gap-2.5 pt-6">
          {message && (
            <p role="alert" className="rounded-xl border-[1.5px] border-danger/40 bg-danger/5 p-3 text-[15px] font-medium text-danger">
              {message}
            </p>
          )}
          <form action={signInWithGoogle}>
            <button
              type="submit"
              className="flex h-14 w-full items-center justify-center gap-3 rounded-[14px] border-2 border-ink bg-ink text-[17px] font-bold text-white transition hover:bg-ink-soft active:translate-y-px"
            >
              <span
                aria-hidden="true"
                className="flex size-7 items-center justify-center rounded-full bg-white text-lg leading-none font-extrabold text-[#4285F4]"
              >
                G
              </span>
              Sign in with Google
            </button>
          </form>
          <Link href="/login/email" className={`${btn.outline} no-underline`}>
            <Mail className="size-[22px]" aria-hidden="true" />
            Continue with email
          </Link>
          {demo ? (
            <DemoButton />
          ) : (
            <p className="flex min-h-11 items-center justify-center gap-1.5 text-base font-bold text-faint-ink">
              Try with sample data <Soon />
            </p>
          )}
        </div>
      </main>
    </Screen>
  );
}
