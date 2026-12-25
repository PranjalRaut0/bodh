"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LatticeLoader } from "@/components/react-bits/lattice-loader";
import { fields, resourceKinds, statuses, upload, visibilities, type ContributionType, type Status, type Visibility } from "@/config/site";
import { MemberPicker } from "@/modules/members/member-picker";
import { publishContribution, saveContribution } from "./actions";
import { checkFiles, uploadFiles } from "./upload";

export type FormValues = {
  id: string; title: string; body: string; question: string; objective: string; details: Record<string, string>; refs: string[];
  fields: string[]; tags: string[]; seeking: string; status: Status; visibility: Visibility; published: boolean;
  canManage: boolean; isCreator: boolean; href: string;
};

const Area = ({ name, label, hint, value, rows = 3, max }: { name: string; label: string; hint?: string; value?: string; rows?: number; max?: number }) => (
  <label>
    <span className="label">{label}</span>
    <textarea className="input" name={name} rows={rows} defaultValue={value} placeholder={hint} maxLength={max} />
  </label>
);

const titleHint = { idea: "Your question in one line", proposal: "What the study would find out", resource: "Name the resource", project: "Name the project" };

export function ContributionForm({ type, value }: { type: ContributionType; value?: FormValues }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  // Set after the first save, so a failed upload or publish does not create a second draft.
  const [id, setId] = useState(value?.id);
  const manage = value ? value.canManage : true;

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const publish = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "publish";
    const data = new FormData(form);
    const files = data.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    data.delete("files");
    if (id) data.set("id", id);
    const visibility = String(data.get("visibility"));
    const problem = checkFiles(files)
      ?? (publish && visibility === "private" ? "To publish, choose Collaborators or Public. Private work stays a draft." : undefined);
    if (problem) return setError(problem);

    setError(undefined);
    start(async () => {
      const saved = await saveContribution(data);
      if ("error" in saved) return setError(saved.error);
      setId(saved.id);
      const failed = await uploadFiles(saved.id, files);
      if (failed) return setError(`Your text is saved. ${failed}`);
      const input = form.elements.namedItem("files") as HTMLInputElement | null;
      if (input) input.value = "";
      if (publish) {
        const result = await publishContribution(saved.id, visibility);
        if (result?.error) return setError(`Your draft is saved. ${result.error}`);
      }
      if (saved.warning) window.alert(saved.warning);
      router.push(saved.href);
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-6" aria-busy={pending}>
      <input type="hidden" name="type" value={type} />
      {manage ? <input type="hidden" name="can_manage" value="1" /> : null}
      <label>
        <span className="label">Title</span>
        <input className="input title text-[1.375rem]!" name="title" defaultValue={value?.title} maxLength={200} required placeholder={titleHint[type]} />
      </label>

      {type === "project"
        ? <Area name="objective" label="Objective" hint="What the team is trying to do or find out" value={value?.objective} max={5000} />
        : type === "resource" ? null
        : <Area name="question" label="Research question" value={value?.question} rows={2} max={2000} />}
      <Area name="body" label="Description" value={value?.body} rows={6} max={50000}
        hint={type === "idea" ? "What made you wonder, what you know so far, and what you would like feedback on" : undefined} />

      {type === "proposal" ? (
        <>
          <Area name="objectives" label="Objectives" value={value?.details.objectives} />
          <Area name="method" label="Method" value={value?.details.method} />
          <Area name="plan" label="Plan" value={value?.details.plan} />
        </>
      ) : null}
      {type === "resource" ? (
        <>
          <fieldset>
            <legend className="label">Kind of resource</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(resourceKinds).map(([key, label], i) => (
                <label key={key} className="chip">
                  <input type="radio" name="resource_kind" value={key} defaultChecked={value ? value.details.resource_kind === key : i === 0} />{label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-6 md:grid-cols-2">
            <label><span className="label">Link</span><input className="input" name="link" inputMode="url" defaultValue={value?.details.link} placeholder="Or attach a file below" /></label>
            <label><span className="label">License</span><input className="input" name="license" defaultValue={value?.details.license} maxLength={120} placeholder="CC BY 4.0, MIT, ask first" /></label>
          </div>
        </>
      ) : null}

      <fieldset>
        <legend className="label">Research fields</legend>
        <div className="flex flex-wrap gap-2">
          {fields.map((f) => (
            <label key={f} className="chip"><input type="checkbox" name="fields" value={f} defaultChecked={value?.fields.includes(f)} />{f}</label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-6 md:grid-cols-2">
        <label><span className="label">Tags</span><input className="input" name="tags" defaultValue={value?.tags.join(", ")} placeholder="sensors, air-quality" /></label>
        <label><span className="label">Looking for</span><input className="input" name="seeking" defaultValue={value?.seeking} maxLength={160} placeholder="Someone who has worked in a clinic" /></label>
      </div>
      {type === "project" ? null : <Area name="refs" label="References" hint="One per line. Links are fine." value={value?.refs.join("\n")} rows={2} />}

      <label>
        <span className="label">Attach files</span>
        <input className="input file:mr-4 file:border-0 file:bg-transparent file:font-semibold file:text-navy" type="file" name="files" multiple accept={upload.accept} />
        <span className="hint">PDF, images, CSV, text or zip, up to 10 MB each.</span>
      </label>
      {manage ? (
        <div>
          <MemberPicker withRoles={type === "project"} label={type === "project" ? "Initial members" : undefined} />
          <p className="hint mt-1">Invitations go out once this is shared, not while it is a draft.</p>
        </div>
      ) : null}

      {value?.published ? (
        <fieldset>
          <legend className="label">Status</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(statuses).map(([key, label]) => (
              <label key={key} className="chip"><input type="radio" name="status" value={key} defaultChecked={value.status === key} />{label}</label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset disabled={!manage}>
        <legend className="label">Who can see it?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(visibilities).map(([key, { label, hint }]) => (
            <label key={key} className="chip flex-col items-start! justify-center py-2.5!">
              <input type="radio" name="visibility" value={key} defaultChecked={(value?.visibility ?? "private") === key}
                disabled={key === "private" && value?.published && !value.isCreator} />
              <span className="font-semibold">{label}</span><span className="text-[0.9375rem]">{hint}</span>
            </label>
          ))}
        </div>
        <p className="hint mt-2">
          {value?.published
            ? "Collaborators stay on the list whatever you choose, but cannot open private work. Making something public also shows its earlier versions and comments."
            : "A draft is visible to you only, whatever you choose here. The choice takes effect when you publish."}
        </p>
      </fieldset>
      {manage ? null : <input type="hidden" name="visibility" value={value?.visibility} />}

      <p role="alert" className="error" hidden={!error}>{error}</p>
      <div className="flex flex-wrap items-center gap-3">
        {value?.published ? (
          <button className="btn btn-solid" value="save" disabled={pending}>Save changes</button>
        ) : (
          <>
            <button className="btn btn-solid" value="publish" disabled={pending}>Publish</button>
            <button className="btn" value="save" disabled={pending}>Save private draft</button>
          </>
        )}
        {pending ? <LatticeLoader className="hint inline-flex" /> : null}
      </div>
    </form>
  );
}
