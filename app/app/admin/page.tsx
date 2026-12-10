"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Activity } from "@/components/LoanCard";
import { Badge, Button, Card, Empty, ErrorText, Loading, PageHeader, StatusBadge } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import { LoopArt } from "@/components/illustrations";
import { activityLabel, categoryLabel, formatRange, timeAgo } from "@/lib/format";

// Visible only to admins in the nav. The real check is requireAdmin in convex/admin.ts:
// a non-admin opening this URL gets "Admins only." errors and no data.
export default function AdminPage() {
  const me = useQuery(api.users.me);
  if (me === undefined) return <Loading />;
  if (me?.role !== "admin") return <Empty>This page is for admins.</Empty>;

  return (
    <>
      <PageHeader title="Admin" subtitle="Moderate listings, review loans and trust lenders." />
      <div className="space-y-10">
        <Users />
        <Listings />
        <Loans />
        <AutomationLog />
      </div>
    </>
  );
}

function useAdminAction() {
  const [error, setError] = useState<string | null>(null);
  async function attempt(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  return { error, attempt };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
      {children}
    </section>
  );
}

function Users() {
  const users = useQuery(api.admin.listUsers);
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const { error, attempt } = useAdminAction();
  if (users === undefined) return <Loading />;

  return (
    <Section title="Members">
      <ErrorText message={error} />
      <Card className="divide-y divide-stone-100 p-0">
        {users.map((user) => (
          <div key={user._id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <div>
              <span className="font-medium">{user.name}</span>{" "}
              <span className="text-stone-500">{user.email}</span>{" "}
              {user.role === "admin" && <Badge tone="blue">admin</Badge>}{" "}
              {user.trustedLender && <Badge tone="green">Trusted Lender</Badge>}
            </div>
            <Button
              variant="secondary"
              onClick={() => attempt(() => setTrusted({ userId: user._id, trusted: !user.trustedLender }))}
            >
              {user.trustedLender ? <ShieldOff aria-hidden /> : <ShieldCheck aria-hidden />}
              {user.trustedLender ? "Remove trusted" : "Mark trusted"}
            </Button>
          </div>
        ))}
      </Card>
    </Section>
  );
}

function Listings() {
  const tools = useQuery(api.tools.list, {});
  const removeTool = useMutation(api.admin.removeTool);
  const { error, attempt } = useAdminAction();
  if (tools === undefined) return <Loading />;

  const onRemove = (toolId: Id<"tools">, name: string) => {
    if (confirm(`Remove "${name}" from LendLoop?`)) attempt(() => removeTool({ toolId }));
  };

  return (
    <Section title="All listings">
      <ErrorText message={error} />
      {tools.length === 0 ? (
        <Empty>No listings.</Empty>
      ) : (
        <Card className="divide-y divide-stone-100 p-0">
          {tools.map((tool) => (
            <div key={tool._id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <div>
                <span className="font-medium">{tool.name}</span>{" "}
                <span className="text-stone-500">
                  {categoryLabel(tool.category)} · lent by {tool.ownerFirstName}
                </span>
              </div>
              <Button variant="danger" onClick={() => onRemove(tool._id, tool.name)}>
                <Trash2 aria-hidden />
                Remove
              </Button>
            </div>
          ))}
        </Card>
      )}
    </Section>
  );
}

function Loans() {
  const loans = useQuery(api.admin.listLoans);
  if (loans === undefined) return <Loading />;
  return (
    <Section title="All loans">
      {loans.length === 0 ? (
        <Empty art={<LoopArt />}>No loans yet.</Empty>
      ) : (
        <div className="space-y-2">
          {loans.map((loan) => (
            <Card key={loan._id}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{loan.toolName}</span>
                <StatusBadge status={loan.status} />
                {loan.isOverdue && <Badge tone="red">overdue</Badge>}
                <span className="text-stone-500">
                  {formatRange(loan.startDate, loan.endDate)} · {loan.lenderName} to {loan.borrowerName}
                </span>
              </div>
              <Activity items={loan.activity} />
            </Card>
          ))}
        </div>
      )}
    </Section>
  );
}

function AutomationLog() {
  const events = useQuery(api.admin.recentAutomation);
  if (events === undefined) return <Loading />;
  return (
    <Section title="Automation activity">
      {events.length === 0 ? (
        <Empty art={<LoopArt />}>No automation runs recorded yet.</Empty>
      ) : (
        <Card className="divide-y divide-stone-100 p-0 text-sm">
          {events.map((event) => (
            <div key={event._id} className="flex items-start justify-between gap-3 px-4 py-2">
              <div>
                <Badge tone={event.status === "sent" ? "green" : "red"}>
                  {activityLabel(event.kind, event.status)}
                </Badge>{" "}
                <span className="text-stone-600">{event.detail}</span>
              </div>
              <span className="shrink-0 text-xs text-stone-500">{timeAgo(event.createdAt)}</span>
            </div>
          ))}
        </Card>
      )}
    </Section>
  );
}
