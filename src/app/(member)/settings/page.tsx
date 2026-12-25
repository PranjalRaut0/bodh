import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { Main, PageTitle, FormSkeleton, Section } from "@/components/ui/pieces";
import { Weave } from "@/components/weave";
import { accountTypes, personalFields, profileLinks } from "@/config/site";
import { memberDb } from "@/lib/supabase/server";
import { requireViewer } from "@/modules/auth/viewer";
import { addAffiliation, removeAffiliation, saveProfile } from "@/modules/members/actions";
import { loadMember } from "@/modules/members/queries";

export const metadata: Metadata = { title: "Edit profile" };

export default function Settings() {
  return (
    <Main side={<Weave seed="profile" type="resource" cell={9} className="h-full" />}>
      <PageTitle>Edit profile</PageTitle>
      <Suspense fallback={<FormSkeleton />}><Form /></Suspense>
    </Main>
  );
}

async function Form() {
  const viewer = await requireViewer();
  const member = await loadMember(await memberDb(), viewer.handle);
  if (!member) return null;
  const { profile, affiliations } = member;
  const hidden = profile.hidden_fields ?? [];
  return (
    <>
      <ActionForm action={saveProfile} className="grid gap-5">
        <div className="grid gap-5 md:grid-cols-2">
          <label><span className="label">Name</span><input className="input" name="name" defaultValue={profile.name} maxLength={80} required /></label>
          <label><span className="label">Handle</span><input className="input" name="handle" defaultValue={profile.handle} maxLength={30} required /></label>
        </div>
        <fieldset>
          <legend className="label">I am a</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(accountTypes).map(([value, label]) => (
              <label key={value} className="chip"><input type="radio" name="account_type" value={value} defaultChecked={value === profile.account_type} />{label}</label>
            ))}
          </div>
        </fieldset>
        <label><span className="label">Current work</span><input className="input" name="current_work" defaultValue={profile.current_work} maxLength={200} placeholder="What you are looking into now" /></label>
        <label><span className="label">About</span><textarea className="input" name="bio" defaultValue={profile.bio} maxLength={2000} rows={4} /></label>
        <div className="grid gap-5 md:grid-cols-2">
          <label><span className="label">Interests</span><input className="input" name="interests" defaultValue={profile.interests?.join(", ")} placeholder="Health, Language" /></label>
          <label><span className="label">Skills</span><input className="input" name="skills" defaultValue={profile.skills?.join(", ")} placeholder="Survey design, Python" /></label>
        </div>
        <p className="hint -mt-3">Separate each with a comma.</p>
        <div className="grid gap-5 md:grid-cols-2">
          {Object.entries(profileLinks).map(([key, label]) => (
            <label key={key}><span className="label">{label}</span><input className="input" name={`link_${key}`} inputMode="url" defaultValue={profile.links?.[key]} /></label>
          ))}
        </div>
        <fieldset>
          <legend className="label">Shown on your public profile</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(personalFields).map(([key, label]) => (
              <label key={key} className="chip"><input type="checkbox" name="show" value={key} defaultChecked={!hidden.includes(key)} />{label}</label>
            ))}
          </div>
          <p className="hint mt-2">Your name, handle and account type are always visible. Anything switched off here is visible to you only.</p>
        </fieldset>
        <div><Button>Save profile</Button></div>
      </ActionForm>

      <Section title="Affiliations">
        <p className="hint mb-3">Shown as unverified. Bodh does not check them.</p>
        <ul className="rows">
          {affiliations.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-4 py-3">
              <span className="min-w-0 [overflow-wrap:anywhere]">{a.organisation}{a.role ? `, ${a.role}` : ""}</span>
              <ActionForm action={removeAffiliation.bind(null, a.id, profile.handle)} className="flex flex-wrap items-center justify-end gap-3">
                <Button variant="outline" size="sm" aria-label={`Remove ${a.organisation}`}>Remove</Button>
              </ActionForm>
            </li>
          ))}
        </ul>
        <ActionForm action={addAffiliation} reset className="mt-4 grid items-end gap-3 md:grid-cols-[2fr_1fr_auto]">
          <input type="hidden" name="handle" value={profile.handle} />
          <label><span className="label">Organisation</span><input className="input" name="organisation" maxLength={160} required /></label>
          <label><span className="label">Role</span><input className="input" name="role" maxLength={120} /></label>
          <Button variant="outline">Add</Button>
        </ActionForm>
      </Section>
    </>
  );
}
