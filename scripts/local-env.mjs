// Writes .env.local from the running local Supabase stack.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const out = execFileSync("node_modules/.bin/supabase", ["status", "-o", "json"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
});
const status = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
writeFileSync(
  ".env.local",
  [
    `NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}`,
    `SUPABASE_SECRET_KEY=${status.SECRET_KEY}`,
    "",
  ].join("\n"),
);
console.log("Wrote .env.local");
