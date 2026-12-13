/** AI text shown as plain text: React escapes it, so markup in it stays visible and never runs. */
export function ExplanationText({ text }: { text: string }) {
  return (
    <div className="explain-body">
      {text
        .split(/\n{2,}/)
        .filter((part) => part.trim() !== '')
        .map((part, index) => (
          <p key={index}>{part}</p>
        ))}
    </div>
  );
}
