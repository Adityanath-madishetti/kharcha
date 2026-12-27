import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { BackLink, Screen, Soon } from "@/components/kharcha/ui";
import { currentUserId } from "@/lib/supabase/server";
import { demoModeAvailable } from "@/lib/demo-mode";
import { LoginForm } from "../login-form";
import { DemoButton } from "../demo-button";

export default async function EmailLoginPage() {
  // Already signed in (a guest included): go straight to the khata.
  if (await currentUserId()) redirect("/");
  const demo = await demoModeAvailable();
  return (
    <Screen>
      <Band
        title="Continue with email"
        subtitle="Sign in, or make a new account"
        left={<BackLink href="/login" icon={<ChevronLeft className="size-6" strokeWidth={2.2} />} />}
      />
      <main className="flex flex-1 flex-col gap-[18px] px-6 pt-1.5 pb-6">
        <LoginForm />
        <div className="mt-auto flex flex-col items-center gap-1">
          <span className="text-sm text-muted-ink">Just looking around?</span>
          {demo ? (
            <DemoButton />
          ) : (
            <p className="flex min-h-11 items-center gap-1.5 text-base font-bold text-faint-ink">
              Try with sample data <Soon />
            </p>
          )}
        </div>
      </main>
    </Screen>
  );
}
