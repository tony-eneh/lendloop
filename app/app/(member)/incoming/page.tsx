"use client";

import { useQuery } from "convex/react";
import { Check, Undo2, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Empty, ErrorText, Loading, PageHeader } from "@/components/common";
import { InboxArt } from "@/components/illustrations";
import { LoanCard } from "@/components/LoanCard";
import { PresenceItem, PresenceList } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { useLoanAction } from "@/components/useLoanAction";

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
        <PresenceList className="space-y-3">
          {loans.map((loan) => {
            const busy = busyId === loan._id;
            return (
              <PresenceItem key={loan._id}>
                <LoanCard
                  loan={loan}
                  counterpartLabel="by"
                  actions={
                    loan.status === "requested" ? (
                      <>
                        <Button disabled={busy} onClick={() => run(loan._id, "approved")}>
                          <Check aria-hidden />
                          Approve
                        </Button>
                        <Button variant="outline" disabled={busy} onClick={() => run(loan._id, "declined")}>
                          <X aria-hidden />
                          Decline
                        </Button>
                      </>
                    ) : loan.status === "approved" ? (
                      <Button variant="outline" disabled={busy} onClick={() => run(loan._id, "returned")}>
                        <Undo2 aria-hidden />
                        Mark returned
                      </Button>
                    ) : null
                  }
                />
              </PresenceItem>
            );
          })}
        </PresenceList>
      )}
    </>
  );
}
