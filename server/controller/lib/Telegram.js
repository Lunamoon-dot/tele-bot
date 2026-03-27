import { getAxiosInstance } from "./axios.js";
import {
  buildSepayQrImageUrl,
  getSepayConfigFromEnv,
} from "./sepayQr.js";
import { PACKAGES_BY_SELECTION } from "./packages.js";

function formatVnd(n) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

function transferDescription(userId, pkg) {
  return `BOT ${pkg.key} ${userId}`.slice(0, 50);
}

async function telegramGet(method, params) {
  const res = await getAxiosInstance().get(method, params);
  const data = res.data;
  if (data && data.ok === false) {
    const err = new Error(data.description || "Telegram API error");
    err.response = { data };
    throw err;
  }
  return data;
}

export async function sendTelegramText(chatId, text) {
  const safe = String(text).slice(0, 4096);
  return telegramGet("sendMessage", {
    chat_id: chatId,
    text: safe,
  });
}

async function sendMessage(messageObj, messageText) {
  return sendTelegramText(messageObj.chat.id, messageText);
}

async function sendPhoto(messageObj, photoUrl, caption) {
  const cap =
    caption && caption.length > 1024 ? caption.slice(0, 1021) + "..." : caption;
  return telegramGet("sendPhoto", {
    chat_id: messageObj.chat.id,
    photo: photoUrl,
    ...(cap ? { caption: cap } : {}),
  });
}

async function sendPackagePayment(messageObj, pkg) {
  const userId = messageObj.from?.id ?? messageObj.chat?.id;
  const { account, bank, configured } = getSepayConfigFromEnv();

  if (pkg.amountVnd <= 0) {
    await sendMessage(
      messageObj,
      `✅ Bạn chọn gói ${pkg.name} — không cần thanh toán.\n\nChúc bạn dùng bot vui vẻ.`
    );
    return;
  }

  if (!configured) {
    await sendMessage(
      messageObj,
      `Bạn chọn gói ${pkg.name} (${formatVnd(pkg.amountVnd)}).\n\n⚠️ Chưa cấu hình SEPAY_BANK_ACCOUNT / SEPAY_BANK_NAME trên server — không thể tạo QR.`
    );
    return;
  }

  const des = transferDescription(userId, pkg);
  const qrUrl = buildSepayQrImageUrl({
    account,
    bank,
    amountVnd: pkg.amountVnd,
    description: des,
  });

  const lines = [
    `💳 Thanh toán gói ${pkg.name}`,
    `Số tiền: ${formatVnd(pkg.amountVnd)}`,
    "",
    `STK: ${account}`,
    `Ngân hàng: ${bank}`,
    `Nội dung CK (giữ nguyên): ${des}`,
    "",
    "Quét mã QR bên dưới bằng app ngân hàng — số tiền và nội dung sẽ được điền sẵn (VietQR qua SePay).",
    "Sau khi chuyển khoản thành công, bot sẽ tự xác nhận qua SePay WebHooks (vài giây đến vài phút).",
  ];

  await sendMessage(messageObj, lines.join("\n"));
  await sendPhoto(
    messageObj,
    qrUrl,
    `QR ${pkg.name} — ${formatVnd(pkg.amountVnd)} — ${des}`
  );
}

export async function handleMessage(messageObj) {
  if (!messageObj) return;

  const messageText = (messageObj.text || "").trim();

  try {
    if (messageText.charAt(0) === "/") {
      const command = messageText.slice(1).split(/\s+/)[0];
      switch (command) {
        case "start":
          await sendMessage(
            messageObj,
            `
🤖 Chào bạn, tôi là TeleTest

Hiện tại bot cung cấp các gói ChatGPT sau:

📦 Danh sách gói:

1️⃣ Free – 0đ
• Dùng cơ bản
• Giới hạn số lần hỏi

2️⃣ Plus – 200.000đ/tháng (~$20)
• Truy cập model mạnh hơn
• Tốc độ nhanh hơn
• Ưu tiên server

3️⃣ Pro Lite – 2.500.000đ/tháng (~$100)
• Gần như không giới hạn
• Hiệu năng cao

4️⃣ Pro – 5.000.000đ/tháng (~$200) 🚀
• Full sức mạnh AI
• Ưu tiên cao nhất
• Dành cho người dùng chuyên nghiệp

💳 Chọn gói có phí: hướng dẫn + QR VietQR; sau khi trả tiền, bot xác nhận qua SePay.

👉 Nhập số (1-4) để chọn gói
`.trim()
          );
          return;
        case "randomnumber": {
          const randomNumber = Math.floor(Math.random() * 100) + 1;
          await sendMessage(messageObj, `Số ngẫu nhiên: ${randomNumber}`);
          return;
        }
        case "test":
          await sendMessage(messageObj, "hehe tôi vẫn còn sống");
          return;
        default:
          await sendMessage(
            messageObj,
            `Lệnh /${command} không được hỗ trợ.`
          );
          return;
      }
    }

    const pkg = PACKAGES_BY_SELECTION[messageText];
    if (pkg) {
      await sendPackagePayment(messageObj, pkg);
      return;
    }

    await sendMessage(
      messageObj,
      `Không hiểu "${messageText}". Vui lòng nhập 1-4.`
    );
  } catch (err) {
    const desc = err?.response?.data?.description || err?.message || "Lỗi";
    console.error("Telegram handler error:", desc, err?.response?.data);
    try {
      await sendMessage(
        messageObj,
        "Đã xảy ra lỗi khi gửi tin. Thử lại sau hoặc kiểm tra cấu hình bot."
      );
    } catch (_) {
      /* ignore */
    }
  }
}
