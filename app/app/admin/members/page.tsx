"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { MoreHorizontal, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { DataTable, Pager, SearchFilter, SelectFilter, type Column } from "@/components/admin/DataTable";
import { useCursorPages, useDebouncedText, useUrlFilters } from "@/components/admin/table-state";
import { ToneBadge, TrustedBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { errorMessage } from "@/lib/errors";

type Member = FunctionReturnType<typeof api.admin.members>["page"][number];

export default function AdminMembersPage() {
  const [f, setF] = useUrlFilters(["q", "role", "trusted", "size"] as const);
  const [search, setSearch] = useDebouncedText(f.q, (q) => setF({ q }));
  const pageSize = Number(f.size) || 10;
  const table = useCursorPages(
    api.admin.members,
    {
      search: f.q || undefined,
      role: (f.role || undefined) as "admin" | "user" | undefined,
      trusted: f.trusted ? f.trusted === "yes" : undefined,
    },
    pageSize,
  );
  const setTrusted = useMutation(api.admin.setTrustedLender);

  async function toggleTrusted(member: Member) {
    try {
      await setTrusted({ userId: member._id, trusted: !member.trustedLender });
      toast.success(member.trustedLender ? `${member.name} is no longer a Trusted Lender` : `${member.name} is now a Trusted Lender`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const columns: Column<Member>[] = [
    {
      header: "Member",
      className: "min-w-56",
      cell: (m) => (
        <div>
          <p className="font-medium">{m.name}</p>
          <p className="text-xs text-muted-foreground">{m.email || "no email on file"}</p>
        </div>
      ),
    },
    {
      header: "Role",
      cell: (m) => <ToneBadge tone={m.role === "admin" ? "blue" : "gray"}>{m.role}</ToneBadge>,
    },
    { header: "Trust", className: "min-w-36", cell: (m) => (m.trustedLender ? <TrustedBadge /> : <span className="text-muted-foreground">-</span>) },
    {
      header: "Joined",
      className: "whitespace-nowrap text-muted-foreground",
      cell: (m) => new Date(m._creationTime).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }),
    },
    {
      header: "Actions",
      className: "w-12 text-right",
      cell: (m) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Actions for ${m.name}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{m.name}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => toggleTrusted(m)}>
              {m.trustedLender ? <ShieldOff /> : <ShieldCheck />}
              {m.trustedLender ? "Remove Trusted Lender" : "Mark as Trusted Lender"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={table.rows}
      loading={table.loading}
      firstLoad={table.firstLoad}
      empty="No members match these filters."
      filters={
        <>
          <SearchFilter id="member-search" value={search} onChange={setSearch} placeholder="Search name or email" />
          <SelectFilter
            label="Role"
            value={f.role}
            onChange={(role) => setF({ role })}
            options={[
              { value: "admin", label: "Admin" },
              { value: "user", label: "User" },
            ]}
          />
          <SelectFilter
            label="Trust"
            value={f.trusted}
            onChange={(trusted) => setF({ trusted })}
            options={[
              { value: "yes", label: "Trusted" },
              { value: "no", label: "Not trusted" },
            ]}
          />
        </>
      }
      pager={
        <Pager
          {...table}
          rowCount={table.rows.length}
          onPrev={table.prev}
          onNext={table.next}
          onPageSize={(n) => setF({ size: String(n) })}
        />
      }
    />
  );
}
