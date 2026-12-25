import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { accountTypes } from "@/config/site";
import { signUp } from "@/modules/auth/actions";
import { AuthPage, NextField } from "@/modules/auth/auth-page";

export const metadata: Metadata = { title: "Join Bodh" };

export default function SignUp({ searchParams }: PageProps<"/sign-up">) {
  return (
    <AuthPage title="Join Bodh">
      <ActionForm action={signUp} className="grid gap-4">
        <Suspense fallback={null}><NextField searchParams={searchParams} /></Suspense>
        <label><span className="label">Name</span><input className="input" name="name" autoComplete="name" maxLength={80} required /></label>
        <label><span className="label">Email</span><input className="input" type="email" name="email" autoComplete="email" required /></label>
        <label>
          <span className="label">Password</span>
          <input className="input" type="password" name="password" autoComplete="new-password" minLength={8} required aria-describedby="password-hint" />
          <span id="password-hint" className="hint">At least 8 characters.</span>
        </label>
        <fieldset>
          <legend className="label">I am a</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(accountTypes).map(([value, label], i) => (
              <label key={value} className="chip"><input type="radio" name="account_type" value={value} defaultChecked={i === 0} />{label}</label>
            ))}
          </div>
          <p className="hint mt-2">You can change this later. It does not affect what you can do.</p>
        </fieldset>
        <Button>Create account</Button>
      </ActionForm>
      <p className="mt-6">Have an account? <Link href="/sign-in" className="link">Sign in</Link></p>
    </AuthPage>
  );
}
