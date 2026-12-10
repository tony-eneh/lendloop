"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { LoanCard } from "@/components/LoanCard";
import { Button, Empty, ErrorText, Loading, PageHeader } from "@/components/ui";
import { useLoanAction } from "@/components/useLoanAction";
import { Check, Undo2, X } from "lucide-react";
import { InboxArt } from "@/components/illustrations";

export default function IncomingRequestsPage() {
  const loans = useQuery(api.loans.incoming);
  const { run, busyId, error } = useLoanAction();

  return (
    <>
      <PageHeader title="Incoming requests" subtitle="Requests and loans for the tools you lend." />
      <ErrorText message={error} />
      {loans === undefined ? (
        <Loading />
      ) : loans.length === 0 ? (
        <Empty art={<InboxArt />} title="No requests for your tools yet">
          When a neighbor asks to borrow something you lend, it shows up here.
        </Empty>
      ) : (
        <div className="space-y-3">
          {loans.map((loan) => {
            const busy = busyId === loan._id;
            return (
              <LoanCard
                key={loan._id}
                loan={loan}
                counterpartLabel="by"
                actions={
                  loan.status === "requested" ? (
                    <>
                      <Button disabled={busy} onClick={() => run(loan._id, "approved")}>
                        <Check aria-hidden />
                        Approve
                      </Button>
                      <Button variant="secondary" disabled={busy} onClick={() => run(loan._id, "declined")}>
                        <X aria-hidden />
                        Decline
                      </Button>
                    </>
                  ) : loan.status === "approved" ? (
                    <Button variant="secondary" disabled={busy} onClick={() => run(loan._id, "returned")}>
                      <Undo2 aria-hidden />
                      Mark returned
                    </Button>
                  ) : null
                }
              />
            );
          })}
        </div>
      )}
    </>
  );
}
