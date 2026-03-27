---
name: telegram-bot-dev
description: Build and maintain Telegram bots with clear command handlers, message flows, and error handling. Use when the user explicitly invokes this skill for Telegram bot setup, feature development, debugging, or refactoring.
---

# Telegram Bot Development

## When To Use

Use this skill only when explicitly requested by the user.

## Quick Workflow

1. Clarify bot goal and target framework/runtime.
2. Inspect current bot structure before edits.
3. Implement the smallest safe change first.
4. Validate command handling, message parsing, and error paths.
5. Report what changed and how to test.

## Build Rules

- Keep handlers focused: one command or interaction path per handler.
- Validate incoming payloads before using nested fields.
- Prefer small helper functions for shared reply/error logic.
- Never leak bot tokens or credentials in logs or responses.
- Add short comments only where flow is non-obvious.

## Debug Checklist

- Confirm webhook/polling mode and startup path are correct.
- Verify command registration matches implemented handlers.
- Test unknown commands and malformed messages.
- Check async error handling and timeout/retry behavior.
- Confirm user-facing error messages are safe and actionable.

## Response Format

When reporting work, use:

```markdown
Changes made:
- <bullet list of concrete edits>

Verification:
- <what was tested or what still needs testing>

Next step:
- <single best follow-up action>
```

## SePay + VietQR (thanh toán theo gói)

- QR động: dùng URL ảnh `https://qr.sepay.vn/img?acc=&bank=&amount=&des=` — khi quét, app ngân hàng điền đúng số tiền và nội dung. Tài liệu: [Tạo QR Code — SePay Dev](https://developer.sepay.vn/en/tien-ich-khac/tao-qr-code).
- [Tích hợp Telegram trên SePay](https://docs.sepay.vn/tich-hop-telegram.html) là kênh **báo có giao dịch** vào nhóm Telegram; khác với việc bot tự `sendMessage` / `sendPhoto` hướng dẫn + QR.
- Cấu hình qua biến môi trường: `SEPAY_BANK_ACCOUNT`, `SEPAY_BANK_NAME` (khớp tên ngân hàng SePay). `TELEGRAM_BOT_TOKEN` bắt buộc.
- Gói 0đ: chỉ tin nhắn xác nhận, không gửi QR.

### Xác nhận thanh toán (SePay WebHooks)

- Cấu hình URL POST trên SePay (vd: `https://your-domain/webhooks/sepay`). Dữ liệu: [tích hợp WebHooks](https://docs.sepay.vn/tich-hop-webhooks.html).
- Phản hồi `{"success": true}` và HTTP 200 (hoặc 201 tùy kiểu chứng thực) để SePay coi là thành công.
- Parse `content` / `description` khớp mã đặt trong nội dung CK (vd `BOT PLUS <telegram_user_id>`), khớp `transferType === "in"`, `transferAmount` với giá gói, và (nếu có) `SEPAY_BANK_ACCOUNT` với `accountNumber`.
- Chống trùng: lưu `id` giao dịch SePay sau khi gửi Telegram thành công; nên dùng DB/Redis khi chạy production.
- Nên bật chứng thực API Key và đặt `SEPAY_WEBHOOK_API_KEY`; có thể whitelist IP SePay theo tài liệu.

## Additional Resources

- Usage examples: [examples.md](examples.md)
