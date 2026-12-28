import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, isUiLang, type UiLang } from "./languages";

// The language picked on this device (English only when none).
export async function currentLang(): Promise<UiLang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isUiLang(v) ? v : "en-IN";
}
