import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Empty, Leaf, LeafList, LeafSkeleton, Seal, Section, Tabs, VisibilityMark } from "@/components/ui/pieces";
import { Toggle } from "@/components/ui/toggle";
import { accountTypes, profileLinks, roles } from "@/config/site";
import { must } from "@/lib/supabase/must";
import { memberDb } from "@/lib/supabase/server";
import { getViewer } from "@/modules/auth/viewer";
import { setFollow } from "@/modules/discovery/actions";
import { getPublicMember, loadMember, type MemberPage } from "@/modules/members/queries";

const tabs = {
  overview: "Overview", research: "Research", ideas: "Ideas", contributions: "Contributions",
  affiliations: "Affiliations", collaborations: "Collaborations",
};
type Props = PageProps<"/members/[handle]/[[...tab]]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  return { title: (await getPublicMember(handle))?.profile.name ?? "Member" };
}

export default function Page(props: Props) {
  return (
    <main id="main" className="wrap py-8 md:py-12">
      <Suspense fallback={<LeafSkeleton />}><Member {...props} /></Suspense>
    </main>
  );
}

async function Member({ params }: Props) {
  const { handle, tab: [tab = "overview"] = [] } = await params;
  const shown = await getPublicMember(handle);
  if (!shown || !Object.hasOwn(tabs, tab)) notFound();
  const { profile, affiliations } = shown;
  return (
    <>
      <header className="mb-6 flex flex-wrap items-start gap-5">
        <Seal name={profile.name} size="size-20 text-4xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[2rem] [overflow-wrap:anywhere] md:text-[2.5rem]">{profile.name}</h1>
          <p>{accountTypes[profile.account_type]} <span className="text-brown">@{profile.handle}</span></p>
          {affiliations[0] ? <p className="hint">{affiliations[0].organisation} (unverified)</p> : null}
        </div>
        <Suspense fallback={null}><Actions id={profile.id} /></Suspense>
      </header>
      {/* Six tabs wrap on a phone, so the open one is never scrolled out of sight. */}
      <div className="[&_.tabs]:flex-wrap [&_.tabs]:gap-y-0">
        <Tabs label="Profile" base={`/members/${handle}`} tabs={tabs} current={tab} />
      </div>
      <div className="mt-7">
        <Suspense fallback={<Panel tab={tab} member={shown} />}><OwnPanel tab={tab} member={shown} /></Suspense>
      </div>
    </>
  );
}

async function Actions({ id }: { id: string }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  if (viewer.id === id) return <Link href="/settings" className="btn">Edit profile</Link>;
  const data = must(await (await memberDb()).from("follows").select("value").eq("kind", "member").eq("value", id).maybeSingle());
  return <Toggle action={setFollow.bind(null, "member", id)} pressed={Boolean(data)} on="Following" off="Follow" className="btn" />;
}

/** The member sees their own hidden fields; everyone else gets the shared public copy. */
async function OwnPanel({ tab, member }: { tab: string; member: MemberPage }) {
  const viewer = await getViewer();
  const own = viewer?.id === member.profile.id ? await loadMember(await memberDb(), member.profile.handle) : null;
  return <Panel tab={tab} member={own ?? member} own={Boolean(own)} />;
}

type Item = MemberPage["work"][number];

/** Only the owner is shown anything that is not public here, so say which items others cannot see. */
const Reach = ({ item, own }: { item: Item; own: boolean }) =>
  own && item.visibility !== "public" ? <p className="mt-1.5"><VisibilityMark value={item.visibility} /></p> : null;

const Items = ({ items, empty, own }: { items: Item[]; empty: ReactNode; own: boolean }) =>
  items.length
    ? <LeafList>{items.map((c) => <Leaf key={c.id} item={c}><Reach item={c} own={own} /></Leaf>)}</LeafList>
    : <Empty>{empty}</Empty>;

function Panel({ tab, member, own = false }: { tab: string; member: MemberPage; own?: boolean }) {
  const { profile, work, collaborations, credited, affiliations } = member;
  const ideas = work.filter((c) => c.type === "idea");
  switch (tab) {
    case "ideas": return <Items items={ideas} own={own} empty="No shared ideas yet." />;
    case "research": return <Items items={work.filter((c) => c.type !== "idea")} own={own} empty="No shared proposals or resources yet." />;
    case "contributions":
      return credited.length ? (
        <LeafList>{credited.map((c) => (
          <Leaf key={c.id} item={c}>
            <p className="mt-1.5 [overflow-wrap:anywhere]">{[c.is_author ? "Author" : null, c.credit].filter(Boolean).join(": ")}</p>
            <Reach item={c} own={own} />
          </Leaf>
        ))}</LeafList>
      ) : <Empty>No recorded authorship or credit yet. Project leads add these to the contribution record.</Empty>;
    case "collaborations":
      return collaborations.length ? (
        <LeafList>{collaborations.map((c) => (
          <Leaf key={c.id} item={c}>{c.role ? <p className="mt-1.5">{roles[c.role]}</p> : null}<Reach item={c} own={own} /></Leaf>
        ))}</LeafList>
      ) : <Empty>No shared collaborations yet.</Empty>;
    case "affiliations":
      return affiliations.length ? (
        <ul className="border-t">{affiliations.map((a) => (
          <li key={a.id} className="border-b py-3">
            <span className="font-[550] [overflow-wrap:anywhere]">{a.organisation}</span>{a.role ? `, ${a.role}` : ""} <span className="hint">Unverified</span>
          </li>
        ))}</ul>
      ) : <Empty>No affiliations shown.</Empty>;
  }
  const links = Object.entries(profile.links ?? {});
  const chips = [...(profile.interests ?? []), ...(profile.skills ?? [])];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 md:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0">
        <Section title="About">
          {profile.bio ? <p className="prose-body">{profile.bio}</p>
            : <Empty action={own ? <Link href="/settings" className="btn btn-small">Write a short introduction</Link> : null}>
                {own ? "Tell people what you are curious about. No publications needed." : `${profile.name} has not written an introduction yet.`}
              </Empty>}
        </Section>
        {profile.current_work ? <Section title="Current work"><p className="[overflow-wrap:anywhere]">{profile.current_work}</p></Section> : null}
        <Section title="Ideas and questions"><Items items={ideas.slice(0, 5)} own={own} empty="Nothing shared yet." /></Section>
      </div>
      <aside>
        {chips.length ? (
          <Section title="Interests and skills">
            <ul className="flex flex-wrap gap-2">{[...new Set(chips)].map((c) => <li key={c} className="mark text-olive [overflow-wrap:anywhere]">{c}</li>)}</ul>
          </Section>
        ) : null}
        {links.length ? (
          <Section title="Links">
            <ul className="grid gap-1">{links.map(([key, url]) => (
              <li key={key}><a className="link" href={url} rel="nofollow noopener" target="_blank">{profileLinks[key as keyof typeof profileLinks] ?? key}</a></li>
            ))}</ul>
          </Section>
        ) : null}
        {own ? (
          <Section title="Who sees this?">
            <p className="hint mb-3">Your profile is public. You choose which personal fields show{profile.hidden_fields?.length ? `; ${profile.hidden_fields.length} hidden now` : ""}.</p>
            <Link href="/settings" className="btn btn-small">Privacy settings</Link>
          </Section>
        ) : null}
      </aside>
    </div>
  );
}
