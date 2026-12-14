import { markChecked } from "@/app/actions";

export function CheckButton({ repoId, file, checked }: { repoId: number; file: string; checked: boolean }) {
  return (
    <form action={markChecked} className="relative">
      <input type="hidden" name="repo" value={repoId} />
      <input type="hidden" name="file" value={file} />
      <input type="hidden" name="checked" value={checked ? "" : "1"} />
      <button className={checked ? "cursor-pointer text-sm text-link underline" : "button text-sm"}>
        {checked ? "Undo" : "Mark as checked"}
      </button>
    </form>
  );
}
