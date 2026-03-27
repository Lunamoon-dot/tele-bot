import { getPackageByKey } from "./packages.js";
import { sendTelegramText } from "./Telegram.js";

const processedIds = new Set();
const MAX_IDS = 50_000;

function normalizeDigits(s) {
  return String(s ?? "").replace(/\D/g, "");
}

function parseTransferAmount(raw) {
  if (raw == null) return NaN;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const n = Number(String(raw).replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Ghép mọi chỗ SePay có thể chứa nội dung CK / SMS (thường mẫu BOT nằm ở description).
 */
function combinedTransferText(body) {
  const parts = [body.content, body.description, body.referenceCode]
    .filter((x) => x != null && String(x).trim() !== "")
    .map((x) => String(x));
  return parts.join(" \n ");
}

/** Nội dung CK do bot tạo: BOT PROLITE 123456789 — tìm trong chuỗi dài (SMS), hỗ trợ PRO LITE. */
export function parseBotPaymentContent(text) {
  if (text == null) return null;
  const raw = String(text).normalize("NFC");
  const re =
    /BOT\s+(PRO\s*LITE|PROLITE|PLUS|PRO|FREE)\s+(\d{5,20})/i;
  const m = raw.match(re);
  if (!m) return null;
  const normalized = m[1].toUpperCase().replace(/\s+/g, "");
  const packageKey =
    normalized === "PROLITE" ? "PROLITE"
    : normalized === "PLUS" ? "PLUS"
    : normalized === "PRO" ? "PRO"
    : normalized === "FREE" ? "FREE"
    : null;
  if (!packageKey) return null;
  return { packageKey, telegramUserId: m[2] };
}

function parseBotPaymentFromBody(body) {
  const combined = combinedTransferText(body);
  return parseBotPaymentContent(combined) || parseBotPaymentContent(body.content);
}

function verifyWebhookAuth(req) {
  const key = process.env.SEPAY_WEBHOOK_API_KEY?.trim();
  if (!key) return true;
  const auth = String(req.headers?.authorization ?? "").trim();
  if (auth === `Apikey ${key}`) return true;
  const m = auth.match(/^apikey\s+(.+)$/i);
  return Boolean(m && m[1].trim() === key);
}

function accountMatchesBody(body) {
  if (process.env.SEPAY_WEBHOOK_SKIP_ACCOUNT_CHECK === "1") return true;
  const expected = normalizeDigits(process.env.SEPAY_BANK_ACCOUNT);
  if (!expected) return true;
  const candidates = [body.accountNumber, body.subAccount]
    .map(normalizeDigits)
    .filter(Boolean);
  return candidates.some(
    (c) => c === expected || c.endsWith(expected) || expected.endsWith(c)
  );
}

function formatVnd(n) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

function logWebhookSummary(body, reason, extra = {}) {
  const id = body?.id;
  const amt = body?.transferAmount;
  const acc = normalizeDigits(body?.accountNumber);
  const sub = normalizeDigits(body?.subAccount);
  const row = {
    id,
    reason,
    transferType: body?.transferType,
    amount: amt,
    accLen: acc.length,
    subLen: sub.length,
    ...extra,
  };
  const debug =
    process.env.SEPAY_WEBHOOK_DEBUG === "1" ||
    reason === "no_bot_order" ||
    reason === "amount_mismatch" ||
    reason === "account_mismatch";
  if (debug) {
    row.contentPreview = String(body?.content ?? "").slice(0, 100);
    row.descPreview = String(body?.description ?? "").slice(0, 160);
  }
  console.log("[SePay webhook]", row);
}

/**
 * POST SePay WebHooks — @see https://docs.sepay.vn/tich-hop-webhooks.html
 */
export async function handleSepayWebhook(req, res) {
  const body = req.body;
  if (!body || typeof body !== "object") {
    return res.status(200).json({ success: true, message: "ignored" });
  }

  if (!verifyWebhookAuth(req)) {
    logWebhookSummary(body, "unauthorized");
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  const sepayId = body.id;
  if (sepayId != null && processedIds.has(sepayId)) {
    logWebhookSummary(body, "duplicate_id");
    return res.status(200).json({ success: true, message: "duplicate" });
  }

  const typeIn =
    String(body.transferType ?? "")
      .trim()
      .toLowerCase() === "in";
  if (!typeIn) {
    logWebhookSummary(body, "not_in");
    return res.status(200).json({ success: true, message: "not_in" });
  }

  if (!accountMatchesBody(body)) {
    logWebhookSummary(body, "account_mismatch", {
      expectedTail: normalizeDigits(process.env.SEPAY_BANK_ACCOUNT).slice(-4),
    });
    return res.status(200).json({ success: true, message: "account_mismatch" });
  }

  const parsed = parseBotPaymentFromBody(body);
  if (!parsed) {
    logWebhookSummary(body, "no_bot_order");
    return res.status(200).json({ success: true, message: "no_bot_order" });
  }

  const pkg = getPackageByKey(parsed.packageKey);
  if (!pkg || pkg.amountVnd <= 0) {
    logWebhookSummary(body, "no_paid_package", { key: parsed.packageKey });
    return res.status(200).json({ success: true, message: "no_paid_package" });
  }

  const amount = parseTransferAmount(body.transferAmount);
  const expected = pkg.amountVnd;
  if (!Number.isFinite(amount) || Math.round(amount) !== expected) {
    logWebhookSummary(body, "amount_mismatch", {
      parsedAmount: amount,
      expected,
    });
    return res.status(200).json({ success: true, message: "amount_mismatch" });
  }

  const chatId = parsed.telegramUserId;
  const lines = [
    "✅ Đã xác nhận thanh toán thành công!",
    "",
    `Gói: ${pkg.name}`,
    `Số tiền: ${formatVnd(pkg.amountVnd)}`,
    body.referenceCode ? `Mã tham chiếu: ${body.referenceCode}` : null,
    sepayId != null ? `Mã giao dịch SePay: ${sepayId}` : null,
    "",
    "Cảm ơn bạn đã sử dụng dịch vụ.",
  ].filter(Boolean);

  try {
    await sendTelegramText(chatId, lines.join("\n"));
    logWebhookSummary(body, "telegram_ok", { chatId });
  } catch (err) {
    const desc = err?.response?.data?.description || err?.message;
    console.error("SePay webhook: gửi Telegram thất bại:", desc);
    logWebhookSummary(body, "telegram_failed", { err: desc });
    return res.status(500).json({ success: false, message: "telegram_failed" });
  }

  if (sepayId != null) {
    processedIds.add(sepayId);
    if (processedIds.size > MAX_IDS) {
      processedIds.clear();
    }
  }

  return res.status(200).json({ success: true });
}
