import { BillCheck } from "@/components/kharcha/bill-check";
import { Screen } from "@/components/kharcha/ui";
import { todayIST } from "@/lib/dates";
import { currentUserId } from "@/lib/supabase/server";

// Check a monthly vendor bill against the delivery arrangement. Signed-out
// visitors are sent to /login by proxy.ts.
export default async function CheckPage() {
  const userId = (await currentUserId()) ?? "anon";
  return (
    <Screen>
      <BillCheck today={todayIST()} userId={userId} />
    </Screen>
  );
}
