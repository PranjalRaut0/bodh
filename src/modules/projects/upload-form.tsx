"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { LatticeLoader } from "@/components/react-bits/lattice-loader";
import { upload } from "@/config/site";
import { checkFiles, uploadFiles } from "@/modules/contributions/upload";

/** Sends files straight from the browser to storage, which checks access, size and type itself. */
export function UploadForm({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const files = new FormData(form).getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    const problem = files.length ? checkFiles(files) : "Choose a file first.";
    if (problem) return setError(problem);
    setError(undefined);
    start(async () => {
      const failed = await uploadFiles(id, files);
      if (failed) setError(failed);
      else form.reset();
      // Some files may have arrived before one failed.
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="mt-4 grid gap-2" aria-busy={pending}>
      <label>
        <span className="label">Attach files</span>
        <input className="input file:mr-4 file:border-0 file:bg-transparent file:font-semibold file:text-navy" type="file" name="files" multiple accept={upload.accept} />
        <span className="hint">PDF, images, CSV, text or zip, up to 10 MB each.</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending}>Upload</button>
        {pending ? <LatticeLoader className="hint inline-flex" /> : null}
      </div>
      <p role="alert" className="error" hidden={!error}>{error}</p>
    </form>
  );
}
