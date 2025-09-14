import crypto from "crypto";

export function verifyTelegramAuth(initData: Record<string, string>, botToken: string): boolean {
  const { hash, ...data } = initData;

  // Step 1: sort keys alphabetically
  const dataCheckString = Object.keys(data)
    .sort()
    .map((key) => `${key}=${data[key]}`)
    .join("\n");

  // Step 2: create secret key from bot token
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();

  // Step 3: calculate HMAC
  const computedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  // Step 4: compare
  return computedHash === hash;
}