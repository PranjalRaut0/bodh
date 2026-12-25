import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="wrap py-16">
      <h1 className="text-[2.25rem]">This page is not here</h1>
      <p className="mt-3 max-w-[52ch]">It may have been removed, or it is private and you are not on its list of collaborators.</p>
      <p className="mt-6 flex gap-3"><Link className="btn btn-solid" href="/explore">Explore</Link><Link className="btn visitor-only" href="/sign-in">Sign in</Link></p>
    </main>
  );
}
