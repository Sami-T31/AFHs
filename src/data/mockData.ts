export interface AFHHome {
  id: string;
  name: string;
  address: string;
  distance: number;
  rating: number;
  reviewCount: number;
  bedsTotal: number;
  bedsAvailable: number;
  bedsReadyToday: number;
  services: string[];
  matchScore: number;
  verified: boolean;
  monthlyRate: string;
  image: string;
  phone: string;
  licenseNumber: string;
}

export const SERVICES = [
  "Wound Care", "CHF", "Ventilator", "Dialysis", "Dementia/Memory Care",
  "Bariatric", "Diabetes Management", "Tracheostomy", "IV Therapy",
  "Physical Therapy", "Hospice", "Respite Care",
];
