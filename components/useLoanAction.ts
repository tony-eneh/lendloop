"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LoanStatus } from "@/convex/lib/constants";
import { errorMessage } from "@/lib/errors";

/** Runs a loan status change and exposes the busy/error state for the UI. */
export function useLoanAction() {
  const updateStatus = useMutation(api.loans.updateStatus);
  const [busyId, setBusyId] = useState<Id<"loans"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(loanId: Id<"loans">, status: LoanStatus) {
    setBusyId(loanId);
    setError(null);
    try {
      await updateStatus({ loanId, status });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return { run, busyId, error };
}
