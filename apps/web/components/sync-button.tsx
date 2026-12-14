"use client";

import { useFormStatus } from "react-dom";

export function SyncButton() {
  const { pending } = useFormStatus();
  return (
    <button className="button disabled:cursor-wait disabled:opacity-60" disabled={pending}>
      {pending ? "Syncing…" : "Sync now"}
    </button>
  );
}
