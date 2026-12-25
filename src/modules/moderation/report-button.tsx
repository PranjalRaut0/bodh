import { ActionForm } from "@/components/ui/action-form";
import { reportReasons } from "@/config/site";
import { report } from "./actions";

export function ReportButton({ contribution, comment = null }: { contribution: string; comment?: string | null }) {
  return (
    <details className="member-only">
      <summary className="link-quiet inline-block py-1 text-[0.9375rem]">Report</summary>
      <ActionForm action={report.bind(null, contribution, comment)} reset className="mt-2 grid max-w-md gap-3 border bg-paper p-4">
        <label><span className="label">What is wrong?</span>
          <select className="input" name="reason">
            {Object.entries(reportReasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label><span className="label">Details</span><input className="input" name="details" maxLength={1000} /></label>
        <button className="btn btn-small justify-self-start">Send report</button>
      </ActionForm>
    </details>
  );
}
