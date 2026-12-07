import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Next.js 16 "proxy" (formerly middleware). Signed-out visitors are sent to sign in.
// This is a UX guard only: every Convex function re-checks identity and role.
const isProtectedRoute = createRouteMatcher(["/app(.*)", "/admin(.*)"]);

export default clerkMiddleware(async (auth, request) => {
  if (isProtectedRoute(request)) await auth.protect();
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
