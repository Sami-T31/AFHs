import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/backend";
import { createAvsForm, listHospitalAvsForms, listIncomingAvsForms, updateIncomingAvsStatus } from "./api";
import type { CreateAvsFormInput, IncomingAvsUpdateStatus } from "./api";

export function useHospitalAvsFormsQuery(hospitalProfileId?: string, enabled = true) {
  return useQuery({
    queryKey: hospitalProfileId ? queryKeys.avsForms.sentByHospitalProfileId(hospitalProfileId) : queryKeys.avsForms.sent,
    queryFn: () => listHospitalAvsForms(hospitalProfileId!),
    enabled: Boolean(hospitalProfileId) && enabled,
  });
}

export function useIncomingAvsFormsQuery(afhProfileId?: string, enabled = true) {
  return useQuery({
    queryKey: afhProfileId ? queryKeys.avsForms.incomingByAfhProfileId(afhProfileId) : queryKeys.avsForms.incoming,
    queryFn: () => listIncomingAvsForms(afhProfileId!),
    enabled: Boolean(afhProfileId) && enabled,
  });
}

export function useCreateAvsFormMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateAvsFormInput) => createAvsForm(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.avsForms.sent });
      queryClient.invalidateQueries({ queryKey: queryKeys.avsForms.incoming });
    },
  });
}

export function useUpdateIncomingAvsStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { avsFormId: string; status: IncomingAvsUpdateStatus }) =>
      updateIncomingAvsStatus(input.avsFormId, input.status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.avsForms.incoming });
      queryClient.invalidateQueries({ queryKey: queryKeys.avsForms.sent });
    },
  });
}
