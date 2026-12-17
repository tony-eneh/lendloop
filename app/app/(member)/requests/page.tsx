"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Empty, ErrorText, Loading, PageHeader } from "@/components/common";
import { PlaneArt } from "@/components/illustrations";
import { LoanCard } from "@/components/LoanCard";
import { PresenceItem, PresenceList } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { useLoanAction } from "@/components/useLoanAction";

export default function MyRequestsPage() {
  const loans = useQuery(api.loans.myRequests);
  const { run, busyId, error } = useLoanAction();

  return (
    <>
      <PageHeader title="My requests" subtitle="Tools you asked to borrow." />
      <ErrorText message={error} />
      {loans === undefined ? (
        <Loading />
      ) : loans.length === 0 ? (
        <Empty art={<PlaneArt />} title="No requests yet">
          Find something you need on{" "}
          <Link href="/app" className="font-medium text-primary hover:underline">
            Browse
          </Link>{" "}
          and ask to borrow it.
        </Empty>
      ) : (
        <PresenceList className="space-y-3">
          {loans.map((loan) => (
            <PresenceItem key={loan._id}>
              <LoanCard
                loan={loan}
                counterpartLabel="from"
                actions={
                  loan.status === "requested" && (
                    <Button variant="outline" disabled={busyId === loan._id} onClick={() => run(loan._id, "cancelled")}>
                      <X aria-hidden />
                      Cancel request
                    </Button>
                  )
                }
              />
            </PresenceItem>
          ))}
        </PresenceList>
      )}
    </>
  );
}
