import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/backend";
import { getAFHProfileByUserId, listAFHPhotos, listAFHProfiles, upsertAFHProfile } from "./api";
import type { UpsertAFHProfileInput } from "./api";

export function useAFHProfilesListQuery() {
  return useQuery({
    queryKey: queryKeys.afhProfiles.list,
    queryFn: listAFHProfiles,
  });
}

export function useAFHProfileByUserIdQuery(userId?: string) {
  return useQuery({
    queryKey: userId ? queryKeys.afhProfiles.byUserId(userId) : queryKeys.afhProfiles.list,
    queryFn: () => getAFHProfileByUserId(userId!),
    enabled: Boolean(userId),
  });
}

export function useAFHPhotosQuery(profileId?: string) {
  return useQuery({
    queryKey: profileId ? queryKeys.afhPhotos.byProfileId(profileId) : queryKeys.afhPhotos.all,
    queryFn: () => listAFHPhotos(profileId!),
    enabled: Boolean(profileId),
  });
}

export function useUpsertAFHProfileMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: Omit<UpsertAFHProfileInput, "userId">) => {
      if (!userId) {
        throw new Error("userId is required");
      }
      return upsertAFHProfile({ ...input, userId });
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.afhProfiles.byId(profile.id), profile);
      queryClient.setQueryData(queryKeys.afhProfiles.byUserId(profile.user_id), profile);
      queryClient.invalidateQueries({ queryKey: queryKeys.afhProfiles.list });
    },
  });
}
