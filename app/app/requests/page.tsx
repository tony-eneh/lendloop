"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { LoanCard } from "@/components/LoanCard";
import { Button, Empty, ErrorText, Loading, PageHeader } from "@/components/ui";
import { useLoanAction } from "@/components/useLoanAction";
import { X } from "lucide-react";
import Link from "next/link";
import { PlaneArt } from "@/components/illustrations";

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
          <Link href="/app" className="font-medium text-brand-700 hover:underline">
            Browse
          </Link>{" "}
          and ask to borrow it.
        </Empty>
      ) : (
        <div className="space-y-3">
          {loans.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              counterpartLabel="from"
              actions={
                loan.status === "requested" && (
                  <Button
                    variant="secondary"
                    disabled={busyId === loan._id}
                    onClick={() => run(loan._id, "cancelled")}
                  >
                    <X aria-hidden />
                    Cancel request
                  </Button>
                )
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
