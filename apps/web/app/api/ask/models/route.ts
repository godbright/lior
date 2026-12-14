import { requireViewer } from "@/lib/access";
import { keyFor, ownerOf } from "@/lib/ai/keys";
import { askEnabled, DEFAULT_CLAUDE, explain, listModels } from "@/lib/ai/providers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!askEnabled()) return Response.json({ error: "Ask the docs is turned off." }, { status: 404 });
  const viewer = await requireViewer();
  const vendor = await keyFor(ownerOf(viewer), new URL(request.url).searchParams.get("provider") ?? "");
  if (!vendor) return Response.json({ error: "There is no API key for that vendor." }, { status: 400 });
  try {
    const models = await listModels(vendor.provider, vendor.key);
    const preferred = models.find((m) => m.id === DEFAULT_CLAUDE) ?? models[0];
    return Response.json({ models, preferred: preferred?.id });
  } catch (error) {
    return Response.json({ error: explain(vendor.provider, error) }, { status: 502 });
  }
}
