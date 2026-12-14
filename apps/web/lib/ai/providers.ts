import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

/** The AI vendors "Ask the docs" can use. Claude has its own SDK; the rest accept OpenAI's request format. */
export type ProviderId = "anthropic" | "openai" | "google" | "openrouter" | "custom";

export interface Provider {
  id: ProviderId;
  label: string;
  /** Server-wide key, shared by everyone who signs in. */
  envKey: string;
  baseURL?: string;
  /** Where a person gets a key. */
  keyUrl?: string;
}

const BUILT_IN: Provider[] = [
  { id: "anthropic", label: "Anthropic (Claude)", envKey: "ANTHROPIC_API_KEY", keyUrl: "https://platform.claude.com/settings/keys" },
  { id: "openai", label: "OpenAI", envKey: "OPENAI_API_KEY", baseURL: "https://api.openai.com/v1", keyUrl: "https://platform.openai.com/api-keys" },
  { id: "google", label: "Google (Gemini)", envKey: "GEMINI_API_KEY", baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/", keyUrl: "https://aistudio.google.com/apikey" },
  { id: "openrouter", label: "OpenRouter", envKey: "OPENROUTER_API_KEY", baseURL: "https://openrouter.ai/api/v1", keyUrl: "https://openrouter.ai/settings/keys" },
];

export const askEnabled = () => process.env.LIOR_ASK !== "0";

/**
 * A server of your own that speaks OpenAI's format, such as Ollama. Only whoever runs Lior
 * can set its address: if users could, they could make the server call anything it can reach.
 */
export function providers(): Provider[] {
  const baseURL = process.env.LIOR_AI_BASE_URL;
  if (!baseURL) return BUILT_IN;
  return [...BUILT_IN, { id: "custom", label: process.env.LIOR_AI_NAME || "Your own server", envKey: "LIOR_AI_API_KEY", baseURL }];
}

export const provider = (id: string) => providers().find((p) => p.id === id);

/** The server-wide key. A server of your own may not need one. */
export const sharedKey = (p: Provider): string | undefined =>
  process.env[p.envKey] || (p.id === "custom" ? "none" : undefined);

// Keys are passed in explicitly, and nothing else is picked up from the environment:
// otherwise one vendor's account settings would be sent to another.
const anthropic = (key: string) => new Anthropic({ apiKey: key, authToken: null, maxRetries: 1 });
const compatible = (p: Provider, key: string) =>
  new OpenAI({ apiKey: key, baseURL: p.baseURL, organization: null, project: null, maxRetries: 1 });

export interface Model {
  id: string;
  label: string;
}

export const DEFAULT_CLAUDE = "claude-opus-5-5";

// Vendors list speech, image and embedding models too; only chat models belong in the picker.
const NOT_CHAT = /audio|realtime|transcribe|tts|whisper|dall-e|image|embed|moderation|search|instruct|codex|computer|live|veo|imagen|aqa|-pro(-\d|$)/;

function isChat(p: Provider, id: string): boolean {
  if (p.id === "openai") return /^(gpt-|chatgpt-|o\d)/.test(id) && !NOT_CHAT.test(id);
  if (p.id === "google") return id.startsWith("gemini") && !NOT_CHAT.test(id.replace(/-pro\b/, ""));
  return !/embed/.test(id);
}

/** What the key can use, asked of the vendor, so new models appear without a Lior release. */
export async function listModels(p: Provider, key: string): Promise<Model[]> {
  const found: (Model & { created: number })[] = [];
  if (p.id === "anthropic") {
    for await (const m of anthropic(key).models.list({ limit: 100 })) {
      found.push({ id: m.id, label: m.display_name, created: Date.parse(m.created_at) || 0 });
    }
  } else {
    for await (const m of compatible(p, key).models.list()) {
      const id = m.id.replace(/^models\//, "");
      if (isChat(p, id)) found.push({ id, label: id, created: m.created ?? 0 });
    }
  }
  // Newest first; by name where the vendor gives no dates.
  found.sort((a, b) => b.created - a.created || b.id.localeCompare(a.id, "en", { numeric: true }));
  return found.map(({ id, label }) => ({ id, label }));
}

export interface Turn {
  role: "user" | "assistant";
  content: string;
}

/** A piece of the answer, or something the reader should know about it. */
export type Piece = { text: string } | { note: string };

const CUT_OFF = "The answer was cut off at the length limit.";
const DECLINED = "The model declined to answer this.";
const MAX_TOKENS = 16_000;

// Models on which Claude can hand a declined request to another model in the same call.
const HAS_FALLBACK = /^claude-(opus-5|fable-5-[12]|sonnet-5-5)/;

export async function* streamAnswer(
  p: Provider, key: string, model: string, system: string, turns: Turn[], signal: AbortSignal,
): AsyncGenerator<Piece> {
  if (p.id === "anthropic") {
    const stream = anthropic(key).beta.messages.stream(
      {
        model,
        max_tokens: MAX_TOKENS,
        system,
        messages: turns,
        ...(HAS_FALLBACK.test(model) && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      },
      { signal },
    );
    let stopped: string | null = null;
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield { text: event.delta.text };
      if (event.type === "message_delta") stopped = event.delta.stop_reason;
    }
    if (stopped === "refusal") yield { note: DECLINED };
    if (stopped === "max_tokens") yield { note: CUT_OFF };
    return;
  }

  const stream = await compatible(p, key).chat.completions.create(
    { model, stream: true, messages: [{ role: "system", content: system }, ...turns] },
    { signal },
  );
  let stopped: string | null = null;
  for await (const chunk of stream) {
    const choice = chunk.choices[0];
    if (choice?.delta?.content) yield { text: choice.delta.content };
    if (choice?.finish_reason) stopped = choice.finish_reason;
  }
  if (stopped === "content_filter") yield { note: DECLINED };
  if (stopped === "length") yield { note: CUT_OFF };
}

/** A vendor's error in words a person can act on. The vendor's own text may quote the key, so it is not repeated. */
export function explain(p: Provider, error: unknown): string {
  const status = (error as { status?: number }).status;
  if (status === 401 || status === 403) return `${p.label} rejected the API key.`;
  if (status === 402) return `${p.label}: the account is out of credit.`;
  if (status === 404) return `${p.label} does not offer that model to this key.`;
  if (status === 429) return `${p.label}: rate limit or credit limit reached. Try again shortly.`;
  if (status === 400) return `${p.label} refused the request. Try another model.`;
  if (status && status >= 500) return `${p.label} had a problem of its own. Try again shortly.`;
  return `Could not reach ${p.label}.`;
}
