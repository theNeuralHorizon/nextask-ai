/** Shows the small part of Markdown that the brief and the Copilot use. */
export function RichText({ text }: { text: string }) {
  return text.split("\n").map((line, i) => {
    const heading = line.match(/^#{1,4}\s+(.*)/);
    const bullet = line.match(/^\s*[-*]\s+(.*)/);
    const content = (heading?.[1] ?? bullet?.[1] ?? line)
      .split(/\*\*(.*?)\*\*/g)
      .map((part, j) =>
        j % 2 === 1 ? (
          <strong key={j} className="font-semibold text-white">
            {part}
          </strong>
        ) : (
          part
        ),
      );

    if (heading) {
      return (
        <p key={i} className="font-semibold text-foreground pt-1">
          {content}
        </p>
      );
    }
    if (bullet) {
      return (
        <div key={i} className="flex gap-1.5 items-start pl-1 py-0.5">
          <span className="text-accent select-none shrink-0">•</span>
          <span>{content}</span>
        </div>
      );
    }
    return line.trim() ? <p key={i}>{content}</p> : null;
  });
}
