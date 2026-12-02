import type { Metadata } from "next";
import { LoginForm } from "@/components/features/auth/login-form";
export const metadata: Metadata = {
  title: "Sign in — Arabic Master",
  description: "Sign in to access your Arabic Master account.",
};

interface LoginPageProps {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { returnTo } = await searchParams;
  return <LoginForm returnTo={Array.isArray(returnTo) ? returnTo[0] : returnTo} />;
}
