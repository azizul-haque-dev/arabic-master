import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminAuthBoundary>{children}</AdminAuthBoundary>;
}
