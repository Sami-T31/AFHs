import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { assertMaxLength, normalizeAppError } from "@/lib/backend";

export type AFHProfile = Tables<"afh_profiles">;
export type AFHPhoto = Tables<"afh_photos">;

export interface UpsertAFHProfileInput {
  profileId?: string;
  userId: string;
  name: string;
  description: string;
  address: string;
  phone: string;
  license_number: string;
  monthly_rate: number;
  services: string[];
  beds_total?: number;
  beds_available?: number;
  beds_ready_today?: number;
}

export async function getAFHProfileByUserId(userId: string) {
  const { data, error } = await supabase
    .from("afh_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw normalizeAppError(error, "Unable to load AFH profile");
  }

  return data;
}

export async function listAFHProfiles() {
  const { data, error } = await supabase
    .from("afh_profiles")
    .select("*")
    .order("verified", { ascending: false })
    .order("beds_available", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    throw normalizeAppError(error, "Unable to load AFH profiles");
  }

  return data;
}

export async function getSignedPhotoUrl(storagePath: string, expiresIn = 3600): Promise<string> {
  const { data, error } = await supabase.storage
    .from("afh-photos")
    .createSignedUrl(storagePath, expiresIn);

  if (error || !data?.signedUrl) {
    throw normalizeAppError(error ?? { message: "Failed to generate signed URL" }, "Unable to generate photo URL");
  }

  return data.signedUrl;
}

export async function listAFHPhotos(profileId: string) {
  const { data, error } = await supabase
    .from("afh_photos")
    .select("*")
    .eq("profile_id", profileId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw normalizeAppError(error, "Unable to load AFH photos");
  }

  const withSignedUrls = await Promise.all(
    (data ?? []).map(async (photo) => ({
      ...photo,
      signedUrl: await getSignedPhotoUrl(photo.storage_path).catch(() => ""),
    }))
  );

  return withSignedUrls;
}

export async function upsertAFHProfile(input: UpsertAFHProfileInput) {
  assertMaxLength(input.name, 500, "Name");
  assertMaxLength(input.description, 5000, "Description");
  assertMaxLength(input.address, 1000, "Address");
  assertMaxLength(input.phone, 50, "Phone");
  assertMaxLength(input.license_number, 100, "License number");

  const payload: TablesInsert<"afh_profiles"> = {
    user_id: input.userId,
    name: input.name,
    description: input.description,
    address: input.address,
    phone: input.phone,
    license_number: input.license_number,
    monthly_rate: input.monthly_rate,
    services: input.services,
  };

  if (typeof input.beds_total === "number") {
    payload.beds_total = input.beds_total;
  }
  if (typeof input.beds_available === "number") {
    payload.beds_available = input.beds_available;
  }
  if (typeof input.beds_ready_today === "number") {
    payload.beds_ready_today = input.beds_ready_today;
  }

  if (input.profileId) {
    const { data, error } = await supabase
      .from("afh_profiles")
      .update(payload)
      .eq("id", input.profileId)
      .select("*")
      .single();

    if (error) {
      throw normalizeAppError(error, "Unable to update AFH profile");
    }

    return data;
  }

  const { data, error } = await supabase
    .from("afh_profiles")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to create AFH profile");
  }

  return data;
}

const ALLOWED_PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif"];
const ALLOWED_PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;

export async function uploadAFHPhoto(userId: string, file: File) {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!ALLOWED_PHOTO_EXTENSIONS.includes(ext)) {
    throw normalizeAppError(
      { message: `File type .${ext} is not allowed. Accepted: ${ALLOWED_PHOTO_EXTENSIONS.join(", ")}` },
      "Invalid file type"
    );
  }
  if (!ALLOWED_PHOTO_MIME_TYPES.includes(file.type)) {
    throw normalizeAppError(
      { message: `MIME type ${file.type} is not allowed. Accepted: ${ALLOWED_PHOTO_MIME_TYPES.join(", ")}` },
      "Invalid file type"
    );
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    throw normalizeAppError(
      { message: `File size ${(file.size / 1024 / 1024).toFixed(1)}MB exceeds the 5MB limit` },
      "File too large"
    );
  }

  const storagePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("afh-photos")
    .upload(storagePath, file, {
      contentType: file.type,
    });

  if (uploadError) {
    throw normalizeAppError(uploadError, "Unable to upload AFH photo");
  }

  const { data: signedUrlData, error: signedUrlError } = await supabase.storage
    .from("afh-photos")
    .createSignedUrl(storagePath, 3600);

  if (signedUrlError || !signedUrlData?.signedUrl) {
    throw normalizeAppError(signedUrlError ?? { message: "Failed to generate signed URL" }, "Unable to generate photo URL");
  }

  return {
    storagePath,
    publicUrl: signedUrlData.signedUrl,
  };
}

export async function insertAFHPhotoRecord(input: {
  profileId: string;
  userId: string;
  storagePath: string;
  sortOrder: number;
  caption?: string;
}) {
  const payload: TablesInsert<"afh_photos"> = {
    profile_id: input.profileId,
    user_id: input.userId,
    storage_path: input.storagePath,
    sort_order: input.sortOrder,
    caption: input.caption ?? "",
  };

  const { data, error } = await supabase
    .from("afh_photos")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    throw normalizeAppError(error, "Unable to save AFH photo record");
  }

  return data;
}

export async function deleteAFHPhoto(storagePath: string) {
  const { error: storageError } = await supabase.storage
    .from("afh-photos")
    .remove([storagePath]);

  if (storageError) {
    throw normalizeAppError(storageError, "Unable to delete AFH photo from storage");
  }

  const { error: rowError } = await supabase
    .from("afh_photos")
    .delete()
    .eq("storage_path", storagePath);

  if (rowError) {
    throw normalizeAppError(rowError, "Unable to delete AFH photo record");
  }
}
