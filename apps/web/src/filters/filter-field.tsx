/** A filter select with its name visible above it (the name is also its accessible name). */
export function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="filter-field">
      <span className="filter-label">{label}</span>
      {children}
    </label>
  );
}
