import { Activity, Gauge, Handshake, Users, Wrench } from "lucide-react";

export const ADMIN_NAV = [
  { href: "/app/admin", label: "Overview", Icon: Gauge },
  { href: "/app/admin/members", label: "Members", Icon: Users },
  { href: "/app/admin/listings", label: "Listings", Icon: Wrench },
  { href: "/app/admin/loans", label: "Loans", Icon: Handshake },
  { href: "/app/admin/automation", label: "Automation", Icon: Activity },
];
