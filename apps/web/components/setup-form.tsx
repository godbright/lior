"use client";

import { useState } from "react";
import { manifestTarget } from "@/lib/manifest";

/** Sends the manifest to GitHub from the browser, so the owner creates the App themselves. */
export function SetupForm({ manifest, state }: { manifest: string; state: string }) {
  const [kind, setKind] = useState<"personal" | "organisation">("personal");
  const [organisation, setOrganisation] = useState("");

  return (
    <form method="post" action={manifestTarget(kind === "organisation" ? organisation.trim() : "", state)} className="space-y-3">
      <input type="hidden" name="manifest" value={manifest} />
      <fieldset className="space-y-2">
        <legend className="font-semibold text-heading">Which account should own the app?</legend>
        <label className="flex gap-2">
          <input type="radio" name="kind" checked={kind === "personal"} onChange={() => setKind("personal")} />
          My personal account (reads your own repos)
        </label>
        <label className="flex gap-2">
          <input type="radio" name="kind" checked={kind === "organisation"} onChange={() => setKind("organisation")} />
          An organisation (reads that organisation&apos;s repos; you must be an owner)
        </label>
      </fieldset>
      {kind === "organisation" && (
        <label className="block">
          Organisation name on GitHub
          <input
            required
            pattern="[A-Za-z0-9\-]+"
            value={organisation}
            onChange={(e) => setOrganisation(e.target.value)}
            className="input mt-1 block w-full"
          />
        </label>
      )}
      <button className="button">Create the GitHub App</button>
    </form>
  );
}
