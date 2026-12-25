"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { roles } from "@/config/site";

type Person = { handle: string; name: string };
const invitable = Object.entries(roles).filter(([key]) => key !== "lead");

/** Finds members by name or handle and carries the chosen ones as hidden "handle:role" fields. */
export function MemberPicker({ withRoles = false, label = "Invite collaborators" }: { withRoles?: boolean; label?: string }) {
  const id = useId();
  // null until a search has answered, so "no match" is never shown while still looking.
  const [found, setFound] = useState<Person[] | null>(null);
  const [chosen, setChosen] = useState<(Person & { role: string })[]>([]);
  const [query, setQuery] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);

  const search = (value: string) => {
    setQuery(value);
    clearTimeout(timer.current);
    const turn = ++latest.current; // Anything still in flight is now out of date.
    if (value.trim().length < 2) return setFound(null);
    timer.current = setTimeout(async () => {
      const response = await fetch(`/api/members?q=${encodeURIComponent(value)}`).catch(() => null);
      if (response?.ok && turn === latest.current) setFound(await response.json());
    }, 180);
  };
  const add = (person: Person) => {
    if (!chosen.some((c) => c.handle === person.handle)) setChosen([...chosen, { ...person, role: "contributor" }]);
    clearTimeout(timer.current);
    latest.current++;
    setQuery("");
    setFound(null);
  };

  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} className="input" value={query} onChange={(e) => search(e.target.value)} placeholder="Search by name or @handle"
        autoComplete="off" onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (found?.[0]) add(found[0]);
        }} />
      {found?.length === 0 ? <p role="status" className="hint mt-1">No member matches that.</p> : null}
      {found?.length ? (
        <ul className="border border-t-0 border-input bg-card">
          {found.map((p) => (
            <li key={p.handle}>
              <button type="button" className="w-full px-3 py-2.5 text-left hover:bg-muted" onClick={() => add(p)}>
                {p.name} <span className="text-muted-foreground">@{p.handle}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <ul>
        {chosen.map((c) => (
          <li key={c.handle} className="mt-2 flex flex-wrap items-center gap-3 border-b pb-2">
            <input type="hidden" name="invite" value={`${c.handle}:${c.role}`} />
            <span className="mr-auto">{c.name} <span className="text-muted-foreground">@{c.handle}</span></span>
            {withRoles ? (
              <select aria-label={`Role for ${c.name}`} className="input w-auto!" value={c.role}
                onChange={(e) => setChosen(chosen.map((x) => (x.handle === c.handle ? { ...x, role: e.target.value } : x)))}>
                {invitable.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
              </select>
            ) : null}
            <Button type="button" variant="outline" size="sm" onClick={() => setChosen(chosen.filter((x) => x.handle !== c.handle))}
              aria-label={`Remove ${c.name}`}>Remove</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
