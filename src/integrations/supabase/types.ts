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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      crm_booking_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_username: string | null
          created_at: string
          customer_name: string | null
          customer_phone: string | null
          id: string
          tower: string
          unit_id: string
          unit_number: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_username?: string | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          tower: string
          unit_id: string
          unit_number: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_username?: string | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          tower?: string
          unit_id?: string
          unit_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_booking_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_booking_events_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "crm_units"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_activities: {
        Row: {
          actor_username: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          lead_id: string
          next_follow_up_at: string | null
          notes: string | null
          outcome: string | null
          stage_to: string | null
          temperature: string | null
        }
        ComputedFields: never
        Insert: {
          actor_username?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          lead_id: string
          next_follow_up_at?: string | null
          notes?: string | null
          outcome?: string | null
          stage_to?: string | null
          temperature?: string | null
        }
        Update: {
          actor_username?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          lead_id?: string
          next_follow_up_at?: string | null
          notes?: string | null
          outcome?: string | null
          stage_to?: string | null
          temperature?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_bookings: {
        Row: {
          agreement_value: number
          booked_on: string
          brokerage_pct_override: number | null
          brokerage_released_at: string | null
          brokerage_released_by: string | null
          brokerage_status: string
          cp_id: string | null
          created_at: string
          created_by: string | null
          id: string
          lead_id: string
          notes: string | null
          payment_received: number
          unit_id: string | null
          unit_label: string | null
          updated_at: string
        }
        Insert: {
          agreement_value: number
          booked_on?: string
          brokerage_pct_override?: number | null
          brokerage_released_at?: string | null
          brokerage_released_by?: string | null
          brokerage_status?: string
          cp_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id: string
          notes?: string | null
          payment_received?: number
          unit_id?: string | null
          unit_label?: string | null
          updated_at?: string
        }
        Update: {
          agreement_value?: number
          booked_on?: string
          brokerage_pct_override?: number | null
          brokerage_released_at?: string | null
          brokerage_released_by?: string | null
          brokerage_status?: string
          cp_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string
          notes?: string | null
          payment_received?: number
          unit_id?: string | null
          unit_label?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      crm_faqs: {
        Row: { answer: string; created_at: string; id: string; key: string | null; keywords: string; question: string; topic: string; updated_by: string | null }
        Insert: { answer: string; created_at?: string; id?: string; key?: string | null; keywords?: string; question: string; topic: string; updated_by?: string | null }
        Update: { answer?: string; created_at?: string; id?: string; key?: string | null; keywords?: string; question?: string; topic?: string; updated_by?: string | null }
        Relationships: []
      }
      crm_call_sessions: {
        Row: { caller_id: string; dial_count: number; finished_at: string | null; id: string; last_dialed_at: string; lead_id: string; started_at: string; status: string | null }
        Insert: { caller_id: string; dial_count?: number; finished_at?: string | null; id?: string; last_dialed_at?: string; lead_id: string; started_at?: string; status?: string | null }
        Update: { caller_id?: string; dial_count?: number; finished_at?: string | null; id?: string; last_dialed_at?: string; lead_id?: string; started_at?: string; status?: string | null }
        Relationships: []
      }
      crm_channel_partners: {
        Row: {
          area: string | null
          brokerage_pct: number | null
          contact_name: string
          created_at: string
          created_by: string | null
          email: string | null
          firm_name: string
          id: string
          mobile: string
          notes: string | null
          rera_no: string | null
          sourcing_manager_id: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          area?: string | null
          brokerage_pct?: number | null
          contact_name: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          firm_name: string
          id?: string
          mobile: string
          notes?: string | null
          rera_no?: string | null
          sourcing_manager_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          area?: string | null
          brokerage_pct?: number | null
          contact_name?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          firm_name?: string
          id?: string
          mobile?: string
          notes?: string | null
          rera_no?: string | null
          sourcing_manager_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      crm_cp_offers: {
        Row: {
          active: boolean
          cp_ids: string[]
          created_at: string
          created_by: string | null
          ends_on: string
          id: string
          name: string
          notes: string | null
          slabs: Json
          starts_on: string
        }
        Insert: {
          active?: boolean
          cp_ids?: string[]
          created_at?: string
          created_by?: string | null
          ends_on: string
          id?: string
          name: string
          notes?: string | null
          slabs?: Json
          starts_on: string
        }
        Update: {
          active?: boolean
          cp_ids?: string[]
          created_at?: string
          created_by?: string | null
          ends_on?: string
          id?: string
          name?: string
          notes?: string | null
          slabs?: Json
          starts_on?: string
        }
        Relationships: []
      }
      crm_cp_submissions: {
        Row: {
          budget: string | null
          location: string | null
          remark: string | null
          requirement: string | null
          cp_feedback: string | null
          cp_feedback_at: string | null
          cp_follow_up_at: string | null
          cp_id: string
          cp_temperature: string | null
          created_at: string
          created_by: string | null
          id: string
          lead_id: string | null
          name: string | null
          phone: string
          status: string
        }
        Insert: {
          budget?: string | null
          location?: string | null
          remark?: string | null
          requirement?: string | null
          cp_feedback?: string | null
          cp_feedback_at?: string | null
          cp_follow_up_at?: string | null
          cp_id: string
          cp_temperature?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string | null
          name?: string | null
          phone: string
          status: string
        }
        Update: {
          budget?: string | null
          location?: string | null
          remark?: string | null
          requirement?: string | null
          cp_feedback?: string | null
          cp_feedback_at?: string | null
          cp_follow_up_at?: string | null
          cp_id?: string
          cp_temperature?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string | null
          name?: string | null
          phone?: string
          status?: string
        }
        Relationships: []
      }
      crm_leads: {
        Row: {
          cp_id: string | null
          cp_tag_until: string | null
          budget_range: string | null
          company: string | null
          consent_at: string | null
          cp_executive: string | null
          cp_firm: string | null
          cp_mobile: string | null
          cp_rera: string | null
          designation: string | null
          funding: string | null
          heard_from: string[]
          heard_other: string | null
          occupation: string | null
          parking: string | null
          purpose: string | null
          salutation: string | null
          sourcing_manager_id: string | null
          timeline: string | null
          whatsapp: string | null
          alt_phone: string | null
          budget: string | null
          closing_manager_id: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          last_contacted_at: string | null
          location: string | null
          lost_reason: string | null
          name: string
          next_follow_up_at: string | null
          notes: string | null
          owner_id: string | null
          phone: string
          requirement: string[]
          source: string
          source_detail: string | null
          stage: string
          temperature: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cp_id?: string | null
          cp_tag_until?: string | null
          budget_range?: string | null
          company?: string | null
          consent_at?: string | null
          cp_executive?: string | null
          cp_firm?: string | null
          cp_mobile?: string | null
          cp_rera?: string | null
          designation?: string | null
          funding?: string | null
          heard_from?: string[]
          heard_other?: string | null
          occupation?: string | null
          parking?: string | null
          purpose?: string | null
          salutation?: string | null
          sourcing_manager_id?: string | null
          timeline?: string | null
          whatsapp?: string | null
          alt_phone?: string | null
          budget?: string | null
          closing_manager_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          last_contacted_at?: string | null
          location?: string | null
          lost_reason?: string | null
          name: string
          next_follow_up_at?: string | null
          notes?: string | null
          owner_id?: string | null
          phone: string
          requirement?: string[]
          source?: string
          source_detail?: string | null
          stage?: string
          temperature?: string | null
          updated_at?: string
        }
        Update: {
          cp_id?: string | null
          cp_tag_until?: string | null
          budget_range?: string | null
          company?: string | null
          consent_at?: string | null
          cp_executive?: string | null
          cp_firm?: string | null
          cp_mobile?: string | null
          cp_rera?: string | null
          designation?: string | null
          funding?: string | null
          heard_from?: string[]
          heard_other?: string | null
          occupation?: string | null
          parking?: string | null
          purpose?: string | null
          salutation?: string | null
          sourcing_manager_id?: string | null
          timeline?: string | null
          whatsapp?: string | null
          alt_phone?: string | null
          budget?: string | null
          closing_manager_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          last_contacted_at?: string | null
          location?: string | null
          lost_reason?: string | null
          name?: string
          next_follow_up_at?: string | null
          notes?: string | null
          owner_id?: string | null
          phone?: string
          requirement?: string[]
          source?: string
          source_detail?: string | null
          stage?: string
          temperature?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_sourcing_manager_id_fkey"
            columns: ["sourcing_manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_closing_manager_id_fkey"
            columns: ["closing_manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_site_visits: {
        Row: {
          cp_id: string | null
          checked_out_at: string | null
          consent_at: string | null
          profile_done_at: string | null
          visit_code: string | null
          visit_type: string | null
          visited_through: string | null
          checked_in_at: string | null
          closing_manager_id: string | null
          created_at: string
          created_by: string | null
          feedback: string | null
          id: string
          lead_id: string
          scheduled_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cp_id?: string | null
          checked_out_at?: string | null
          consent_at?: string | null
          profile_done_at?: string | null
          visit_code?: string | null
          visit_type?: string | null
          visited_through?: string | null
          checked_in_at?: string | null
          closing_manager_id?: string | null
          created_at?: string
          created_by?: string | null
          feedback?: string | null
          id?: string
          lead_id: string
          scheduled_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          cp_id?: string | null
          checked_out_at?: string | null
          consent_at?: string | null
          profile_done_at?: string | null
          visit_code?: string | null
          visit_type?: string | null
          visited_through?: string | null
          checked_in_at?: string | null
          closing_manager_id?: string | null
          created_at?: string
          created_by?: string | null
          feedback?: string | null
          id?: string
          lead_id?: string
          scheduled_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_site_visits_closing_manager_id_fkey"
            columns: ["closing_manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_site_visits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_site_visits_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      crm_units: {
        Row: {
          block_until: string | null
          blocked_at: string | null
          blocked_by: string | null
          booked_at: string | null
          booked_by: string | null
          carpet_area_sqft: number | null
          created_at: string
          customer_name: string | null
          customer_phone: string | null
          floor: number
          id: string
          layout: string | null
          rera_carpet_sqft: number | null
          rooms: Json | null
          status: string
          total_area_sqft: number | null
          tower: string
          unit_number: string
          unit_type: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          block_until?: string | null
          blocked_at?: string | null
          blocked_by?: string | null
          booked_at?: string | null
          booked_by?: string | null
          carpet_area_sqft?: number | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          floor: number
          id?: string
          layout?: string | null
          rera_carpet_sqft?: number | null
          rooms?: Json | null
          status?: string
          total_area_sqft?: number | null
          tower: string
          unit_number: string
          unit_type?: string | null
          updated_at?: string
        }
        Update: {
          block_until?: string | null
          blocked_at?: string | null
          blocked_by?: string | null
          booked_at?: string | null
          booked_by?: string | null
          carpet_area_sqft?: number | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          floor?: number
          id?: string
          layout?: string | null
          rera_carpet_sqft?: number | null
          rooms?: Json | null
          status?: string
          total_area_sqft?: number | null
          tower?: string
          unit_number?: string
          unit_type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_units_blocked_by_fkey"
            columns: ["blocked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_units_booked_by_fkey"
            columns: ["booked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          full_name: string | null
          mobile: string | null
          created_at: string
          id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          full_name?: string | null
          mobile?: string | null
          created_at?: string
          id: string
          username: string
        }
        Update: {
          active?: boolean
          full_name?: string | null
          mobile?: string | null
          created_at?: string
          id?: string
          username?: string
        }
        Relationships: []
      }
      projection_scenarios: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          payload: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          payload?: NonNullable<Json>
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
      [_ in never]: never
    }
    Functions: {
      crm_can_manage_cp: { Args: { _cp_id: string }; Returns: boolean }
      crm_cp_book_visit: {
        Args: { _note: string; _row_id: string; _when: string }
        Returns: string
      }
      crm_cp_bookings: {
        Args: { _cp_id?: string }
        Returns: {
          agreement_value: number
          booked_on: string
          brokerage_pct_override: number | null
          brokerage_released_at: string | null
          brokerage_status: string
          client_name: string
          cp_id: string
          id: string
          payment_received: number
          unit_label: string | null
        }[]
      }
      crm_cp_check: {
        Args: { _phones: string[] }
        Returns: { phone: string; result: string }[]
      }
      crm_cp_upload_log: {
        Args: { _cp_id?: string }
        Returns: { added: number; already_yours: number; duplicates: number; found: number; issues: Json; repeated: number; source: string; upload_id: string; uploaded_at: string; wrong: number }[]
      }
      crm_cp_dashboard: {
        Args: { _cp_id?: string }
        Returns: {
          budget: string | null
          location: string | null
          remark: string | null
          requirement: string | null
          booked_on: string | null
          booked_value: number | null
          call_count: number | null
          cp_feedback: string | null
          cp_feedback_at: string | null
          cp_follow_up_at: string | null
          cp_temperature: string | null
          given_at: string
          kind: string
          last_called_at: string | null
          last_outcome: string | null
          name: string | null
          next_follow_up_at: string | null
          phone: string
          row_id: string
          stage: string | null
          tag_state: string
          tag_until: string | null
          temperature: string | null
          visit_at: string | null
          visit_code: string | null
          visit_status: string | null
        }[]
      }
      crm_cp_feedback: {
        Args: { _follow_up: string | null; _note: string; _row_id: string; _temperature: string | null }
        Returns: undefined
      }
      crm_visible_leads: { Args: never; Returns: Database["public"]["Tables"]["crm_leads"]["Row"][] }
      crm_visible_units: { Args: never; Returns: Database["public"]["Tables"]["crm_units"]["Row"][] }
      crm_visible_booking_events: { Args: never; Returns: Database["public"]["Tables"]["crm_booking_events"]["Row"][] }
      crm_dial: { Args: { _lead_id: string }; Returns: Json }
      crm_finish_call: { Args: { _follow_up: string | null; _reason: string | null; _remark: string; _status: string; _visit_at: string | null }; Returns: Json }
      crm_claim_next: { Args: never; Returns: string | null }
      crm_is_closer: { Args: { _user_id: string }; Returns: boolean }
      crm_closing_clients: {
        Args: never
        Returns: {
          lead_id: string; name: string; phone: string; mine: boolean; closing_manager_id: string | null; closing_manager: string | null
          temperature: string | null; stage: string; requirement: string[] | null; budget: string | null; location: string | null; source: string
          visit_at: string | null; visit_code: string | null; caller: string | null; last_call_at: string | null; last_remark: string | null; next_follow_up_at: string | null
        }[]
      }
      crm_take_client: { Args: { _lead_id: string }; Returns: string }
      crm_team_details: {
        Args: never
        Returns: { id: string; username: string; full_name: string | null; mobile: string | null; role: string | null; active: boolean; created_at: string; last_sign_in_at: string | null; partners: number; partner_numbers: number }[]
      }
      crm_my_alerts: { Args: never; Returns: { alert_id: string; body: string | null; created_at: string; kind: string; lead_id: string | null; read_at: string | null; title: string }[] }
      crm_read_alerts: { Args: never; Returns: undefined }
      crm_cp_log_upload: { Args: { _report: Json }; Returns: undefined }
      crm_cp_profile: {
        Args: never
        Returns: {
          area: string | null
          contact_name: string
          email: string | null
          firm_name: string
          id: string
          mobile: string
          rera_no: string | null
          sourcing_manager: string | null
        }[]
      }
      crm_cp_submit: {
        Args: { _rows: Json }
        Returns: { name: string | null; phone: string; result: string }[]
      }
      crm_cp_terms: { Args: { _cp_id?: string }; Returns: Json }
      crm_current_cp: { Args: never; Returns: string }
      crm_has_any_role: {
        Args: { _roles: string[]; _user_id: string }
        Returns: boolean
      }
      crm_lookup_phone: {
        Args: { _phone: string }
        Returns: {
          closing_manager_name: string | null
          created_at: string
          lead_id: string
          name: string
          owner_name: string | null
          source: string
          source_detail: string | null
          stage: string
        }[]
      }
      crm_role_of: { Args: { _user_id: string }; Returns: string }
      crm_developer_dashboard: { Args: never; Returns: Json }
      crm_staff_directory: {
        Args: never
        Returns: { active: boolean; full_name: string | null; id: string; role: string | null; username: string }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_crm_staff: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "admin"
        | "manager"
        | "sales"
        | "viewer"
        | "site_head"
        | "closing_manager"
        | "sourcing_manager"
        | "tele_caller"
        | "receptionist"
        | "channel_partner"
        | "developer"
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
      app_role: [
        "admin",
        "manager",
        "sales",
        "viewer",
        "site_head",
        "closing_manager",
        "sourcing_manager",
        "tele_caller",
        "receptionist",
        "channel_partner",
        "developer",
      ],
    },
  },
} as const
