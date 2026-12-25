import { ActionForm } from "@/components/ui/action-form";
import { MemberLink, Section } from "@/components/ui/pieces";
import { roles } from "@/config/site";
import { must } from "@/lib/supabase/must";
import { memberDb } from "@/lib/supabase/server";
import { answerInvitation } from "./actions";
import { AnswerButtons } from "./membership";

export async function Invitations() {
  const data = must(await (await memberDb()).rpc("my_invitations"));
  if (!data?.length) return null;
  return (
    <Section title="Invitations">
      <ul className="grid gap-3">
        {data.map((i) => (
          <li key={i.id} className="border border-foreground bg-marigold p-4 text-night">
            <p className="heading text-[1.25rem] [overflow-wrap:anywhere]">{i.title}</p>
            <p className="mt-1"><MemberLink handle={i.inviter_handle} name={i.inviter_name} /> invited you{i.type === "project" ? ` as ${roles[i.role].toLowerCase()}` : " to collaborate"}</p>
            <ActionForm action={answerInvitation.bind(null, i.id)} className="mt-3 flex flex-wrap items-center gap-2"><AnswerButtons yes="Accept" no="Decline" /></ActionForm>
          </li>
        ))}
      </ul>
    </Section>
  );
}
