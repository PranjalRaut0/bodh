import { Bell, Compass, FlaskConical, FolderKanban, House, LogOut, Menu, Plus, Settings, ShieldAlert, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Mark } from "@/components/weave";
import { signOut } from "@/modules/auth/actions";
import { getViewer } from "@/modules/auth/viewer";
import { buttonVariants } from "./button";
import { NavSync } from "./nav-sync";

const memberNav = [
  ["/home", "Home", House], ["/research", "Research", FlaskConical], ["/explore", "Explore", Compass], ["/projects", "Projects", FolderKanban],
  ["/notifications", "Notifications", Bell], ["/me", "Profile", UserRound],
] as const;

async function Unread({ className }: { className: string }) {
  const viewer = await getViewer();
  return viewer?.unread ? (
    <span className={`min-w-5 bg-rani px-1.5 text-center text-xs leading-5 font-bold text-white tabular-nums ${className}`}>
      {viewer.unread > 99 ? "99+" : viewer.unread}<span className="sr-only"> unread</span>
    </span>
  ) : null;
}
const UnreadBadge = ({ className }: { className: string }) => <Suspense fallback={null}><Unread className={className} /></Suspense>;

async function Session() {
  return <NavSync signedIn={Boolean(await getViewer())} />;
}
async function ModerationLink({ rail = false }: { rail?: boolean }) {
  if (!(await getViewer())?.is_moderator) return null;
  return rail ? <RailLink href="/moderation" label="Moderation" icon={<ShieldAlert />} /> : <Link href="/moderation" className={menuItem}>Moderation</Link>;
}

const Brand = ({ className = "" }: { className?: string }) => (
  <Link href="/" className={`flex items-center gap-2.5 text-white no-underline ${className}`}>
    <Mark /><span className="display text-[1.375rem]">Bodh</span>
  </Link>
);

/** On narrower desktops the rail shows icons only; the name stays for screen readers and as a tooltip. */
const RailLink = ({ href, label, icon, badge }: { href: string; label: string; icon: ReactNode; badge?: ReactNode }) => (
  <Link href={href} data-nav={href} prefetch={href === "/me" ? false : undefined} title={label}
    className="rail-link max-[74.99rem]:justify-center max-[74.99rem]:px-0 [&>svg]:size-5 [&>svg]:shrink-0">
    {icon}<span className="max-[74.99rem]:sr-only">{label}</span>{badge}
  </Link>
);

function Rail() {
  return (
    <div className="member-only on-night fixed inset-y-0 left-0 z-20 hidden w-[var(--rail)] bg-night md:flex">
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-3 py-5">
        <Brand className="px-2.5 max-[74.99rem]:justify-center max-[74.99rem]:px-0 max-[74.99rem]:[&>span]:sr-only" />
        <Link href="/create" title="Create" className={buttonVariants({ variant: "marigold", className: "mt-7 max-[74.99rem]:px-0!" })}>
          <Plus /><span className="max-[74.99rem]:sr-only">Create</span>
        </Link>
        <nav aria-label="Main" className="mt-6 grid gap-1">
          {memberNav.map(([href, label, Icon]) => (
            <RailLink key={href} href={href} label={label} icon={<Icon />}
              badge={href === "/notifications" ? <UnreadBadge className="ml-auto max-[74.99rem]:absolute max-[74.99rem]:top-0.5 max-[74.99rem]:right-0.5" /> : null} />
          ))}
        </nav>
        <div className="mt-auto grid gap-1 pt-6">
          <Suspense fallback={null}><ModerationLink rail /></Suspense>
          <RailLink href="/settings" label="Edit profile" icon={<Settings />} />
          <form action={signOut}>
            <button title="Sign out" className="rail-link w-full max-[74.99rem]:justify-center max-[74.99rem]:px-0 [&>svg]:size-5">
              <LogOut /><span className="max-[74.99rem]:sr-only">Sign out</span>
            </button>
          </form>
        </div>
      </div>
      <span aria-hidden="true" className="selvedge-y shrink-0" />
    </div>
  );
}

const menuItem = "px-4 py-3 text-left font-semibold no-underline hover:bg-muted";

/** Visitors on every screen; members on phones only, where the rail has no room. */
function TopBar() {
  return (
    <header className="topbar on-night sticky top-0 z-20 bg-night text-white">
      <div className="wrap flex min-h-16 items-center gap-2">
        <Brand className="mr-auto" />
        <nav aria-label="Main" className="visitor-only mr-3 hidden items-center gap-1 md:flex">
          <Link href="/explore" data-nav="/explore" className="rail-link">Explore</Link>
          <Link href="/#about" className="rail-link">About</Link>
        </nav>
        <Link href="/sign-in" className={buttonVariants({ variant: "night", className: "visitor-only" })}>Sign in</Link>
        <Link href="/sign-up" className={buttonVariants({ variant: "marigold", className: "visitor-only max-md:hidden!" })}>Join Bodh</Link>
        <details className="menu relative md:hidden">
          <summary className={buttonVariants({ variant: "night", size: "icon" })} aria-label="Menu"><Menu /></summary>
          <div className="absolute right-0 z-20 mt-2 grid w-60 border border-foreground bg-popover text-foreground">
            <span aria-hidden="true" className="selvedge mb-1" />
            <Link href="/explore" className={menuItem}>Explore</Link>
            <Link href="/#about" className={`visitor-only ${menuItem}`}>About</Link>
            <Link href="/sign-up" className={`visitor-only ${menuItem}`}>Join Bodh</Link>
            <Link href="/research" className={`member-only ${menuItem}`}>Research</Link>
            <Link href="/projects" className={`member-only ${menuItem}`}>Projects</Link>
            <Link href="/settings" className={`member-only ${menuItem}`}>Edit profile</Link>
            <Suspense fallback={null}><ModerationLink /></Suspense>
            <form action={signOut} className="member-only"><button className={`w-full ${menuItem}`}>Sign out</button></form>
          </div>
        </details>
      </div>
      <span aria-hidden="true" className="selvedge block" />
    </header>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only z-30 bg-marigold px-4 py-2 font-semibold text-night focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <Suspense fallback={null}><Session /></Suspense>
      <Rail />
      <TopBar />
      <div className="beside-rail flex flex-1 flex-col">
        <div className="flex-1">{children}</div>
        <Footer />
      </div>
      <BottomBar />
    </>
  );
}

function Footer() {
  return (
    <footer className="mt-20 max-md:pb-20">
      <div className="visitor-only on-night bg-night text-white">
        <span aria-hidden="true" className="selvedge block" />
        <div className="wrap grid gap-10 py-14 md:grid-cols-[1fr_auto] md:py-20">
          <div>
            <p lang="sa" className="display text-[clamp(1.75rem,5.4vw,4rem)] text-marigold">विद्याधनं सर्वधनप्रधानम्</p>
            <p className="mt-3 max-w-[44ch] text-night-text">Knowledge is the greatest wealth: it grows when it is shared. Bodh is independent and rooted in Nepal.</p>
          </div>
          <nav aria-label="Footer" className="grid content-start gap-2 font-semibold md:text-right">
            <Link className="no-underline hover:underline" href="/explore">Explore research</Link>
            <Link className="no-underline hover:underline" href="/#about">How it works</Link>
            <Link className="no-underline hover:underline" href="/sign-up">Join Bodh</Link>
            <Link className="no-underline hover:underline" href="/sign-in">Sign in</Link>
          </nav>
          <p className="text-[0.9375rem] text-night-text md:col-span-2">Comments on Bodh are community feedback, not peer review.</p>
        </div>
      </div>
      <div className="member-only wrap hint border-t py-6"><p>Comments on Bodh are community feedback, not peer review.</p></div>
    </footer>
  );
}

const bar = [["/home", "Home", House], ["/explore", "Explore", Compass], ["/create", "Create", Plus], ["/notifications", "Alerts", Bell], ["/me", "Me", UserRound]] as const;

function BottomBar() {
  return (
    <nav aria-label="Quick" className="bottom-bar on-night fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 bg-night pb-[env(safe-area-inset-bottom)] text-night-text md:hidden">
      {bar.map(([href, label, Icon]) => (
        <Link key={href} href={href} data-nav={href} prefetch={href === "/me" ? false : undefined}
          className="relative grid min-h-15 place-items-center content-center gap-1 text-[0.8125rem] leading-none font-semibold no-underline">
          {href === "/create" ? <span className="grid size-6 place-items-center bg-marigold text-night"><Icon className="size-4.5" strokeWidth={2.5} /></span> : <Icon className="size-5.5" />}
          {label}
          {href === "/notifications" ? <UnreadBadge className="absolute top-1.5 left-[calc(50%+0.4rem)]" /> : null}
        </Link>
      ))}
    </nav>
  );
}
