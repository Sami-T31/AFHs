export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      afh_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          profile_id: string
          sort_order: number
          storage_path: string
          updated_at: string
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          profile_id: string
          sort_order?: number
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          profile_id?: string
          sort_order?: number
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "afh_photos_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "afh_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      afh_profiles: {
        Row: {
          address: string | null
          beds_available: number
          beds_ready_today: number
          beds_total: number
          created_at: string
          description: string | null
          id: string
          latitude: number | null
          license_number: string | null
          longitude: number | null
          monthly_rate: number | null
          name: string
          phone: string | null
          rating: number | null
          review_count: number | null
          services: string[] | null
          subscription_tier: string | null
          updated_at: string
          user_id: string
          verified: boolean
        }
        Insert: {
          address?: string | null
          beds_available?: number
          beds_ready_today?: number
          beds_total?: number
          created_at?: string
          description?: string | null
          id?: string
          latitude?: number | null
          license_number?: string | null
          longitude?: number | null
          monthly_rate?: number | null
          name?: string
          phone?: string | null
          rating?: number | null
          review_count?: number | null
          services?: string[] | null
          subscription_tier?: string | null
          updated_at?: string
          user_id: string
          verified?: boolean
        }
        Update: {
          address?: string | null
          beds_available?: number
          beds_ready_today?: number
          beds_total?: number
          created_at?: string
          description?: string | null
          id?: string
          latitude?: number | null
          license_number?: string | null
          longitude?: number | null
          monthly_rate?: number | null
          name?: string
          phone?: string | null
          rating?: number | null
          review_count?: number | null
          services?: string[] | null
          subscription_tier?: string | null
          updated_at?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: []
      }
      avs_forms: {
        Row: {
          care_instructions: string
          created_at: string
          diagnosis: string
          hospital_profile_id: string
          id: string
          medications: string
          patient_display_name: string
          patient_initials: string
          patient_profile_id: string | null
          receiving_afh_profile_id: string
          referral_id: string | null
          review_status: Database["public"]["Enums"]["avs_form_status"]
          reviewed_at: string | null
          sent_at: string
          status_changed_at: string
          updated_at: string
          viewed_at: string | null
        }
        Insert: {
          care_instructions?: string
          created_at?: string
          diagnosis?: string
          hospital_profile_id: string
          id?: string
          medications?: string
          patient_display_name?: string
          patient_initials?: string
          patient_profile_id?: string | null
          receiving_afh_profile_id: string
          referral_id?: string | null
          review_status?: Database["public"]["Enums"]["avs_form_status"]
          reviewed_at?: string | null
          sent_at?: string
          status_changed_at?: string
          updated_at?: string
          viewed_at?: string | null
        }
        Update: {
          care_instructions?: string
          created_at?: string
          diagnosis?: string
          hospital_profile_id?: string
          id?: string
          medications?: string
          patient_display_name?: string
          patient_initials?: string
          patient_profile_id?: string | null
          receiving_afh_profile_id?: string
          referral_id?: string | null
          review_status?: Database["public"]["Enums"]["avs_form_status"]
          reviewed_at?: string | null
          sent_at?: string
          status_changed_at?: string
          updated_at?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avs_forms_hospital_profile_id_fkey"
            columns: ["hospital_profile_id"]
            isOneToOne: false
            referencedRelation: "hospital_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avs_forms_patient_profile_id_fkey"
            columns: ["patient_profile_id"]
            isOneToOne: false
            referencedRelation: "patient_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avs_forms_receiving_afh_profile_id_fkey"
            columns: ["receiving_afh_profile_id"]
            isOneToOne: false
            referencedRelation: "afh_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avs_forms_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          afh_profile_id: string
          created_at: string
          id: string
          patient_profile_id: string
          updated_at: string
        }
        Insert: {
          afh_profile_id: string
          created_at?: string
          id?: string
          patient_profile_id: string
          updated_at?: string
        }
        Update: {
          afh_profile_id?: string
          created_at?: string
          id?: string
          patient_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_afh_profile_id_fkey"
            columns: ["afh_profile_id"]
            isOneToOne: false
            referencedRelation: "afh_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_patient_profile_id_fkey"
            columns: ["patient_profile_id"]
            isOneToOne: false
            referencedRelation: "patient_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      prescriptions: {
        Row: {
          created_at: string
          filled_at: string | null
          hospital_profile_id: string
          id: string
          medication_payload: Json
          notes: string
          patient_display_name: string
          patient_initials: string
          patient_profile_id: string | null
          pharmacy_profile_id: string
          priority: string
          processing_at: string | null
          receiving_afh_profile_id: string | null
          referral_id: string | null
          sent_at: string
          status: Database["public"]["Enums"]["prescription_status"]
          status_changed_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          filled_at?: string | null
          hospital_profile_id: string
          id?: string
          medication_payload?: Json
          notes?: string
          patient_display_name?: string
          patient_initials?: string
          patient_profile_id?: string | null
          pharmacy_profile_id: string
          priority?: string
          processing_at?: string | null
          receiving_afh_profile_id?: string | null
          referral_id?: string | null
          sent_at?: string
          status?: Database["public"]["Enums"]["prescription_status"]
          status_changed_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          filled_at?: string | null
          hospital_profile_id?: string
          id?: string
          medication_payload?: Json
          notes?: string
          patient_display_name?: string
          patient_initials?: string
          patient_profile_id?: string | null
          pharmacy_profile_id?: string
          priority?: string
          processing_at?: string | null
          receiving_afh_profile_id?: string | null
          referral_id?: string | null
          sent_at?: string
          status?: Database["public"]["Enums"]["prescription_status"]
          status_changed_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_hospital_profile_id_fkey"
            columns: ["hospital_profile_id"]
            isOneToOne: false
            referencedRelation: "hospital_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_patient_profile_id_fkey"
            columns: ["patient_profile_id"]
            isOneToOne: false
            referencedRelation: "patient_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_pharmacy_profile_id_fkey"
            columns: ["pharmacy_profile_id"]
            isOneToOne: false
            referencedRelation: "pharmacy_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_receiving_afh_profile_id_fkey"
            columns: ["receiving_afh_profile_id"]
            isOneToOne: false
            referencedRelation: "afh_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          accepted_at: string | null
          conditions: string[]
          created_at: string
          declined_at: string | null
          hospital_profile_id: string
          id: string
          notes: string
          patient_display_name: string
          patient_initials: string
          patient_profile_id: string | null
          receiving_afh_profile_id: string
          sent_at: string
          status: Database["public"]["Enums"]["referral_status"]
          status_changed_at: string
          tour_scheduled_at: string | null
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          conditions?: string[]
          created_at?: string
          declined_at?: string | null
          hospital_profile_id: string
          id?: string
          notes?: string
          patient_display_name?: string
          patient_initials?: string
          patient_profile_id?: string | null
          receiving_afh_profile_id: string
          sent_at?: string
          status?: Database["public"]["Enums"]["referral_status"]
          status_changed_at?: string
          tour_scheduled_at?: string | null
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          conditions?: string[]
          created_at?: string
          declined_at?: string | null
          hospital_profile_id?: string
          id?: string
          notes?: string
          patient_display_name?: string
          patient_initials?: string
          patient_profile_id?: string | null
          receiving_afh_profile_id?: string
          sent_at?: string
          status?: Database["public"]["Enums"]["referral_status"]
          status_changed_at?: string
          tour_scheduled_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_hospital_profile_id_fkey"
            columns: ["hospital_profile_id"]
            isOneToOne: false
            referencedRelation: "hospital_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_patient_profile_id_fkey"
            columns: ["patient_profile_id"]
            isOneToOne: false
            referencedRelation: "patient_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_receiving_afh_profile_id_fkey"
            columns: ["receiving_afh_profile_id"]
            isOneToOne: false
            referencedRelation: "afh_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hospital_profiles: {
        Row: {
          address: string
          city: string
          contact_name: string
          created_at: string
          department: string
          id: string
          organization_name: string
          phone: string
          state: string
          updated_at: string
          user_id: string
          zip: string
        }
        Insert: {
          address?: string
          city?: string
          contact_name?: string
          created_at?: string
          department?: string
          id?: string
          organization_name?: string
          phone?: string
          state?: string
          updated_at?: string
          user_id: string
          zip?: string
        }
        Update: {
          address?: string
          city?: string
          contact_name?: string
          created_at?: string
          department?: string
          id?: string
          organization_name?: string
          phone?: string
          state?: string
          updated_at?: string
          user_id?: string
          zip?: string
        }
        Relationships: []
      }
      pharmacy_profiles: {
        Row: {
          accepting_new: boolean
          address: string
          city: string
          contact_name: string
          created_at: string
          hours: string
          id: string
          npi: string
          pharmacy_name: string
          phone: string
          state: string
          updated_at: string
          user_id: string
          zip: string
        }
        Insert: {
          accepting_new?: boolean
          address?: string
          city?: string
          contact_name?: string
          created_at?: string
          hours?: string
          id?: string
          npi?: string
          pharmacy_name?: string
          phone?: string
          state?: string
          updated_at?: string
          user_id: string
          zip?: string
        }
        Update: {
          accepting_new?: boolean
          address?: string
          city?: string
          contact_name?: string
          created_at?: string
          hours?: string
          id?: string
          npi?: string
          pharmacy_name?: string
          phone?: string
          state?: string
          updated_at?: string
          user_id?: string
          zip?: string
        }
        Relationships: []
      }
      patient_profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          notes: string
          phone: string
          preferred_contact: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          full_name?: string
          id?: string
          notes?: string
          phone?: string
          preferred_contact?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          notes?: string
          phone?: string
          preferred_contact?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      attach_updated_at_trigger: {
        Args: {
          target_schema: string
          target_table: string
        }
        Returns: undefined
      }
      admin_workflow_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          generated_at: string
          profiles_total: number
          hospital_profiles_total: number
          afh_profiles_total: number
          pharmacy_profiles_total: number
          patient_profiles_total: number
          referrals_pending: number
          referrals_accepted: number
          referrals_declined: number
          referrals_tour_scheduled: number
          avs_sent: number
          avs_viewed: number
          avs_reviewed: number
          prescriptions_pending: number
          prescriptions_processing: number
          prescriptions_filled: number
          favorites_total: number
        }[]
      }
      admin_recent_workflow_events: {
        Args: {
          max_rows?: number
        }
        Returns: {
          workflow_type: string
          workflow_id: string
          status: string
          status_changed_at: string
          sent_at: string
          patient_display_name: string
          patient_initials: string
          hospital_name: string
          afh_name: string
          pharmacy_name: string
          priority: string
        }[]
      }
      is_current_user_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      seed_cp14_demo_data: {
        Args: {
          reset_existing?: boolean
        }
        Returns: Json
      }
      avs_form_status_transition_allowed: {
        Args: {
          previous_status: Database["public"]["Enums"]["avs_form_status"]
          next_status: Database["public"]["Enums"]["avs_form_status"]
        }
        Returns: boolean
      }
      current_user_has_role: {
        Args: {
          expected_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      current_afh_user_can_view_hospital: {
        Args: {
          target_hospital_profile_id: string
        }
        Returns: boolean
      }
      current_pharmacy_user_can_view_hospital: {
        Args: {
          target_hospital_profile_id: string
        }
        Returns: boolean
      }
      current_pharmacy_user_can_view_afh: {
        Args: {
          target_afh_profile_id: string
        }
        Returns: boolean
      }
      referral_status_transition_allowed: {
        Args: {
          previous_status: Database["public"]["Enums"]["referral_status"]
          next_status: Database["public"]["Enums"]["referral_status"]
        }
        Returns: boolean
      }
      prescription_status_transition_allowed: {
        Args: {
          previous_status: Database["public"]["Enums"]["prescription_status"]
          next_status: Database["public"]["Enums"]["prescription_status"]
        }
        Returns: boolean
      }
      afh_photo_object_belongs_to_current_user: {
        Args: {
          object_name: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "hospital" | "afh_owner" | "patient" | "pharmacy" | "admin"
      avs_form_status: "draft" | "sent" | "viewed" | "reviewed"
      prescription_status: "pending" | "processing" | "filled"
      referral_status: "pending" | "accepted" | "declined" | "tour_scheduled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["hospital", "afh_owner", "patient", "pharmacy", "admin"],
      avs_form_status: ["draft", "sent", "viewed", "reviewed"],
      prescription_status: ["pending", "processing", "filled"],
      referral_status: ["pending", "accepted", "declined", "tour_scheduled"],
    },
  },
} as const
