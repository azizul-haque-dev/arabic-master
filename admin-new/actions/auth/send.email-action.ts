import nodemailer from "nodemailer";
import type { SentMessageInfo } from "nodemailer";

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

export type SendEmailResult =
  | { success: true; info: SentMessageInfo }
  | {
      success: false;
      code: "CONFIGURATION_ERROR" | "DELIVERY_ERROR";
      error: string;
    };

// Keep this as a server-side helper, not a Server Action accepting arbitrary mail.
export async function sendEmail({
  to,
  subject,
  html,
  text,
}: SendEmailInput): Promise<SendEmailResult> {
  const user = process.env.GMAIL_USER?.trim();
  const password = process.env.GMAIL_PASS?.replace(/\s+/g, "");

  if (!user || !password) {
    return {
      success: false,
      code: "CONFIGURATION_ERROR",
      error: "Missing Gmail credentials in environment variables.",
    };
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass: password },
  });

  try {
    const info = await transporter.sendMail({
      from: user,
      to,
      subject,
      html,
      ...(text ? { text } : {}),
    });

    return { success: true, info };
  } catch (error) {
    console.error("Error sending email:", error);
    return {
      success: false,
      code: "DELIVERY_ERROR",
      error:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while sending email.",
    };
  } finally {
    transporter.close();
  }
}