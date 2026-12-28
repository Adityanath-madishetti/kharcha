"use client";

import type { ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import { forgetLocalData } from "@/lib/local-data";

// Sign out (or leave sample data), clearing what this browser kept for the account first.
export function SignOutForm({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <form action={signOut} onSubmit={forgetLocalData} className={className}>
      {children}
    </form>
  );
}
