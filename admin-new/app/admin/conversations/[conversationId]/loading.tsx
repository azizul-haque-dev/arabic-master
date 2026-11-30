import { AdminDetailSkeleton } from "@/components/layout/admin-skeletons";

export default function Loading() {
  return <AdminDetailSkeleton withAside={false} panels={3} />;
}
