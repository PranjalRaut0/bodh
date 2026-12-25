import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { signIn } from "@/modules/auth/actions";
import { AuthPage, NextField } from "@/modules/auth/auth-page";

export const metadata: Metadata = { title: "Sign in" };

export default function SignIn({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthPage title="Sign in">
      <ActionForm action={signIn} className="grid gap-4">
        <Suspense fallback={null}><NextField searchParams={searchParams} /></Suspense>
        <label><span className="label">Email</span><input className="input" type="email" name="email" autoComplete="email" required /></label>
        <label><span className="label">Password</span><input className="input" type="password" name="password" autoComplete="current-password" required /></label>
        <button className="btn btn-solid">Sign in</button>
      </ActionForm>
      <p className="mt-6">New here? <Link href="/sign-up" className="link">Create an account</Link></p>
    </AuthPage>
  );
}
