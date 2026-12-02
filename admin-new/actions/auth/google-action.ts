"use server";

import { redirect } from "next/navigation";
import { getBackendApiUrl } from "@/lib/auth/backend-url";
import { getSafeReturnTo } from "@/lib/auth/redirect";

export async function googleAuthAction(formData: FormData) {
  const url = getBackendApiUrl();
  const authUrl = new URL(`${url}/auth/google`);
  const returnTo = getSafeReturnTo(formData.get("returnTo"));
  if (returnTo) authUrl.searchParams.set("returnTo", returnTo);
  redirect(authUrl.toString());
}
