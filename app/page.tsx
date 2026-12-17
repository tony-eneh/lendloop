import Link from "next/link";
import { Show, SignInButton } from "@clerk/nextjs";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Reveal } from "@/components/motion";
import { PublicToolList } from "@/components/PublicToolList";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-16">
      <header className="flex items-center justify-between">
        <Logo className="text-lg" />
        <Show when="signed-in">
          <Button asChild variant="ghost">
            <Link href="/app">Open the board</Link>
          </Button>
        </Show>
      </header>

      <section className="py-12 text-center sm:py-16">
        <h1 className="hero-rise text-3xl font-bold tracking-tight text-balance sm:text-5xl">
          Borrow what you need.
          <br />
          Lend what you don&apos;t.
        </h1>
        <p
          className="hero-rise mx-auto mt-4 max-w-xl text-pretty text-muted-foreground"
          style={{ "--rise-step": 1 } as React.CSSProperties}
        >
          LendLoop is a tool-lending board for your neighborhood. List the drill you use twice a year, borrow a tent
          for the weekend, and let reminders take care of the returns.
        </p>
        <div className="hero-rise mt-8" style={{ "--rise-step": 2 } as React.CSSProperties}>
          <Show when="signed-out">
            <SignInButton mode="modal" forceRedirectUrl="/app">
              <Button size="lg" className="h-11 px-5 text-base">
                Sign in to lend or borrow
                <ArrowRight aria-hidden />
              </Button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <Button asChild size="lg" className="h-11 px-5 text-base">
              <Link href="/app">
                Go to the board
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </Show>
        </div>
      </section>

      <section>
        <Reveal>
          <h2 className="mb-4 text-sm font-semibold tracking-wide text-muted-foreground uppercase">Available now</h2>
        </Reveal>
        <PublicToolList />
      </section>
    </main>
  );
}
