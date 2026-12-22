import { env } from "../config/env.js";

const RESEND_API_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "KrishiHaat <onboarding@resend.dev>";

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export const sendPasswordResetEmail = async ({
  to,
  name,
  resetUrl,
  expiresMinutes,
}: {
  to: string;
  name?: string;
  resetUrl: string;
  expiresMinutes: number;
}) => {
  if (!env.RESEND_API_KEY) {
    throw new Error(
      "Password reset email is not configured: RESEND_API_KEY is missing",
    );
  }

  const displayName = name?.trim() || "there";
  const safeName = escapeHtml(displayName);
  const safeUrl = escapeHtml(resetUrl);
  const from = env.EMAIL_FROM?.trim() || DEFAULT_FROM;

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; margin: 0 auto; color: #1f2937;">
      <h2 style="color: #14532d;">Reset your KrishiHaat password</h2>
      <p>Hi ${safeName},</p>
      <p>We received a request to reset the password for your KrishiHaat account.</p>
      <p style="margin: 28px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #14532d; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 10px; font-weight: bold;">
          Reset password
        </a>
      </p>
      <p>This link expires in ${expiresMinutes} minutes. If the button does not work, copy and paste this link into your browser:</p>
      <p style="word-break: break-all; color: #4b5563;">${safeUrl}</p>
      <p>If you did not request a password reset, you can safely ignore this email.</p>
      <p style="margin-top: 28px; color: #6b7280; font-size: 13px;">KrishiHaat — Farm-to-Home Harvest Pre-Order</p>
    </div>
  `.trim();

  const text = [
    `Hi ${displayName},`,
    "",
    "We received a request to reset the password for your KrishiHaat account.",
    "",
    `Reset your password: ${resetUrl}`,
    "",
    `This link expires in ${expiresMinutes} minutes.`,
    "If you did not request a password reset, you can safely ignore this email.",
  ].join("\n");

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Reset your KrishiHaat password",
      html,
      text,
    }),
  });

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    console.error("[email] Resend request failed", {
      status: response.status,
      details: details.slice(0, 500),
    });
    throw new Error("Could not send password reset email");
  }
};
