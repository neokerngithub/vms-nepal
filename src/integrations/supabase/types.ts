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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id: string
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      gov_rates: {
        Row: {
          approval_status: string
          created_at: string
          district_office: string
          file_path: string | null
          fiscal_year: string
          id: string
          source_type: string
          submitted_by: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          created_at?: string
          district_office: string
          file_path?: string | null
          fiscal_year: string
          id?: string
          source_type?: string
          submitted_by?: string
          url?: string | null
        }
        Update: {
          approval_status?: string
          created_at?: string
          district_office?: string
          file_path?: string | null
          fiscal_year?: string
          id?: string
          source_type?: string
          submitted_by?: string
          url?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          passout_year: number | null
          registration_number: string | null
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
          verification_submitted_at: string | null
          verification_type:
            | Database["public"]["Enums"]["verification_type"]
            | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          passout_year?: number | null
          registration_number?: string | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verification_submitted_at?: string | null
          verification_type?:
            | Database["public"]["Enums"]["verification_type"]
            | null
          verified_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          passout_year?: number | null
          registration_number?: string | null
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verification_submitted_at?: string | null
          verification_type?:
            | Database["public"]["Enums"]["verification_type"]
            | null
          verified_at?: string | null
        }
        Relationships: []
      }
      record_reports: {
        Row: {
          created_at: string
          description: string
          id: string
          record_id: string
          reporter_id: string
          resolved: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          record_id: string
          reporter_id?: string
          resolved?: boolean
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          record_id?: string
          reporter_id?: string
          resolved?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "record_reports_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      records: {
        Row: {
          address: string
          area_type: string
          cadastral_sheet: string
          created_at: string
          created_by: string
          district: string
          id: string
          is_deleted: boolean
          lat: number
          lng: number
          locality: string
          market_rate: number
          municipality: string
          parcel_no: string
          rate_unit: string
          remarks: string
          road_type: string
          road_width_ft: number | null
          status: string
          updated_at: string
          ward: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          area_type?: string
          cadastral_sheet?: string
          created_at?: string
          created_by?: string
          district?: string
          id?: string
          is_deleted?: boolean
          lat: number
          lng: number
          locality?: string
          market_rate?: number
          municipality?: string
          parcel_no?: string
          rate_unit?: string
          remarks?: string
          road_type?: string
          road_width_ft?: number | null
          status?: string
          updated_at?: string
          ward?: string
        }
        Update: {
          address?: string
          area_type?: string
          cadastral_sheet?: string
          created_at?: string
          created_by?: string
          district?: string
          id?: string
          is_deleted?: boolean
          lat?: number
          lng?: number
          locality?: string
          market_rate?: number
          municipality?: string
          parcel_no?: string
          rate_unit?: string
          remarks?: string
          road_type?: string
          road_width_ft?: number | null
          status?: string
          updated_at?: string
          ward?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      profile_directory: {
        Row: {
          avatar_url: string | null
          full_name: string | null
          id: string | null
          is_verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          full_name?: string | null
          id?: string | null
          is_verified?: never
        }
        Update: {
          avatar_url?: string | null
          full_name?: string | null
          id?: string | null
          is_verified?: never
        }
        Relationships: []
      }
    }
    Functions: {
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_permanently_delete_record: {
        Args: { _record_id: string }
        Returns: undefined
      }
      admin_resolve_report: {
        Args: { _remove_record?: boolean; _report_id: string }
        Returns: undefined
      }
      apply_super_admin: {
        Args: { _confirmed: string; _email: string; _id: string }
        Returns: undefined
      }
      can_contribute_rates: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin_email: { Args: { _email: string }; Returns: boolean }
      review_verification: {
        Args: { _approve: boolean; _user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "valuator" | "guest"
      verification_status:
        | "unverified"
        | "pending_approval"
        | "verified"
        | "rejected"
      verification_type: "NEC" | "DEAN"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "valuator", "guest"],
      verification_status: [
        "unverified",
        "pending_approval",
        "verified",
        "rejected",
      ],
      verification_type: ["NEC", "DEAN"],
    },
  },
} as const
