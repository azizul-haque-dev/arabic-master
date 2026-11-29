import {
  getAuthSession,
  isAccessTokenExpiredOrNearExpiry,
} from "@/lib/auth/session";
import { getLearnerOverview } from "@/lib/data/learner";
import { NavbarAuthClient } from "./navbar-auth-client";

export async function NavbarAuthSlot() {
  const { accessToken, refreshToken, user } = await getAuthSession();
  const accessTokenExpired =
    !accessToken || isAccessTokenExpiredOrNearExpiry(accessToken, 30);
  const needsSessionRefresh = accessTokenExpired && Boolean(refreshToken);
  const initialUser = accessTokenExpired && !needsSessionRefresh ? null : user ?? null;
  const overview =
    user && !accessTokenExpired ? await getLearnerOverview() : null;

  return (
    <NavbarAuthClient
      initialUser={initialUser}
      initialOverview={initialUser ? overview : null}
      needsSessionRefresh={needsSessionRefresh}
    />
  );
}
