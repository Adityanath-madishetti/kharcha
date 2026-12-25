"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { btn } from "@/components/kharcha/ui";
import { signIn, signUp, type AuthState } from "./actions";

const field =
  "flex h-[54px] items-center rounded-xl border-2 border-ink bg-white pr-1.5 pl-3.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-teal";
const input = "min-w-0 flex-1 border-0 bg-transparent text-[17px] font-semibold text-ink outline-none placeholder:text-pale";

export function LoginForm() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [show, setShow] = useState(false);
  const [inState, inAction, inPending] = useActionState<AuthState, FormData>(signIn, {});
  const [upState, upAction, upPending] = useActionState<AuthState, FormData>(signUp, {});
  const state = mode === "in" ? inState : upState;
  const pending = inPending || upPending;

  return (
    <form action={mode === "in" ? inAction : upAction} className="flex flex-col gap-[18px]">
      <div role="group" aria-label="Sign in or create account" className="grid grid-cols-2 rounded-[14px] bg-sand p-1">
        {(["in", "up"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`h-[46px] rounded-[10px] text-base ${
              mode === m
                ? "bg-white font-extrabold text-plum shadow-[0_1px_0_#d9c3a8]"
                : "font-bold text-muted-ink"
            }`}
          >
            {m === "in" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="em" className="text-sm font-bold">Email</label>
        <div className={field}>
          <input id="em" name="email" type="email" autoComplete="email" required placeholder="you@example.com" className={input} />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="pw" className="text-sm font-bold">Password</label>
        <div className={field}>
          <input
            id="pw"
            name="password"
            type={show ? "text" : "password"}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            required
            minLength={mode === "up" ? 8 : undefined}
            placeholder={mode === "in" ? "Your password" : "Pick a password"}
            aria-describedby="pw-hint"
            className={input}
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "Hide password" : "Show password"}
            className="flex size-11 items-center justify-center text-muted-ink"
          >
            {show ? <EyeOff className="size-[22px]" /> : <Eye className="size-[22px]" />}
          </button>
        </div>
        <span id="pw-hint" className="text-[13px] text-muted-ink">At least 8 characters</span>
      </div>

      {state.error && (
        <p role="alert" className="rounded-xl border-[1.5px] border-danger/40 bg-danger/5 p-3 text-[15px] font-medium text-danger">
          {state.error}
        </p>
      )}
      {state.notice && (
        <p role="status" className="rounded-xl bg-mint p-3 text-[15px] font-medium text-mint-ink">
          {state.notice}
        </p>
      )}

      <button type="submit" disabled={pending} className={btn.primary}>
        {pending ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}
