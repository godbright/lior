import type { SessionView } from "@/lib/queries";

const TYPE_COLOR: Record<string, string> = { feature: "text-link", fix: "text-danger" };
const STATUS_COLOR: Record<string, string> = { done: "text-success", partial: "text-warning", abandoned: "text-danger" };

export function Badges({ row }: { row: SessionView }) {
  return (
    <>
      {row.type && <span className={`badge ${TYPE_COLOR[row.type] ?? ""}`}>{row.type}</span>}
      {row.status && <span className={`font-medium ${STATUS_COLOR[row.status] ?? ""}`}>{row.status}</span>}
      <span>{row.repo}</span>
    </>
  );
}
