"use server";

import { getBackendApiUrl } from "@/lib/auth/backend-url";
import { sendEmail } from "@/actions/auth/send.email-action";
import { ForgotPasswordFormValues, forgotPasswordSchema } from "@/schemas/auth.shema";
import { z } from "zod";

export type ForgotPasswordActionResult =
  | { success: true; message: string }
  | {
    success: false;
    message: string;
    fieldErrors?: Partial<Record<keyof ForgotPasswordFormValues, string[]>>;
  };

const GENERIC_SUCCESS_MESSAGE =
  "If an account exists for this email, you'll receive a reset link shortly. Check your inbox and spam folder.";
const DEFAULT_ERROR_MESSAGE =
  "Unable to process your request right now. Please try again.";
const EMAIL_CONFIGURATION_ERROR =
  "Password reset email is temporarily unavailable. Please contact support.";

const apiResponseSchema = z.object({
  data: z.object({ resetToken: z.string().nullable() }),
});

export async function forgotPasswordAction(
  input: unknown,
): Promise<ForgotPasswordActionResult> {
  const parsedInput = forgotPasswordSchema.safeParse(input);

  if (!parsedInput.success) {
    const fieldErrors: Partial<Record<keyof ForgotPasswordFormValues, string[]>> = {};
    for (const issue of parsedInput.error.issues) {
      const field = issue.path[0];
      if (field === "email") {
        fieldErrors[field] ??= [];
        fieldErrors[field].push(issue.message);
      }
    }
    return {
      success: false,
      message: "Please correct the highlighted field.",
      fieldErrors,
    };
  }

  const handoffSecret = process.env.PASSWORD_RESET_HANDOFF_SECRET?.trim();
  const appBaseUrl =
    process.env.APP_BASE_URL?.trim() ||
    (process.env.NODE_ENV === "production"
      ? undefined
      : "http://localhost:3000");
  if (
    !process.env.GMAIL_USER?.trim() ||
    !process.env.GMAIL_PASS?.replace(/\s+/g, "") ||
    !appBaseUrl ||
    (process.env.NODE_ENV === "production" && !process.env.APP_BASE_URL?.trim())
  ) {
    console.error("[Auth] Password reset email settings are not configured.");
    return { success: false, message: EMAIL_CONFIGURATION_ERROR };
  }
  try {
    const resetUrl = new URL("/reset-password", appBaseUrl);
    if (
      (resetUrl.protocol !== "http:" && resetUrl.protocol !== "https:") ||
      (process.env.NODE_ENV === "production" && resetUrl.protocol !== "https:")
    ) {
      return { success: false, message: EMAIL_CONFIGURATION_ERROR };
    }
  } catch {
    return { success: false, message: EMAIL_CONFIGURATION_ERROR };
  }
  if (!handoffSecret || handoffSecret.length < 32) {
    console.error("[Auth] Password reset handoff secret is not configured.");
    return { success: false, message: EMAIL_CONFIGURATION_ERROR };
  }

  const apiUrl = getBackendApiUrl();

  try {
    const response = await fetch(`${apiUrl}/auth/forgot-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-password-reset-handoff": handoffSecret,
      },
      body: JSON.stringify(parsedInput.data),
      cache: "no-store",
    });

    if (response.status === 429) {
      return {
        success: false,
        message: "Too many requests. Please wait a moment and try again.",
      };
    }
    if (!response.ok) {
      console.error(
        `[Auth] Password reset request failed with HTTP ${response.status}.`,
      );
      return { success: false, message: DEFAULT_ERROR_MESSAGE };
    }

    let body: z.infer<typeof apiResponseSchema>;
    try {
      const parsedBody = apiResponseSchema.safeParse(await response.json());
      if (!parsedBody.success) {
        console.error("[Auth] Password reset API returned an invalid response.");
        return { success: false, message: DEFAULT_ERROR_MESSAGE };
      }
      body = parsedBody.data;
    } catch (error) {
      console.error("[Auth] Unable to read password reset response:", error);
      return { success: false, message: DEFAULT_ERROR_MESSAGE };
    }

    if (body.data.resetToken) {
      const resetUrl = new URL("/reset-password", appBaseUrl);
      resetUrl.searchParams.set("token", body.data.resetToken);
      const resetLink = resetUrl.toString();
      const emailResult = await sendEmail({
        to: parsedInput.data.email,
        subject: "Reset your Arabic Master password",
        text: [
          "We received a request to reset your Arabic Master password.",
          `Use this one-time link to choose a new password: ${resetLink}`,
          "If you did not request this, you can ignore this email.",
        ].join("\n\n"),
        html: `<p>We received a request to reset your Arabic Master password.</p><p><a href="${resetLink}">Choose a new password</a></p><p>If you did not request this, you can ignore this email.</p>`,
      });
      if (!emailResult.success) {
        console.error(
          "[Auth] Password reset email delivery failed:",
          emailResult.error,
        );
        if (emailResult.code === "CONFIGURATION_ERROR") {
          return { success: false, message: EMAIL_CONFIGURATION_ERROR };
        }
      }
    }

    return {
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    };
  } catch (error) {
    console.error("[Auth] Password reset request failed:", error);
    return { success: false, message: DEFAULT_ERROR_MESSAGE };
  }
}