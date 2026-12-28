"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LANG_COOKIE, isUiLang } from "@/lib/i18n/languages";
import { backTo } from "@/lib/i18n/back";

// Saves the picked language on this device for a year and goes back to the
// screen the picker was opened from.
export async function setLanguage(form: FormData) {
  const lang = form.get("lang");
  const from = backTo(form.get("from"));
  if (isUiLang(lang)) {
    (await cookies()).set(LANG_COOKIE, lang, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  }
  redirect(from);
}
