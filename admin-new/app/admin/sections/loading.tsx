import { AdminListSkeleton } from "@/components/layout/admin-skeletons";

export default function Loading() {
  return <AdminListSkeleton rows={4} actionWidth="w-40" />;
}