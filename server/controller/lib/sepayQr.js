const SEPAY_QR_IMG = "https://qr.sepay.vn/img";

/**
 * URL ảnh QR VietQR qua SePay — quét app ngân hàng sẽ điền STK, ngân hàng, số tiền, nội dung.
 * @see https://developer.sepay.vn/en/tien-ich-khac/tao-qr-code
 */
export function buildSepayQrImageUrl({ account, bank, amountVnd, description }) {
  const params = new URLSearchParams();
  params.set("acc", String(account).replace(/\s/g, ""));
  params.set("bank", bank);
  if (amountVnd > 0) params.set("amount", String(Math.round(amountVnd)));
  if (description) params.set("des", description);
  return `${SEPAY_QR_IMG}?${params.toString()}`;
}

export function getSepayConfigFromEnv() {
  const account = process.env.SEPAY_BANK_ACCOUNT?.trim();
  const bank = process.env.SEPAY_BANK_NAME?.trim();
  return { account, bank, configured: Boolean(account && bank) };
}
