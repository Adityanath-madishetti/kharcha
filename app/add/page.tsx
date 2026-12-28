import { AddFlow } from "@/components/kharcha/add-flow";
import { Screen } from "@/components/kharcha/ui";
import { todayIST } from "@/lib/dates";

export default async function AddPage({ searchParams }: PageProps<"/add">) {
  const { mode } = await searchParams;
  const today = todayIST();
  const label = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  return (
    <Screen>
      <AddFlow start={mode === "type" ? "type" : mode === "say" ? "say" : "choose"} today={today} todayLabel={label} />
    </Screen>
  );
}
