// Adapted from React Bits "SplitText" (reactbits.dev, MIT + Commons Clause, (c) David Haz).
// Kept: words rising in one after another. Replaced: GSAP and the scroll observer, with a CSS
// animation, so the heading renders on the server and ships no JavaScript.
import type { CSSProperties } from "react";

// Gaps shrink as the line goes on, so it reads as one movement.
const delay = (i: number) => Math.round(260 * (1 - 0.72 ** i));

export function SplitText({ text }: { text: string }) {
  return (
    <span className="split">
      <span className="sr-only">{text}</span>
      {text.split(" ").map((word, i) => (
        <span key={i} aria-hidden="true"><span style={{ "--d": `${delay(i)}ms` } as CSSProperties}>{word}&nbsp;</span></span>
      ))}
    </span>
  );
}
