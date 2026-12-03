// server.ts
import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
dotenv.config();
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "9148755956:AAH6jduv9-PQjK0HZMlRteYvJ_DsgGfJzVk";
var APP_URL = process.env.APP_URL || "https://ais-dev-nl6zl6wi4egyje3lutjhx4-742002135758.europe-west2.run.app";
var lastUpdateId = 0;
var isPollingRunning = false;
async function sendTelegramReply(chatId, text, isPrivateChat) {
  const canUseWebApp = isPrivateChat && APP_URL.startsWith("https://");
  const buildKeyboard = (includeWebApp) => ({
    inline_keyboard: [
      ...includeWebApp ? [
        [
          {
            text: "\u{1F3AE} \u0418\u0433\u0440\u0430\u0442\u044C \u0432 Skibidi Universe Battle",
            web_app: { url: APP_URL }
          }
        ]
      ] : [],
      [
        {
          text: includeWebApp ? "\u{1F310} \u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435" : "\u{1F3AE} \u0418\u0433\u0440\u0430\u0442\u044C \u0432 Skibidi Universe Battle",
          url: APP_URL
        }
      ]
    ]
  });
  const postMessage = async (includeWebApp) => {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12e3),
      body: JSON.stringify({
        chat_id: chatId,
        text,
        reply_markup: buildKeyboard(includeWebApp)
      })
    });
    return res.json();
  };
  try {
    let data = await postMessage(canUseWebApp);
    if (!data?.ok && data?.error_code === 400 && canUseWebApp) {
      data = await postMessage(false);
    }
    if (!data?.ok) {
      console.warn("[Telegram Bot] sendMessage skipped:", data?.error_code, data?.description || "unknown error");
    } else {
      console.log("[Telegram Bot] Response successfully sent to chat", chatId);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[Telegram Bot] Failed to send message:", msg);
  }
}
async function handleTelegramMessage(message) {
  if (!message || !message.chat) return;
  const chatId = message.chat.id;
  const isPrivateChat = message.chat.type === "private";
  const text = (message.text || "").trim();
  if (!text) return;
  console.log(`[Telegram Bot] Message from ${chatId} (${message.from?.username || "unknown"}): "${text}"`);
  if (text.startsWith("/start") || text.startsWith("/play") || text.startsWith("/game")) {
    await sendTelegramReply(
      chatId,
      "\u0417\u0434\u0440\u0430\u0432\u0441\u0442\u0432\u0443\u0439, \u044D\u0442\u043E \u043C\u0435\u043D\u044E Skibidi Universe Battle, \u0434\u043B\u044F \u043D\u0430\u0447\u0430\u043B\u0430 \u0438\u0433\u0440\u044B \u043D\u0430\u0436\u043C\u0438 \u043D\u0430 \u043A\u043D\u043E\u043F\u043A\u0443",
      isPrivateChat
    );
  }
}
async function handleCallbackQuery(callbackQuery) {
  if (!callbackQuery?.id) return;
  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8e3),
      body: JSON.stringify({ callback_query_id: callbackQuery.id })
    });
  } catch {
  }
}
async function startTelegramPolling() {
  if (isPollingRunning) return;
  if (!BOT_TOKEN) {
    console.warn("[Telegram Bot] TELEGRAM_BOT_TOKEN not set; polling disabled.");
    return;
  }
  isPollingRunning = true;
  console.log("[Telegram Bot] Initializing bot polling mode...");
  try {
    const delRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/deleteWebhook?drop_pending_updates=false`,
      { signal: AbortSignal.timeout(1e4) }
    );
    const delData = await delRes.json();
    console.log("[Telegram Bot] Webhook removal result:", delData);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[Telegram Bot] Webhook removal warning:", msg);
  }
  console.log("[Telegram Bot] Starting continuous getUpdates polling loop...");
  let backoffMs = 2e3;
  while (true) {
    try {
      const url = `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${lastUpdateId + 1}&timeout=15`;
      const res = await fetch(url, { signal: AbortSignal.timeout(25e3) });
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.result)) {
        backoffMs = 2e3;
        for (const update of data.result) {
          if (update.update_id >= lastUpdateId) {
            lastUpdateId = update.update_id;
          }
          if (update.message) {
            await handleTelegramMessage(update.message);
          } else if (update.callback_query) {
            await handleCallbackQuery(update.callback_query);
          }
        }
      } else if (!data?.ok) {
        console.warn("[Telegram Bot] getUpdates non-ok:", data?.error_code, data?.description || "");
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        backoffMs = Math.min(3e4, backoffMs * 2);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[Telegram Bot] Polling reconnect in ${backoffMs / 1e3}s:`, msg);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
      backoffMs = Math.min(3e4, backoffMs * 2);
    }
  }
}
async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = Number(process.env.PORT) || 3e3;
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      botActive: isPollingRunning,
      lastUpdateId,
      appUrl: APP_URL
    });
  });
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) return res.status(404).json({ error: "Not found" });
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== "true" },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] Web application running on port ${PORT}`);
    startTelegramPolling().catch((err) => {
      console.error("[Telegram Bot] Fatal polling loop error:", err);
    });
  });
}
startServer();
