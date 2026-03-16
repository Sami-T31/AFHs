import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/backend";
import { createReferral, getHospitalProfileByUserId, listIncomingReferrals, listSentReferrals, updateReferralStatus } from "./api";
import type { CreateReferralInput, UpdateReferralStatusInput } from "./api";

export function useHospitalProfileByUserIdQuery(userId?: string) {
  return useQuery({
    queryKey: userId ? queryKeys.hospitalProfiles.byUserId(userId) : queryKeys.hospitalProfiles.byUserId("unknown"),
    queryFn: () => getHospitalProfileByUserId(userId!),
    enabled: Boolean(userId),
  });
}

export function useSentReferralsQuery(hospitalProfileId?: string, enabled = true) {
  return useQuery({
    queryKey: hospitalProfileId ? queryKeys.referrals.sent : queryKeys.referrals.sent,
    queryFn: () => listSentReferrals(hospitalProfileId!),
    enabled: Boolean(hospitalProfileId) && enabled,
  });
}

export function useIncomingReferralsQuery(afhProfileId?: string, enabled = true) {
  return useQuery({
    queryKey: afhProfileId ? queryKeys.referrals.incomingByAfhProfileId(afhProfileId) : queryKeys.referrals.incoming,
    queryFn: () => listIncomingReferrals(afhProfileId!),
    enabled: Boolean(afhProfileId) && enabled,
  });
}

export function useCreateReferralMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateReferralInput) => createReferral(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.referrals.sent });
      queryClient.invalidateQueries({ queryKey: queryKeys.referrals.incoming });
    },
  });
}

export function useUpdateReferralStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateReferralStatusInput) => updateReferralStatus(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.referrals.incoming });
      queryClient.invalidateQueries({ queryKey: queryKeys.referrals.sent });
    },
  });
}
