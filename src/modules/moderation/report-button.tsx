import { Button } from "@/components/ui/button";
import { ActionForm } from "@/components/ui/action-form";
import { Modal } from "@/components/ui/modal";
import { reportReasons } from "@/config/site";
import { report } from "./actions";

export function ReportButton({ contribution, comment = null }: { contribution: string; comment?: string | null }) {
  return (
    <div className="member-only">
      <Modal plain className="action" trigger="Report" title={comment ? "Report this comment" : "Report this work"} description="A moderator will look at it. The author is not told who reported it.">
        <ActionForm action={report.bind(null, contribution, comment)} reset className="grid gap-4">
          <label><span className="label">What is wrong?</span>
            <select className="input" name="reason">
              {Object.entries(reportReasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label><span className="label">Details</span><input className="input" name="details" maxLength={1000} /></label>
          <Button className="justify-self-start">Send report</Button>
        </ActionForm>
      </Modal>
    </div>
  );
}
