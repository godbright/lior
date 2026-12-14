/** Whether a repo's .claude/settings.json turns on the Lior plugin, which brings the hooks and the rule. */
export function usesPlugin(settings: string | undefined): boolean {
  try {
    return JSON.parse(settings ?? "")?.enabledPlugins?.["lior@lior"] === true;
  } catch {
    return false;
  }
}
