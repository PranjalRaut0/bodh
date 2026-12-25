import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { GradualBlur } from "@/components/react-bits/gradual-blur";
import { signOut } from "@/modules/auth/actions";
import { getViewer } from "@/modules/auth/viewer";
import { NavSync } from "./nav-sync";

const memberNav = [
  ["/home", "Home"], ["/research", "Research"], ["/explore", "Explore"], ["/projects", "Projects"],
  ["/notifications", "Notifications"], ["/me", "Profile"],
] as const;

async function Unread() {
  const viewer = await getViewer();
  return viewer?.unread ? (
    <span className="ml-1 inline-block min-w-5 rounded-full bg-maroon px-1.5 text-center text-sm font-semibold text-paper">
      {viewer.unread > 99 ? "99+" : viewer.unread}<span className="sr-only"> unread</span>
    </span>
  ) : null;
}
const UnreadBadge = () => <Suspense fallback={null}><Unread /></Suspense>;

async function Session() {
  return <NavSync signedIn={Boolean(await getViewer())} />;
}
async function ModerationLink() {
  return (await getViewer())?.is_moderator ? <Link href="/moderation" className="px-4 py-2.5">Moderation</Link> : null;
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only z-30 bg-paper px-4 py-2 focus:not-sr-only focus:absolute">Skip to content</a>
      <Suspense fallback={null}><Session /></Suspense>
      <header className="border-b bg-ivory">
        <div className="wrap flex min-h-16 items-center justify-between gap-6">
          <Link href="/" className="title flex items-baseline gap-2 text-2xl text-navy no-underline">
            Bodh <span lang="sa" className="text-xl text-brown">बोध</span>
          </Link>
          <nav aria-label="Main" className="site-nav hidden gap-6 md:flex">
            {memberNav.map(([href, label]) => (
              <Link key={href} href={href} data-nav={href} prefetch={href === "/me" ? false : undefined}
                className={href === "/explore" ? "" : "member-only"}>
                {label}{href === "/notifications" ? <UnreadBadge /> : null}
              </Link>
            ))}
            <Link href="/#about" className="visitor-only">About</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/create" className="btn btn-solid member-only max-md:!hidden">Create</Link>
            <Link href="/sign-in" className="btn visitor-only">Sign in</Link>
            <details className="menu relative">
              <summary className="btn btn-quiet px-3" aria-label="Menu">
                <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true" stroke="currentColor" strokeWidth="1.6"><path d="M0 1h20M0 7h20M0 13h20" /></svg>
              </summary>
              <div className="absolute right-0 z-20 mt-2 grid w-56 border bg-paper py-2 shadow-[0_8px_24px_-12px_rgb(27_33_51/0.45)] [&_a]:no-underline [&_a:hover]:bg-ivory">
                <Link href="/explore" className="px-4 py-2.5 md:hidden">Explore</Link>
                <Link href="/#about" className="visitor-only px-4 py-2.5">About</Link>
                <Link href="/sign-up" className="visitor-only px-4 py-2.5">Join Bodh</Link>
                <Link href="/research" className="member-only px-4 py-2.5 md:hidden">Research</Link>
                <Link href="/projects" className="member-only px-4 py-2.5 md:hidden">Projects</Link>
                <Link href="/settings" className="member-only px-4 py-2.5">Edit profile</Link>
                <Suspense fallback={null}><ModerationLink /></Suspense>
                <form action={signOut} className="member-only">
                  <button className="w-full px-4 py-2.5 text-left hover:bg-ivory">Sign out</button>
                </form>
              </div>
            </details>
          </div>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="mt-16 border-t pt-6 pb-28 md:pb-8">
        <div className="wrap hint flex flex-wrap justify-between gap-x-8 gap-y-2">
          <p>Independent. Rooted in Nepal. No account needed to read.</p>
          <p>Comments on Bodh are community feedback, not peer review.</p>
        </div>
      </footer>
      <BottomBar />
    </>
  );
}

const bar = [
  ["/home", "Home", "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"],
  ["/explore", "Explore", "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21"],
  ["/create", "Create", "M12 4v16M4 12h16"],
  ["/notifications", "Alerts", "M6 17V10a6 6 0 0 1 12 0v7l2 2H4zM10 21h4"],
  ["/me", "Me", "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6"],
] as const;

function BottomBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 md:hidden">
      <GradualBlur height="1.5rem" className="bottom-full" />
      <nav aria-label="Quick" className="bottom-bar grid grid-cols-5 border-t bg-paper pb-[env(safe-area-inset-bottom)]">
        {bar.map(([href, label, path]) => (
          <Link key={href} href={href} data-nav={href} prefetch={href === "/me" ? false : undefined}
            className="relative grid min-h-14 place-items-center content-center gap-0.5 text-sm no-underline">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={path} /></svg>
            {label}
            {href === "/notifications" ? <span className="absolute top-1 left-1/2"><UnreadBadge /></span> : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
