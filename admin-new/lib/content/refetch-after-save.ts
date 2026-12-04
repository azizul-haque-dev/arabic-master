import type { ContentActionResult } from "@/lib/content/action-result";

export async function refetchAfterSave<T>(
  savedData: T,
  refetch: () => Promise<ContentActionResult<T>>,
): Promise<{ data: T; refreshError?: string }> {
  try {
    const result = await refetch();
    return result.success
      ? { data: result.data }
      : { data: savedData, refreshError: result.error };
  } catch (error) {
    return {
      data: savedData,
      refreshError:
        error instanceof Error
          ? error.message
          : "Unable to refresh the saved content.",
    };
  }
}
