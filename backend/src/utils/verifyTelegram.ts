import crypto from "crypto";

export function verifyTelegramAuth(initData: Record<string, string | string[]>, botToken: string): boolean {
  const data = { ...initData };

  const hash = data.hash as string;
  delete data.hash;

  // Step 1: build data-check string
  const dataCheckString = Object.keys(data)
    .sort()
    .map((key) => `${key}=${data[key]}`)
    .join("\n");

  // Step 2: create secret key
  const secretKey = crypto.createHmac("sha256", "WebAppData")
    .update(botToken)
    .digest();

  // Step 3: compute HMAC
  const computedHash = crypto.createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  return computedHash === hash;
}