import { useMutation, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/backend";
import { getAdminWorkflowCounts, listAdminWorkflowEvents, runCp14Seed } from "./api";

export function useAdminWorkflowCountsQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.admin.workflowCounts,
    queryFn: getAdminWorkflowCounts,
    enabled,
  });
}

export function useAdminWorkflowEventsQuery(maxRows = 100, enabled = true) {
  const safeMaxRows = Math.max(1, Math.min(maxRows, 500));

  return useQuery({
    queryKey: queryKeys.admin.workflowEvents(safeMaxRows),
    queryFn: () => listAdminWorkflowEvents(safeMaxRows),
    enabled,
  });
}

export function useRunCp14SeedMutation() {
  return useMutation({
    mutationFn: (input?: { resetExisting?: boolean }) => runCp14Seed(input?.resetExisting ?? false),
  });
}
