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
      account_owners: {
        Row: {
          account_id: string
          added_at: string
          can_transfer: boolean
          confirmed: boolean
          is_primary: boolean
          user_id: string
        }
        Insert: {
          account_id: string
          added_at?: string
          can_transfer?: boolean
          confirmed?: boolean
          is_primary?: boolean
          user_id: string
        }
        Update: {
          account_id?: string
          added_at?: string
          can_transfer?: boolean
          confirmed?: boolean
          is_primary?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_owners_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_owners_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "owner_names"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_owners_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      accounts: {
        Row: {
          account_number: string
          balance: number
          created_at: string
          created_by: string
          dual_authorization: boolean
          id: string
          kind: Database["public"]["Enums"]["account_kind"]
          nickname: string
          routing_number: string
          status: Database["public"]["Enums"]["account_status"]
        }
        Insert: {
          account_number: string
          balance?: number
          created_at?: string
          created_by: string
          dual_authorization?: boolean
          id?: string
          kind: Database["public"]["Enums"]["account_kind"]
          nickname?: string
          routing_number?: string
          status?: Database["public"]["Enums"]["account_status"]
        }
        Update: {
          account_number?: string
          balance?: number
          created_at?: string
          created_by?: string
          dual_authorization?: boolean
          id?: string
          kind?: Database["public"]["Enums"]["account_kind"]
          nickname?: string
          routing_number?: string
          status?: Database["public"]["Enums"]["account_status"]
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json
          id: string
          target: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: string
          target?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: string
          target?: string | null
        }
        Relationships: []
      }
      credit_adjustments: {
        Row: {
          account_id: string
          admin_id: string
          amount: number
          created_at: string
          id: string
          reason: string
          reference: string
        }
        Insert: {
          account_id: string
          admin_id: string
          amount: number
          created_at?: string
          id?: string
          reason: string
          reference: string
        }
        Update: {
          account_id?: string
          admin_id?: string
          amount?: number
          created_at?: string
          id?: string
          reason?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_adjustments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      joint_invitations: {
        Row: {
          account_id: string
          created_at: string
          id: string
          invitee_id: string
          inviter_id: string
          responded_at: string | null
          status: string
        }
        Insert: {
          account_id: string
          created_at?: string
          id?: string
          invitee_id: string
          inviter_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          account_id?: string
          created_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "joint_invitations_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "joint_invitations_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "owner_names"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "joint_invitations_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "joint_invitations_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "owner_names"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "joint_invitations_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          entry_type: string
          id: string
          idempotency_key: string | null
          reference: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          entry_type: string
          id?: string
          idempotency_key?: string | null
          reference: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          entry_type?: string
          id?: string
          idempotency_key?: string | null
          reference?: string
        }
        Relationships: []
      }
      journal_postings: {
        Row: {
          amount: number
          entry_id: string
          id: string
          ledger_account_id: string
        }
        Insert: {
          amount: number
          entry_id: string
          id?: string
          ledger_account_id: string
        }
        Update: {
          amount?: number
          entry_id?: string
          id?: string
          ledger_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_postings_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_postings_ledger_account_id_fkey"
            columns: ["ledger_account_id"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_accounts: {
        Row: {
          account_id: string | null
          code: string
          id: string
          name: string
        }
        Insert: {
          account_id?: string | null
          code: string
          id?: string
          name: string
        }
        Update: {
          account_id?: string | null
          code?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_accounts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: true
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          read: boolean
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "owner_names"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_setup: {
        Row: {
          owner_email: string | null
          singleton: boolean
        }
        Insert: {
          owner_email?: string | null
          singleton?: boolean
        }
        Update: {
          owner_email?: string | null
          singleton?: boolean
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          created_at: string
          customer_id: string
          date_of_birth: string | null
          email: string
          full_name: string
          id: string
          phone: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string
          customer_id: string
          date_of_birth?: string | null
          email?: string
          full_name?: string
          id: string
          phone?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          customer_id?: string
          date_of_birth?: string | null
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          request_id: string
          sender_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          request_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          request_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "support_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "owner_names"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "owner_names"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string
          amount: number
          balance_after: number
          counterparty_account: string | null
          counterparty_name: string | null
          created_at: string
          description: string | null
          entry_id: string
          id: string
          reference: string
          status: string
          tx_type: string
        }
        Insert: {
          account_id: string
          amount: number
          balance_after: number
          counterparty_account?: string | null
          counterparty_name?: string | null
          created_at?: string
          description?: string | null
          entry_id: string
          id?: string
          reference: string
          status?: string
          tx_type: string
        }
        Update: {
          account_id?: string
          amount?: number
          balance_after?: number
          counterparty_account?: string | null
          counterparty_name?: string | null
          created_at?: string
          description?: string | null
          entry_id?: string
          id?: string
          reference?: string
          status?: string
          tx_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_requests: {
        Row: {
          amount: number
          approved_by: string | null
          created_at: string
          description: string | null
          from_account: string
          id: string
          idempotency_key: string
          reference: string | null
          requested_by: string
          status: string
          to_number: string
        }
        Insert: {
          amount: number
          approved_by?: string | null
          created_at?: string
          description?: string | null
          from_account: string
          id?: string
          idempotency_key: string
          reference?: string | null
          requested_by: string
          status?: string
          to_number: string
        }
        Update: {
          amount?: number
          approved_by?: string | null
          created_at?: string
          description?: string | null
          from_account?: string
          id?: string
          idempotency_key?: string
          reference?: string | null
          requested_by?: string
          status?: string
          to_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfer_requests_from_account_fkey"
            columns: ["from_account"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      verification_requests: {
        Row: {
          created_at: string
          id: string
          id_back_path: string
          id_front_path: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          ssn: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          id_back_path: string
          id_front_path: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          ssn: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          id_back_path?: string
          id_front_path?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          ssn?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "owner_names"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      virtual_cards: {
        Row: {
          account_id: string
          cardholder_name: string
          created_at: string
          expires: string
          id: string
          masked_identifier: string
          status: Database["public"]["Enums"]["card_status"]
          tier: Database["public"]["Enums"]["card_tier"]
          user_id: string
        }
        Insert: {
          account_id: string
          cardholder_name: string
          created_at?: string
          expires: string
          id?: string
          masked_identifier: string
          status?: Database["public"]["Enums"]["card_status"]
          tier: Database["public"]["Enums"]["card_tier"]
          user_id: string
        }
        Update: {
          account_id?: string
          cardholder_name?: string
          created_at?: string
          expires?: string
          id?: string
          masked_identifier?: string
          status?: Database["public"]["Enums"]["card_status"]
          tier?: Database["public"]["Enums"]["card_tier"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "virtual_cards_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "virtual_cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "owner_names"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "virtual_cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      owner_names: {
        Row: {
          full_name: string | null
          id: string | null
        }
        Insert: {
          full_name?: string | null
          id?: string | null
        }
        Update: {
          full_name?: string | null
          id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      _adjust_credits: {
        Args: {
          _account: string
          _amount: number
          _idempotency_key: string
          _reason: string
        }
        Returns: string
      }
      _audit: {
        Args: { _action: string; _details: Json; _target: string }
        Returns: undefined
      }
      _create_account: {
        Args: {
          _kind: Database["public"]["Enums"]["account_kind"]
          _nickname: string
          _owner: string
          _status: Database["public"]["Enums"]["account_status"]
        }
        Returns: string
      }
      _execute_transfer: {
        Args: {
          _amount: number
          _description: string
          _from: string
          _idempotency_key: string
          _to_number: string
        }
        Returns: string
      }
      _gen_ref: { Args: { _prefix: string }; Returns: string }
      _has_joint_account: { Args: { _user: string }; Returns: boolean }
      _new_account_number: { Args: never; Returns: string }
      _new_routing_number: { Args: never; Returns: string }
      _notify: {
        Args: { _body: string; _kind: string; _title: string; _user: string }
        Returns: undefined
      }
      _require_admin: { Args: never; Returns: undefined }
      admin_adjust_credits: {
        Args: {
          _account: string
          _amount: number
          _idempotency_key: string
          _reason: string
        }
        Returns: string
      }
      admin_exists: { Args: never; Returns: boolean }
      admin_resolve_support: { Args: { _id: string }; Returns: undefined }
      admin_set_account_status: {
        Args: {
          _account: string
          _status: Database["public"]["Enums"]["account_status"]
        }
        Returns: undefined
      }
      admin_set_card_status: {
        Args: {
          _card: string
          _status: Database["public"]["Enums"]["card_status"]
        }
        Returns: undefined
      }
      admin_set_verification_status: {
        Args: { _id: string; _reason?: string; _status: string }
        Returns: undefined
      }
      can_claim_admin: { Args: never; Returns: boolean }
      claim_first_admin: { Args: never; Returns: boolean }
      create_support_request: {
        Args: { _message: string; _subject: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_joint_owner: {
        Args: { _account: string; _email: string }
        Returns: undefined
      }
      is_account_owner: { Args: { _account: string }; Returns: boolean }
      is_admin_mfa: { Args: never; Returns: boolean }
      list_owner_names: {
        Args: never
        Returns: {
          full_name: string
          id: string
        }[]
      }
      lookup_recipient: {
        Args: { _account_number: string }
        Returns: {
          display_name: string
          nickname: string
        }[]
      }
      open_account: {
        Args: {
          _kind: Database["public"]["Enums"]["account_kind"]
          _nickname: string
        }
        Returns: string
      }
      request_card: {
        Args: {
          _account: string
          _tier: Database["public"]["Enums"]["card_tier"]
        }
        Returns: string
      }
      respond_joint_invitation: {
        Args: { _accept: boolean; _invitation: string }
        Returns: undefined
      }
      respond_transfer_request: {
        Args: { _approve: boolean; _request: string }
        Returns: string
      }
      send_support_reply: {
        Args: { _message: string; _request: string }
        Returns: string
      }
      set_card_lock: {
        Args: { _card: string; _locked: boolean }
        Returns: undefined
      }
      set_dual_authorization: {
        Args: { _account: string; _on: boolean }
        Returns: undefined
      }
      set_owner_permission: {
        Args: { _account: string; _can_transfer: boolean; _owner: string }
        Returns: undefined
      }
      transfer_credits: {
        Args: {
          _amount: number
          _description: string
          _from: string
          _idempotency_key: string
          _to_number: string
        }
        Returns: string
      }
    }
    Enums: {
      account_kind: "individual" | "joint"
      account_status: "pending" | "active" | "suspended" | "closed"
      app_role: "admin" | "customer"
      card_status: "requested" | "active" | "locked" | "rejected" | "replaced"
      card_tier: "standard" | "premium" | "gold" | "joint"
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
      account_kind: ["individual", "joint"],
      account_status: ["pending", "active", "suspended", "closed"],
      app_role: ["admin", "customer"],
      card_status: ["requested", "active", "locked", "rejected", "replaced"],
      card_tier: ["standard", "premium", "gold", "joint"],
    },
  },
} as const
