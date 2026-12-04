import crypto from "node:crypto";
import nodemailer from "nodemailer";
import type { Prisma } from "../generated/prisma/client.js";
import prisma from "../lib/prisma.js";
import { ApiError } from "../utils/apiError.js";

const OTP_TTL_MINUTES = 10;

function buildOtpEmailContent(code: string) {
  const subject = "Verify your email address";
  const text = [
    "Verify your email address",
    "",
    "To finish setting up your 2nd Home account, we just need to make sure this email address is yours.",
    "",
    `To verify your email address use this security code: ${code}`,
    "",
    `This code expires in ${OTP_TTL_MINUTES} minutes. If you didn't request this code, you can safely ignore this email. Someone else might have typed your email address by mistake.`,
    "",
    "Thanks,",
    "The 2nd Home team",
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px 16px; color: #1f2328; line-height: 1.6;">
      <p style="margin: 0 0 6px; font-size: 13px; color: #6e7781;">2nd Home</p>
      <h1 style="margin: 0 0 20px; font-size: 26px; font-weight: 400; color: #0f5c54;">Verify your email address</h1>
      <p style="margin: 0 0 14px; font-size: 14px;">
        To finish setting up your 2nd Home account, we just need to make sure this email address is yours.
      </p>
      <p style="margin: 0 0 14px; font-size: 14px;">
        To verify your email address use this security code: <strong style="font-size: 16px; letter-spacing: 0.5px;">${code}</strong>
      </p>
      <p style="margin: 0 0 20px; font-size: 14px; color: #444;">
        This code expires in ${OTP_TTL_MINUTES} minutes. If you didn&apos;t request this code, you can safely ignore this email. Someone else might have typed your email address by mistake.
      </p>
      <p style="margin: 0; font-size: 14px;">
        Thanks,<br />
        The 2nd Home team
      </p>
    </div>
  `;

  return { subject, text, html };
}

async function deliverOtpEmail(email: string, code: string): Promise<void> {
  const { subject, text, html } = buildOtpEmailContent(code);
  const fromEmail = process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@2ndhome.app";

  // 1. Prefer HTTPS API providers (Resend / Brevo) on cloud hosts like Render where SMTP ports are blocked
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `2nd Home <${fromEmail}>`,
        to: [email],
        subject,
        text,
        html,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new ApiError(502, `Failed to send verification email (${res.status}): ${errBody}`);
    }
    return;
  }

  const brevoKey = process.env.BREVO_API_KEY;
  if (brevoKey) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "2nd Home", email: fromEmail },
        to: [{ email }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new ApiError(502, `Failed to send verification email (${res.status}): ${errBody}`);
    }
    return;
  }

  // 2. Fallback to Nodemailer SMTP (for local development / hosts allowing outbound SMTP)
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass || !from) {
    throw new ApiError(
      500,
      "Email service is not configured. Set BREVO_API_KEY, RESEND_API_KEY, or SMTP credentials."
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  await transporter.sendMail({
    from: `"2nd Home" <${from}>`,
    replyTo: from,
    to: email,
    subject,
    headers: {
      "X-Entity-Ref-ID": crypto.randomUUID(),
    },
    text,
    html,
  });
}

export async function requestEmailOtp(rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });

  // Active APPROVED or PENDING users cannot re-register; REMOVED/REJECTED can verify to rejoin
  if (existing && existing.status !== "REMOVED" && existing.status !== "REJECTED") {
    throw new ApiError(409, "An account with this email already exists");
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.emailOtp.deleteMany({ where: { email } });
  await prisma.emailOtp.create({
    data: { email, code, expiresAt },
  });

  await deliverOtpEmail(email, code);
  return { email, expiresInMinutes: OTP_TTL_MINUTES };
}

export async function verifyEmailOtp(
  rawEmail: string,
  rawCode: string,
  tx?: Prisma.TransactionClient
) {
  const db = tx ?? prisma;
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.trim();

  const record = await db.emailOtp.findFirst({
    where: {
      email,
      code,
      verified: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record) {
    throw new ApiError(400, "Invalid or expired email verification code");
  }

  await db.emailOtp.update({
    where: { id: record.id },
    data: { verified: true },
  });
}
