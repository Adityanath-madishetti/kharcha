"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CircleHelp, Globe, LogOut, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SignOutForm } from "./sign-out-form";
import { LANG_INFO } from "@/lib/i18n/languages";
import { LangChip } from "./lang-chip";
import { T, useLang } from "./lang";

const item = "flex min-h-[54px] cursor-pointer items-center gap-3 rounded-none px-3.5 text-base font-bold text-ink focus:bg-cream";

export function AccountMenu({
  email,
  name,
  provider,
  initials,
  guest = false,
}: {
  email: string;
  name: string;
  provider: string;
  initials: string;
  guest?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const lang = useLang();
  const path = usePathname();
  return (
    <div className="flex flex-none items-center gap-2">
    <LangChip />
    {open && <div aria-hidden="true" className="fixed inset-0 z-40 bg-ink/45" />}
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        aria-label="Profile and settings"
        className="size-11 flex-none rounded-full border-2 border-marigold bg-transparent font-extrabold text-marigold data-[state=open]:bg-marigold data-[state=open]:text-plum"
      >
        {initials}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="w-[290px] overflow-hidden rounded-[18px] border-2 border-ink bg-white p-0 shadow-[0_6px_0_#ffc21a] ring-0"
      >
        <div className="flex items-center gap-3 border-b-[1.5px] border-dashed border-line bg-cream p-3.5">
          <span aria-hidden="true" className="flex size-11 flex-none items-center justify-center rounded-full bg-plum font-extrabold text-marigold">
            {initials}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-base font-extrabold">{guest ? "Guest" : name || email}</span>
            <span className="truncate text-[13px] text-muted-ink">
              {guest ? "Exploring sample data" : provider === "google" ? "Signed in with Google" : "Signed in with email"}
              {!guest && name ? ` · ${email}` : ""}
            </span>
          </span>
        </div>
        <div className="py-1">
          <DropdownMenuItem asChild className={item}>
            <Link href={`/language?from=${encodeURIComponent(path || "/")}`} className="no-underline">
              <Globe className="size-[22px]" />
              <span className="flex flex-col">
                <span><T inline>Language</T></span>
                <span className="text-[13px] font-medium text-muted-ink">
                  {lang === "en-IN" ? "English only" : `English and ${LANG_INFO[lang].name}`}
                </span>
              </span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className={item}>
            <Link href="/knows" className="no-underline"><UserRound className="size-[22px]" />What Kharcha knows</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className={item}>
            <Link href="/spending" className="no-underline"><BookOpen className="size-[22px]" />All spending</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className={item}>
            <Link href="/help" className="no-underline"><CircleHelp className="size-[22px]" />Help: how Kharcha works</Link>
          </DropdownMenuItem>
        </div>
        <DropdownMenuSeparator className="m-0 border-t-[1.5px] border-dashed border-line bg-transparent" />
        <SignOutForm className="py-1">
          <DropdownMenuItem asChild className={`${item} w-full text-danger focus:text-danger`}>
            <button type="submit"><LogOut className="size-[22px] text-danger" />{guest ? "Leave sample data" : "Sign out"}</button>
          </DropdownMenuItem>
        </SignOutForm>
      </DropdownMenuContent>
    </DropdownMenu>
    </div>
  );
}
