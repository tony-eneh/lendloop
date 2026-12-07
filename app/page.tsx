import Link from "next/link";
import { Show, SignInButton } from "@clerk/nextjs";
import { PublicToolList } from "@/components/PublicToolList";

export default function LandingPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <header className="flex items-center justify-between">
        <span className="text-lg font-semibold tracking-tight">
          Lend<span className="text-brand-600">Loop</span>
        </span>
        <Show when="signed-in">
          <Link href="/app" className="text-sm font-medium text-brand-700 hover:underline">
            Open the board
          </Link>
        </Show>
      </header>

      <section className="py-16 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Borrow what you need.
          <br />
          Lend what you don&apos;t.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-stone-600">
          LendLoop is a tool-lending board for your neighborhood. List the drill you use twice a
          year, borrow a tent for the weekend, and let reminders take care of the returns.
        </p>
        <div className="mt-8">
          <Show when="signed-out">
            <SignInButton mode="modal" forceRedirectUrl="/app">
              <button className="rounded-md bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700">
                Sign in to lend or borrow
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <Link
              href="/app"
              className="rounded-md bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
            >
              Go to the board
            </Link>
          </Show>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-stone-500">
          Available now
        </h2>
        <PublicToolList />
      </section>
    </main>
  );
}
