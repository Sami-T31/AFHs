export const queryKeys = {
  auth: {
    session: ["auth", "session"] as const,
    currentUser: ["auth", "currentUser"] as const,
  },
  profiles: {
    me: ["profiles", "me"] as const,
    byUserId: (userId: string) => ["profiles", "byUserId", userId] as const,
  },
  hospitalProfiles: {
    byUserId: (userId: string) => ["hospital_profiles", "byUserId", userId] as const,
  },
  pharmacyProfiles: {
    byUserId: (userId: string) => ["pharmacy_profiles", "byUserId", userId] as const,
    directory: ["pharmacy_profiles", "directory"] as const,
  },
  patientProfiles: {
    byUserId: (userId: string) => ["patient_profiles", "byUserId", userId] as const,
  },
  afhProfiles: {
    list: ["afh_profiles", "list"] as const,
    byId: (profileId: string) => ["afh_profiles", "byId", profileId] as const,
    byUserId: (userId: string) => ["afh_profiles", "byUserId", userId] as const,
  },
  afhPhotos: {
    all: ["afh_photos", "all"] as const,
    byProfileId: (profileId: string) => ["afh_photos", "byProfileId", profileId] as const,
  },
  referrals: {
    sent: ["referrals", "sent"] as const,
    incoming: ["referrals", "incoming"] as const,
    incomingByAfhProfileId: (afhProfileId: string) => ["referrals", "incoming", afhProfileId] as const,
  },
  avsForms: {
    sent: ["avs_forms", "sent"] as const,
    incoming: ["avs_forms", "incoming"] as const,
    sentByHospitalProfileId: (hospitalProfileId: string) => ["avs_forms", "sent", hospitalProfileId] as const,
    incomingByAfhProfileId: (afhProfileId: string) => ["avs_forms", "incoming", afhProfileId] as const,
  },
  prescriptions: {
    hospital: ["prescriptions", "hospital"] as const,
    pharmacy: ["prescriptions", "pharmacy"] as const,
    sentByHospitalProfileId: (hospitalProfileId: string) => ["prescriptions", "hospital", hospitalProfileId] as const,
    incomingByPharmacyProfileId: (pharmacyProfileId: string) => ["prescriptions", "pharmacy", pharmacyProfileId] as const,
  },
  favorites: {
    mine: ["favorites", "mine"] as const,
    byPatientProfileId: (patientProfileId: string) => ["favorites", "byPatientProfileId", patientProfileId] as const,
  },
  admin: {
    workflowCounts: ["admin", "workflowCounts"] as const,
    workflowEvents: (maxRows: number) => ["admin", "workflowEvents", maxRows] as const,
  },
};
