import { PageTransition } from "@/components/motion";

/** Remounts on every client navigation, so each new page fades in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
