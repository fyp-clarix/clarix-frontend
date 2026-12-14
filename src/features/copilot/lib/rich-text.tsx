import { Fragment, type ReactNode } from "react";

/**
 * Renders a reply as plain text with simple formatting: **bold**, `-`/`*`/`1.` lists and line breaks.
 * Everything goes through React as text, never as HTML.
 */
export function RichText({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const bullet = lines.every((l) => /^\s*[-*]\s+/.test(l));
        const numbered = lines.every((l) => /^\s*\d+[.)]\s+/.test(l));
        if (bullet || numbered) {
          const List = numbered ? "ol" : "ul";
          return (
            <List
              key={i}
              className={numbered ? "list-decimal pl-5" : "list-disc pl-5"}
            >
              {lines.map((l, j) => (
                <li key={j}>
                  {inline(l.replace(/^\s*(?:[-*]|\d+[.)])\s+/, ""))}
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}

function inline(line: string): ReactNode[] {
  return line.split(/(\*\*[^*]+\*\*)/g).map((piece, i) =>
    piece.startsWith("**") && piece.endsWith("**") && piece.length > 4 ? (
      <strong key={i} className="font-semibold">
        {piece.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{piece}</Fragment>
    ),
  );
}
