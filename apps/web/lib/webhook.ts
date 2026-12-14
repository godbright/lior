import type { RepoRef } from "./sync-github.ts";

export type WebhookAction =
  | { do: "sync-repo"; repo: RepoRef }
  | { do: "sync-all"; removed: number[] }
  | { do: "nothing" };

interface Payload {
  ref?: string;
  action?: string;
  installation?: { id: number };
  repository?: { id: number; full_name: string; default_branch: string };
  repositories_removed?: { id: number }[];
  repositories?: { id: number }[];
}

/** What a (already verified) GitHub delivery asks us to do. */
export function webhookAction(event: string | null, payload: Payload): WebhookAction {
  if (event === "push" && payload.repository && payload.installation) {
    const { id, full_name, default_branch } = payload.repository;
    if (payload.ref !== `refs/heads/${default_branch}`) return { do: "nothing" };
    return { do: "sync-repo", repo: { id, full_name, default_branch, installationId: payload.installation.id } };
  }
  if (event === "installation_repositories") {
    return { do: "sync-all", removed: (payload.repositories_removed ?? []).map((r) => r.id) };
  }
  if (event === "installation") {
    const gone = payload.action === "deleted" || payload.action === "suspend";
    return { do: "sync-all", removed: gone ? (payload.repositories ?? []).map((r) => r.id) : [] };
  }
  return { do: "nothing" };
}
