const LABELS: Record<string, [string, string]> = {
  tested: ["Tested", "text-success"],
  partly: ["Partly tested", "text-warning"],
  untested: ["Untested", "text-danger"],
};

/** Nothing is shown for docs written without the recorder. */
export function Verified({ value }: { value: string | null }) {
  const label = value ? LABELS[value] : undefined;
  return label ? <span className={`font-medium ${label[1]}`}>{label[0]}</span> : null;
}
