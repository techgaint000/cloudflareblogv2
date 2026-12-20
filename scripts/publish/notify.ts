import { fetchWithRetry } from "../lib/http.js";

export interface NotificationPayload {
  title: string;
  body: string;
  url?: string;
  status?: "success" | "failure";
}

/**
 * Sends a structured notification to Discord or Telegram automatically
 * detected from the WEBHOOK_URL hostname.
 */
export async function sendWebhookNotification(
  payload: NotificationPayload
): Promise<boolean> {
  const webhookUrl = process.env.WEBHOOK_URL;
  if (!webhookUrl) {
    console.log("[notify] Skipped (WEBHOOK_URL not set).");
    return false;
  }

  const prefix = payload.status === "failure" ? "🚨" : "✅";
  const text = [
    `${prefix} **${payload.title}**`,
    payload.body,
    payload.url ? `URL: ${payload.url}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const isTelegram = webhookUrl.includes("api.telegram.org");

  if (isTelegram) {
    const parsed = new URL(webhookUrl);
    const chatId = parsed.searchParams.get("chat_id");
    parsed.searchParams.delete("chat_id");
    const res = await fetchWithRetry(parsed.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.replace(/\*\*/g, ""),
        disable_web_page_preview: false,
      }),
    });
    return res.ok;
  }

  // Discord webhook format
  const res = await fetchWithRetry(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: text.slice(0, 1950) }),
  });
  return res.ok;
}
