import { Skeleton } from "@/components/ui/skeleton";

export function LearningGridSkeleton() {
  return (
    <div
      className="mx-auto grid max-w-container-max grid-cols-1 gap-5 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8"
      aria-hidden="true"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <Skeleton
          key={index}
          className="h-44 rounded-2xl"
        />
      ))}
    </div>
  );
}
