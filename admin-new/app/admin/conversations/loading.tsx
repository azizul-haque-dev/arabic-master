import { AdminListSkeleton } from "@/components/layout/admin-skeletons";

export default function Loading() {
  return <AdminListSkeleton rows={5} actionWidth="w-48" />;
}
