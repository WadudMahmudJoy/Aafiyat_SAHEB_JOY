import "server-only";

// Dedicated transactional mail relay. The provider must suppress link tracking and body logging.
export function customerMailer() {
  const url = new URL(process.env.CUSTOMER_MAIL_URL ?? "");
  const key = process.env.CUSTOMER_MAIL_KEY;
  const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      !key || key.length < 32 || key === process.env.BETTER_AUTH_SECRET) throw new Error("Mail unavailable");
  return async (to: string, purpose: "verify" | "reset", token: string) => {
    const page = purpose === "verify" ? "verify" : "reset-password";
    const link = origin + "/account/" + page + "#" + token;
    const response = await fetch(url, { method: "POST", redirect: "error", cache: "no-store",
      signal: AbortSignal.timeout(5000), headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({ to, template: purpose, link, expiresMinutes: 30 }) });
    if (!response.ok) throw new Error("Mail unavailable");
  };
}
