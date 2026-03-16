import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/backend";
import {
  addPatientFavorite,
  getPatientProfileByUserId,
  listPatientFavorites,
  removePatientFavorite,
} from "./api";

export function usePatientProfileByUserIdQuery(userId?: string) {
  return useQuery({
    queryKey: userId ? queryKeys.patientProfiles.byUserId(userId) : queryKeys.patientProfiles.byUserId("unknown"),
    queryFn: () => getPatientProfileByUserId(userId!),
    enabled: Boolean(userId),
  });
}

export function usePatientFavoritesQuery(patientProfileId?: string, enabled = true) {
  return useQuery({
    queryKey: patientProfileId ? queryKeys.favorites.byPatientProfileId(patientProfileId) : queryKeys.favorites.mine,
    queryFn: () => listPatientFavorites(patientProfileId!),
    enabled: Boolean(patientProfileId) && enabled,
  });
}

export function useAddPatientFavoriteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { patientProfileId: string; afhProfileId: string }) =>
      addPatientFavorite(input.patientProfileId, input.afhProfileId),
    onSuccess: (_, input) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites.byPatientProfileId(input.patientProfileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites.mine });
    },
  });
}

export function useRemovePatientFavoriteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { patientProfileId: string; afhProfileId: string }) =>
      removePatientFavorite(input.patientProfileId, input.afhProfileId),
    onSuccess: (_, input) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites.byPatientProfileId(input.patientProfileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites.mine });
    },
  });
}
