import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { SERVICES } from "@/data/mockData";
import { Camera, X, Upload, CheckCircle2, Save, Image as ImageIcon, Plus } from "lucide-react";
import { toast } from "sonner";
import { normalizeAppError } from "@/lib/backend";
import {
  deleteAFHPhoto,
  insertAFHPhotoRecord,
  upsertAFHProfile,
  uploadAFHPhoto,
} from "@/features/afh";

interface Photo {
  id: string;
  url: string;
  caption: string;
  storage_path: string;
}

interface ProfileData {
  name: string;
  description: string;
  address: string;
  phone: string;
  license_number: string;
  monthly_rate: number;
  services: string[];
}

interface AFHProfileEditorProps {
  profileId?: string;
  userId?: string;
  initialData?: ProfileData;
  initialPhotos?: Photo[];
  onSave?: () => void;
}

export function AFHProfileEditor({
  profileId,
  userId,
  initialData,
  initialPhotos = [],
  onSave,
}: AFHProfileEditorProps) {
  const [data, setData] = useState<ProfileData>(
    initialData || {
      name: "",
      description: "",
      address: "",
      phone: "",
      license_number: "",
      monthly_rate: 0,
      services: [],
    }
  );
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeProfileId, setActiveProfileId] = useState<string | undefined>(profileId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setActiveProfileId(profileId);
  }, [profileId]);

  const toggleService = (s: string) =>
    setData((prev) => ({
      ...prev,
      services: prev.services.includes(s)
        ? prev.services.filter((x) => x !== s)
        : [...prev.services, s],
    }));

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !userId) return;

    if (photos.length + files.length > 20) {
      toast.error("Maximum 20 photos allowed");
      return;
    }

    setUploading(true);
    try {
      let sortOrder = photos.length;
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) {
          toast.error(`${file.name} is not an image`);
          continue;
        }
        if (file.size > 5 * 1024 * 1024) {
          toast.error(`${file.name} exceeds 5MB limit`);
          continue;
        }

        const { storagePath, publicUrl } = await uploadAFHPhoto(userId, file);

        // Save photo record to DB
        if (activeProfileId) {
          await insertAFHPhotoRecord({
            profileId: activeProfileId,
            userId,
            storagePath,
            sortOrder,
          });
        }

        setPhotos((prev) => [
          ...prev,
          {
            id: storagePath,
            url: publicUrl,
            caption: "",
            storage_path: storagePath,
          },
        ]);
        sortOrder += 1;
      }
      toast.success("Photos uploaded!");
    } catch (err: unknown) {
      toast.error(normalizeAppError(err, "Upload failed").message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removePhoto = async (photo: Photo) => {
    try {
      await deleteAFHPhoto(photo.storage_path);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      toast.success("Photo removed");
    } catch (err: unknown) {
      toast.error(normalizeAppError(err, "Failed to remove photo").message);
    }
  };

  const handleSave = async () => {
    if (!userId) {
      toast.error("Please log in to save your profile");
      return;
    }

    setSaving(true);
    try {
      const savedProfile = await upsertAFHProfile({
        profileId: activeProfileId,
        userId,
        name: data.name,
        description: data.description,
        address: data.address,
        phone: data.phone,
        license_number: data.license_number,
        monthly_rate: data.monthly_rate,
        services: data.services,
      });

      setActiveProfileId(savedProfile.id);

      toast.success("Profile saved!");
      onSave?.();
    } catch (err: unknown) {
      toast.error(normalizeAppError(err, "Failed to save profile").message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Photo Gallery */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="font-semibold text-foreground">Photos</h3>
            <p className="text-sm text-muted-foreground">
              Upload up to 20 photos of your home ({photos.length}/20)
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || photos.length >= 20}
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Add Photos"}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={handlePhotoUpload}
          />
        </div>

        {photos.length === 0 ? (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-xl border-2 border-dashed border-border bg-secondary/50 p-12 text-center hover:border-primary/50 hover:bg-secondary transition-colors"
          >
            <Camera className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="font-medium text-foreground">Add photos of your home</p>
            <p className="text-sm text-muted-foreground mt-1">
              Rooms, common areas, exterior, yard • Max 5MB each
            </p>
          </button>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className="relative group rounded-lg overflow-hidden border border-border aspect-square"
              >
                <img
                  src={photo.url}
                  alt={photo.caption || "Home photo"}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/40 transition-colors flex items-center justify-center">
                  <button
                    onClick={() => removePhoto(photo)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
            {photos.length < 20 && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border-2 border-dashed border-border aspect-square flex flex-col items-center justify-center gap-1 text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
              >
                <ImageIcon className="h-6 w-6" />
                <span className="text-xs">Add More</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Description */}
      <div>
        <Label htmlFor="description">About Your Home</Label>
        <Textarea
          id="description"
          value={data.description}
          onChange={(e) => setData((prev) => ({ ...prev, description: e.target.value }))}
          placeholder="Describe your home, your care philosophy, the environment, and what makes your home special..."
          className="mt-1.5 min-h-[120px]"
          maxLength={2000}
        />
        <p className="text-xs text-muted-foreground mt-1">
          {data.description.length}/2000 characters
        </p>
      </div>

      {/* Basic Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="name">Home Name</Label>
          <Input
            id="name"
            value={data.name}
            onChange={(e) => setData((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="Evergreen Family Home"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            value={data.phone}
            onChange={(e) => setData((prev) => ({ ...prev, phone: e.target.value }))}
            placeholder="(206) 555-0142"
            className="mt-1.5"
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="address">Address</Label>
          <Input
            id="address"
            value={data.address}
            onChange={(e) => setData((prev) => ({ ...prev, address: e.target.value }))}
            placeholder="1234 Pine St, Seattle, WA 98101"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="license">License Number</Label>
          <Input
            id="license"
            value={data.license_number}
            onChange={(e) => setData((prev) => ({ ...prev, license_number: e.target.value }))}
            placeholder="AFH-20231456"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="rate">Monthly Rate ($)</Label>
          <Input
            id="rate"
            type="number"
            value={data.monthly_rate || ""}
            onChange={(e) => setData((prev) => ({ ...prev, monthly_rate: Number(e.target.value) }))}
            placeholder="6500"
            className="mt-1.5"
          />
        </div>
      </div>

      {/* Services */}
      <div>
        <Label>Services Offered</Label>
        <p className="text-sm text-muted-foreground mb-2">
          Select all services your home provides, or add your own
        </p>
        <div className="flex flex-wrap gap-2">
          {[...SERVICES, ...data.services.filter(s => !SERVICES.includes(s))].map((s) => (
            <button
              key={s}
              onClick={() => toggleService(s)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium border transition-colors flex items-center gap-1.5 ${
                data.services.includes(s)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-secondary text-muted-foreground border-border hover:border-primary/50"
              }`}
            >
              {data.services.includes(s) && <CheckCircle2 className="h-3.5 w-3.5" />}
              {s}
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2 items-center">
          <Input
            id="custom-service-input"
            placeholder="Add a custom service..."
            className="max-w-xs"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const val = (e.target as HTMLInputElement).value.trim();
                if (val && !data.services.includes(val) && !SERVICES.includes(val)) {
                  setData(prev => ({ ...prev, services: [...prev.services, val] }));
                  (e.target as HTMLInputElement).value = "";
                  toast.success(`"${val}" added`);
                } else if (val) {
                  toggleService(val);
                  (e.target as HTMLInputElement).value = "";
                }
              }
            }}
          />
          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => {
              const input = document.getElementById("custom-service-input") as HTMLInputElement;
              if (!input) return;
              const val = input.value.trim();
              if (val && !data.services.includes(val) && !SERVICES.includes(val)) {
                setData(prev => ({ ...prev, services: [...prev.services, val] }));
                input.value = "";
                toast.success(`"${val}" added`);
              } else if (val) {
                toggleService(val);
                input.value = "";
              }
            }}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Save */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Profile"}
        </Button>
      </div>
    </div>
  );
}
