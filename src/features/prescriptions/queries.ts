import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/backend";
import {
  createPrescription,
  getPharmacyProfileByUserId,
  listHospitalPrescriptions,
  listPharmacyDirectory,
  listPharmacyPrescriptions,
  updatePrescriptionStatus,
} from "./api";
import type { CreatePrescriptionInput, PharmacyPrescriptionUpdateStatus } from "./api";

export function usePharmacyDirectoryQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.pharmacyProfiles.directory,
    queryFn: listPharmacyDirectory,
    enabled,
  });
}

export function usePharmacyProfileByUserIdQuery(userId?: string) {
  return useQuery({
    queryKey: userId ? queryKeys.pharmacyProfiles.byUserId(userId) : queryKeys.pharmacyProfiles.byUserId("unknown"),
    queryFn: () => getPharmacyProfileByUserId(userId!),
    enabled: Boolean(userId),
  });
}

export function useHospitalPrescriptionsQuery(hospitalProfileId?: string, enabled = true) {
  return useQuery({
    queryKey: hospitalProfileId
      ? queryKeys.prescriptions.sentByHospitalProfileId(hospitalProfileId)
      : queryKeys.prescriptions.hospital,
    queryFn: () => listHospitalPrescriptions(hospitalProfileId!),
    enabled: Boolean(hospitalProfileId) && enabled,
  });
}

export function usePharmacyPrescriptionsQuery(pharmacyProfileId?: string, enabled = true) {
  return useQuery({
    queryKey: pharmacyProfileId
      ? queryKeys.prescriptions.incomingByPharmacyProfileId(pharmacyProfileId)
      : queryKeys.prescriptions.pharmacy,
    queryFn: () => listPharmacyPrescriptions(pharmacyProfileId!),
    enabled: Boolean(pharmacyProfileId) && enabled,
  });
}

export function useCreatePrescriptionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreatePrescriptionInput) => createPrescription(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.prescriptions.hospital });
      queryClient.invalidateQueries({ queryKey: queryKeys.prescriptions.pharmacy });
    },
  });
}

export function useUpdatePrescriptionStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { prescriptionId: string; status: PharmacyPrescriptionUpdateStatus }) =>
      updatePrescriptionStatus(input.prescriptionId, input.status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.prescriptions.pharmacy });
      queryClient.invalidateQueries({ queryKey: queryKeys.prescriptions.hospital });
    },
  });
}
