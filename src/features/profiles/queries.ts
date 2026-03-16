import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/backend";
import { getProfileByUserId, updateMyProfile } from "./api";
import type { TablesUpdate } from "@/integrations/supabase/types";

export function useProfileByUserIdQuery(userId?: string) {
  return useQuery({
    queryKey: userId ? queryKeys.profiles.byUserId(userId) : queryKeys.profiles.me,
    queryFn: () => getProfileByUserId(userId!),
    enabled: Boolean(userId),
  });
}

export function useUpdateMyProfileMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (updates: TablesUpdate<"profiles">) => {
      if (!userId) {
        throw new Error("userId is required");
      }
      return updateMyProfile(userId, updates);
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.profiles.byUserId(profile.user_id), profile);
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles.me });
    },
  });
}

