import { fetchJson } from "../lib/http.js";

export interface LLMRequest {
  system: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface LLMResponse {
  text: string;
  provider: "gemini" | "groq" | "workers-ai" | "mock";
  model: string;
}

export interface ProviderCallers {
  gemini?: (req: LLMRequest) => Promise<string>;
  groq?: (req: LLMRequest) => Promise<string>;
  workersAi?: (req: LLMRequest) => Promise<string>;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-3.8-flash";
const LLM_TIMEOUT_MS = 90_000;
const LLM_RETRIES = 2;

async function callGeminiModel(
  req: LLMRequest,
  model: string,
  apiKey: string,
  timeoutMs = LLM_TIMEOUT_MS,
  retries = LLM_RETRIES
): Promise<{ text: string; model: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const payload = await fetchJson<{
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  }>(url, {
    method: "POST",
    timeoutMs,
    retries,
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts: [{ text: req.prompt }] }],
      generationConfig: {
        temperature: req.temperature ?? 0.5,
        maxOutputTokens: req.maxTokens ?? 8192,
        ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    }),
  });

  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) throw new Error(`Gemini (${model}) returned empty text`);
  return { text, model };
}

async function callGemini(req: LLMRequest): Promise<{ text: string; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  const primary = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const fallback =
    process.env.GEMINI_FALLBACK_MODEL || DEFAULT_GEMINI_FALLBACK_MODEL;

  try {
    // Fast-fail primary on 503/timeout so fallback handles high-demand spikes quickly.
    return await callGeminiModel(req, primary, apiKey, 35_000, 1);
  } catch (primaryErr) {
    console.warn(
      `[router] Gemini primary (${primary}) failed:`,
      primaryErr instanceof Error ? primaryErr.message : primaryErr
    );
    if (fallback === primary) throw primaryErr;
    return await callGeminiModel(req, fallback, apiKey, LLM_TIMEOUT_MS, LLM_RETRIES);
  }
}

async function callGroq(req: LLMRequest): Promise<{ text: string; model: string }> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is not set");
  const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
  const url = "https://api.groq.com/openai/v1/chat/completions";

  const payload = await fetchJson<{
    choices?: Array<{ message?: { content?: string } }>;
  }>(url, {
    method: "POST",
    timeoutMs: LLM_TIMEOUT_MS,
    retries: LLM_RETRIES,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: req.system },
        { role: "user", content: req.prompt },
      ],
      temperature: req.temperature ?? 0.5,
      max_tokens: req.maxTokens ?? 4096,
      ...(req.jsonMode ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  const text = payload.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Groq returned empty text");
  return { text, model };
}

async function callWorkersAi(
  req: LLMRequest
): Promise<{ text: string; model: string }> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    throw new Error("CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is not set");
  }
  const model =
    process.env.WORKERS_AI_TEXT_MODEL ||
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;

  const payload = await fetchJson<{
    result?: { response?: string };
    success?: boolean;
  }>(url, {
    method: "POST",
    timeoutMs: LLM_TIMEOUT_MS,
    retries: LLM_RETRIES,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiToken}`,
    },
    body: JSON.stringify({
      messages: [
        { role: "system", content: req.system },
        { role: "user", content: req.prompt },
      ],
      max_tokens: req.maxTokens ?? 4096,
      temperature: req.temperature ?? 0.5,
    }),
  });

  const text = payload.result?.response?.trim();
  if (!text) throw new Error("Workers AI returned empty text");
  return { text, model };
}

/**
 * Fallback chain: Gemini -> Groq -> Cloudflare Workers AI.
 * Accepts optional overrides for unit testing fallback order without network.
 */
export async function generateWithFallback(
  req: LLMRequest,
  overrides?: ProviderCallers
): Promise<LLMResponse> {
  const errors: string[] = [];

  const chain: Array<{
    provider: "gemini" | "groq" | "workers-ai";
    run: () => Promise<{ text: string; model: string }>;
  }> = [
    {
      provider: "gemini",
      run: async () =>
        overrides?.gemini
          ? {
              text: await overrides.gemini(req),
              model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
            }
          : callGemini(req),
    },
    {
      provider: "groq",
      run: async () =>
        overrides?.groq
          ? {
              text: await overrides.groq(req),
              model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
            }
          : callGroq(req),
    },
    {
      provider: "workers-ai",
      run: async () =>
        overrides?.workersAi
          ? {
              text: await overrides.workersAi(req),
              model:
                process.env.WORKERS_AI_TEXT_MODEL ||
                "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            }
          : callWorkersAi(req),
    },
  ];

  for (const step of chain) {
    try {
      const { text, model } = await step.run();
      return { text, provider: step.provider, model };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[router] ${step.provider} failed: ${message}`);
      errors.push(`${step.provider}: ${message}`);
    }
  }

  throw new Error(`All LLM providers failed:\n- ${errors.join("\n- ")}`);
}
