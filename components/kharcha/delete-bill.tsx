"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { deleteReceipt } from "@/app/actions";
import { btn, inr } from "./ui";

export function DeleteBill({ id, total }: { id: string; total: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button type="button" className={`${btn.danger} mt-auto w-full`}>
          <Trash2 className="size-5" />
          Delete this bill
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-[18px] border-2 border-ink bg-white shadow-[0_6px_0_#ffc21a] ring-0">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl font-extrabold">Delete this bill?</AlertDialogTitle>
          <AlertDialogDescription className="text-base text-muted-ink">
            {inr(total)} goes back into what&apos;s left this month. This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel className="h-12 rounded-[14px] border-2 border-ink text-base font-bold">Keep it</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await deleteReceipt(id);
                if (!res.ok) return setError(res.error);
                router.push("/");
                router.refresh();
              });
            }}
            className="h-12 rounded-[14px] bg-danger text-base font-extrabold text-white hover:bg-danger/90"
          >
            {pending ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
