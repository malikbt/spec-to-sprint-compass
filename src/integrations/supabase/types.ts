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
      action_failures: {
        Row: {
          action: string
          consecutive_failures: number
          last_failed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          consecutive_failures?: number
          last_failed_at?: string
          user_id: string
        }
        Update: {
          action?: string
          consecutive_failures?: number
          last_failed_at?: string
          user_id?: string
        }
        Relationships: []
      }
      attachments: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          file_name: string
          id: string
          mime_type: string
          size_bytes: number
          storage_path: string
          superseded_at: string | null
          superseded_by: string | null
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          file_name: string
          id?: string
          mime_type: string
          size_bytes: number
          storage_path: string
          superseded_at?: string | null
          superseded_by?: string | null
          uploaded_by: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          file_name?: string
          id?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
          superseded_at?: string | null
          superseded_by?: string | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "attachments_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          category: string
          entity_id: string | null
          entity_type: string | null
          id: number
          metadata: Json | null
          occurred_at: string
          reason: string | null
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          category: string
          entity_id?: string | null
          entity_type?: string | null
          id?: never
          metadata?: Json | null
          occurred_at?: string
          reason?: string | null
          summary: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          category?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: never
          metadata?: Json | null
          occurred_at?: string
          reason?: string | null
          summary?: string
        }
        Relationships: []
      }
      audit_test_labels: {
        Row: {
          audit_id: number
          label: string
          test_run: string
        }
        ComputedFields: never
        Insert: {
          audit_id: number
          label?: string
          test_run: string
        }
        Update: {
          audit_id?: number
          label?: string
          test_run?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_test_labels_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: true
            referencedRelation: "audit_log"
            referencedColumns: ["id"]
          },
        ]
      }
      balance_verifications: {
        Row: {
          as_of_date: string
          calculated_balance: number
          created_at: string
          created_by: string
          discrepancy: number
          id: string
          notes: string | null
          reported_balance: number
          supplier_id: string
        }
        ComputedFields: never
        Insert: {
          as_of_date: string
          calculated_balance: number
          created_at?: string
          created_by: string
          discrepancy: number
          id?: string
          notes?: string | null
          reported_balance: number
          supplier_id: string
        }
        Update: {
          as_of_date?: string
          calculated_balance?: number
          created_at?: string
          created_by?: string
          discrepancy?: number
          id?: string
          notes?: string | null
          reported_balance?: number
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "balance_verifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "balance_verifications_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      cancellation_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          id: string
          purchase_id: string
          reason: string
          requested_by: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id: string
          purchase_id: string
          reason: string
          requested_by: string
          status?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          purchase_id?: string
          reason?: string
          requested_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cancellation_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cancellation_requests_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchase_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cancellation_requests_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cancellation_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      corrections: {
        Row: {
          after_data: NonNullable<Json>
          before_data: NonNullable<Json>
          corrected_at: string
          corrected_by: string
          entity_id: string
          entity_type: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          after_data: NonNullable<Json>
          before_data: NonNullable<Json>
          corrected_at?: string
          corrected_by: string
          entity_id: string
          entity_type: string
          id: string
          reason?: string | null
        }
        Update: {
          after_data?: NonNullable<Json>
          before_data?: NonNullable<Json>
          corrected_at?: string
          corrected_by?: string
          entity_id?: string
          entity_type?: string
          id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corrections_corrected_by_fkey"
            columns: ["corrected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          name: string
          name_norm: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean
          name: string
          name_norm?: never
          unit: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name?: string
          name_norm?: never
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          consecutive_failures: number
          last_failed_at: string | null
          locked_until: string | null
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          consecutive_failures?: number
          last_failed_at?: string | null
          locked_until?: string | null
          updated_at?: string
          username: string
        }
        Update: {
          consecutive_failures?: number
          last_failed_at?: string | null
          locked_until?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          category: string
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: number
          is_read: boolean
          kind: string
          params: NonNullable<Json>
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: never
          is_read?: boolean
          kind: string
          params?: NonNullable<Json>
          recipient_id: string
        }
        Update: {
          category?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: never
          is_read?: boolean
          kind?: string
          params?: NonNullable<Json>
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_balances: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          effective_date: string
          id: string
          notes: string | null
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by: string
          effective_date: string
          id?: string
          notes?: string | null
          supplier_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          effective_date?: string
          id?: string
          notes?: string | null
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opening_balances_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opening_balances_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: true
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          id: string
          payment_id: string
          purchase_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by: string
          id?: string
          payment_id: string
          purchase_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          id?: string
          payment_id?: string
          purchase_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payment_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchase_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          correction_count: number
          created_at: string
          created_by: string
          effective_date: string
          excess_amount: number | null
          id: string
          needs_review: boolean
          notes: string | null
          reference: string | null
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          correction_count?: number
          created_at?: string
          created_by: string
          effective_date: string
          excess_amount?: number | null
          id: string
          needs_review?: boolean
          notes?: string | null
          reference?: string | null
          supplier_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          correction_count?: number
          created_at?: string
          created_by?: string
          effective_date?: string
          excess_amount?: number | null
          id?: string
          needs_review?: boolean
          notes?: string | null
          reference?: string | null
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          created_by: string | null
          disabled_at: string | null
          disabled_by: string | null
          display_name: string
          id: string
          is_active: boolean
          language: string
          must_change_password: boolean
          theme: string
          updated_at: string
          username: string
          walkthrough_completed: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          disabled_at?: string | null
          disabled_by?: string | null
          display_name: string
          id: string
          is_active?: boolean
          language?: string
          must_change_password?: boolean
          theme?: string
          updated_at?: string
          username: string
          walkthrough_completed?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string | null
          disabled_at?: string | null
          disabled_by?: string | null
          display_name?: string
          id?: string
          is_active?: boolean
          language?: string
          must_change_password?: boolean
          theme?: string
          updated_at?: string
          username?: string
          walkthrough_completed?: boolean
        }
        Relationships: []
      }
      purchase_lines: {
        Row: {
          calculated_total: number
          created_at: string
          created_by: string
          id: string
          item_id: string
          line_no: number
          line_total: number | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          override_total: number | null
          purchase_id: string
          quantity: number
          status: string
          stock_count: number
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calculated_total: number
          created_at?: string
          created_by: string
          id: string
          item_id: string
          line_no: number
          line_total?: never
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          override_total?: number | null
          purchase_id: string
          quantity: number
          status?: string
          stock_count: number
          unit_price: number
          updated_at?: string
        }
        Update: {
          calculated_total?: number
          created_at?: string
          created_by?: string
          id?: string
          item_id?: string
          line_no?: number
          line_total?: never
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          override_total?: number | null
          purchase_id?: string
          quantity?: number
          status?: string
          stock_count?: number
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_lines_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_lines_override_by_fkey"
            columns: ["override_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_lines_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchase_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_lines_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          correction_count: number
          created_at: string
          created_by: string
          effective_date: string
          entry_mode: string
          id: string
          invoice_date: string | null
          invoice_ref: string | null
          notes: string | null
          status: string
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          correction_count?: number
          created_at?: string
          created_by: string
          effective_date: string
          entry_mode: string
          id: string
          invoice_date?: string | null
          invoice_ref?: string | null
          notes?: string | null
          status: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          correction_count?: number
          created_at?: string
          created_by?: string
          effective_date?: string
          entry_mode?: string
          id?: string
          invoice_date?: string | null
          invoice_ref?: string | null
          notes?: string | null
          status?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_returns: {
        Row: {
          correction_count: number
          created_at: string
          created_by: string
          effective_date: string
          excess_amount: number | null
          id: string
          item_id: string
          needs_review: boolean
          quantity: number
          reason: string
          supplier_id: string
          total_value: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          correction_count?: number
          created_at?: string
          created_by: string
          effective_date: string
          excess_amount?: number | null
          id: string
          item_id: string
          needs_review?: boolean
          quantity: number
          reason: string
          supplier_id: string
          total_value: number
          updated_at?: string
        }
        Update: {
          correction_count?: number
          created_at?: string
          created_by?: string
          effective_date?: string
          excess_amount?: number | null
          id?: string
          item_id?: string
          needs_review?: boolean
          quantity?: number
          reason?: string
          supplier_id?: string
          total_value?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_returns_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_returns_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_returns_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          created_at: string
          created_by: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          disabled_at: string | null
          disabled_by: string | null
          duplicate_matches: Json | null
          id: string
          name: string
          name_norm: string | null
          notes: string | null
          phone: string
          phone_key: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          created_by: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          disabled_at?: string | null
          disabled_by?: string | null
          duplicate_matches?: Json | null
          id?: string
          name: string
          name_norm?: never
          notes?: string | null
          phone: string
          phone_key?: never
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          disabled_at?: string | null
          disabled_by?: string | null
          duplicate_matches?: Json | null
          id?: string
          name?: string
          name_norm?: never
          notes?: string | null
          phone?: string
          phone_key?: never
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_disabled_by_fkey"
            columns: ["disabled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      payment_list: {
        Row: {
          allocated: number | null
          amount: number | null
          correction_count: number | null
          created_at: string | null
          created_by: string | null
          creator_name: string | null
          effective_date: string | null
          excess_amount: number | null
          id: string | null
          needs_review: boolean | null
          notes: string | null
          reference: string | null
          supplier_id: string | null
          supplier_name: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_list: {
        Row: {
          correction_count: number | null
          created_at: string | null
          created_by: string | null
          creator_name: string | null
          effective_date: string | null
          entry_mode: string | null
          id: string | null
          invoice_date: string | null
          invoice_ref: string | null
          item_ids: string | null
          item_names: string | null
          line_count: number | null
          status: string | null
          supplier_id: string | null
          supplier_name: string | null
          total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "purchases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      return_list: {
        Row: {
          correction_count: number | null
          created_at: string | null
          created_by: string | null
          creator_name: string | null
          effective_date: string | null
          excess_amount: number | null
          id: string | null
          item_id: string | null
          item_name: string | null
          needs_review: boolean | null
          quantity: number | null
          reason: string | null
          supplier_id: string | null
          supplier_name: string | null
          total_value: number | null
          unit: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "supplier_returns_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_returns_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_returns_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      bulk_update_items: {
        Args: { _ack?: string[]; _changes: Json }
        Returns: Json
      }
      correct_payment: {
        Args: {
          _correction_id: string
          _id: string
          _p: Json
          _reason?: string
        }
        Returns: Json
      }
      correct_purchase: {
        Args: {
          _correction_id: string
          _p: Json
          _pid: string
          _reason?: string
        }
        Returns: Json
      }
      correct_return: {
        Args: {
          _correction_id: string
          _id: string
          _p: Json
          _reason?: string
        }
        Returns: Json
      }
      create_item: { Args: { _ack?: string[]; _p: Json }; Returns: Json }
      create_payment: { Args: { _ack?: string[]; _p: Json }; Returns: Json }
      create_purchase: { Args: { _ack?: string[]; _p: Json }; Returns: Json }
      create_return: { Args: { _ack?: string[]; _p: Json }; Returns: Json }
      create_supplier: { Args: { _ack?: string[]; _p: Json }; Returns: Json }
      dd_actor: { Args: Record<PropertyKey, never>; Returns: string }
      dd_apply_item_change: {
        Args: {
          _active: boolean
          _actor: string
          _iid: string
          _name: string
          _unit: string
        }
        Returns: undefined
      }
      dd_attach: {
        Args: {
          _actor: string
          _entity_id: string
          _entity_type: string
          _files: Json
        }
        Returns: undefined
      }
      dd_balance: { Args: { _as_of?: string; _sid: string }; Returns: number }
      dd_can_correct: {
        Args: { _actor: string; _created_at: string; _created_by: string }
        Returns: undefined
      }
      dd_cancel_purchase: {
        Args: { _actor: string; _pid: string; _reason: string }
        Returns: undefined
      }
      dd_date: { Args: { _field?: string; _v: string }; Returns: string }
      dd_date_warnings: {
        Args: { _d: string; _supplier_created: string }
        Returns: Json
      }
      dd_display_name: { Args: { _uid: string }; Returns: string }
      dd_item_has_history: { Args: { _iid: string }; Returns: boolean }
      dd_item_matches: {
        Args: { _exclude: string; _name: string }
        Returns: Json
      }
      dd_norm: { Args: { _t: string }; Returns: string }
      dd_notify: {
        Args: {
          _category: string
          _entity_id: string
          _entity_type: string
          _kind: string
          _params: Json
          _recipient: string
        }
        Returns: undefined
      }
      dd_notify_owner: {
        Args: {
          _actor: string
          _category: string
          _entity_id: string
          _entity_type: string
          _kind: string
          _params: Json
        }
        Returns: undefined
      }
      dd_num: {
        Args: { _allow_zero?: boolean; _field: string; _v: string }
        Returns: number
      }
      dd_owner_id: { Args: Record<PropertyKey, never>; Returns: string }
      dd_payment_snapshot: { Args: { _id: string }; Returns: Json }
      dd_payment_warnings: {
        Args: {
          _amt: number
          _d: string
          _exclude: string
          _exclude_amount: number
          _ref: string
          _s: Omit<
            Database["public"]["Tables"]["suppliers"]["Row"],
            Database["public"]["Tables"]["suppliers"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      dd_phone_key: { Args: { _t: string }; Returns: string }
      dd_purchase_dup_checks: {
        Args: {
          _d: string
          _exclude: string
          _norm: Json
          _ref: string
          _sid: string
        }
        Returns: Json
      }
      dd_purchase_snapshot: { Args: { _pid: string }; Returns: Json }
      dd_purchase_total: { Args: { _pid: string }; Returns: number }
      dd_return_snapshot: { Args: { _id: string }; Returns: Json }
      dd_return_warnings: {
        Args: {
          _d: string
          _exclude: string
          _exclude_value: number
          _iid: string
          _q: number
          _s: Omit<
            Database["public"]["Tables"]["suppliers"]["Row"],
            Database["public"]["Tables"]["suppliers"]["ComputedFields"]
          >
          _val: number
        }
        Returns: Json
      }
      dd_supplier_matches: {
        Args: { _exclude: string; _name: string; _phone: string }
        Returns: Json
      }
      dd_text: { Args: { _max: number; _v: string }; Returns: string }
      dd_today: { Args: Record<PropertyKey, never>; Returns: string }
      dd_unacked: { Args: { _ack: string[]; _w: Json }; Returns: boolean }
      dd_unit_is_integer: { Args: { _u: string }; Returns: boolean }
      dd_validate_line: {
        Args: { _keep_item: string; _l: Json }
        Returns: Json
      }
      dd_validate_return: {
        Args: { _p: Json }
        Returns: Record<string, unknown>
      }
      decide_purchase_cancellation: {
        Args: { _approve: boolean; _reason?: string; _request_id: string }
        Returns: Json
      }
      decide_supplier: {
        Args: { _approve: boolean; _reason?: string; _sid: string }
        Returns: Json
      }
      delete_unused_item: {
        Args: { _confirm_name: string; _iid: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_session: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      item_history_flags: {
        Args: { _item_ids: string[] }
        Returns: {
          has_history: boolean
          item_id: string
        }[]
      }
      item_last_prices: {
        Args: { _item_ids: string[] }
        Returns: {
          effective_date: string
          item_id: string
          unit_price: number
        }[]
      }
      owner_cancel_purchase: {
        Args: { _pid: string; _reason: string; _request_id: string }
        Returns: Json
      }
      owner_list_sessions: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          display_name: string
          ip: string
          last_refreshed_at: string
          session_id: string
          user_agent: string
          user_id: string
          username: string
        }[]
      }
      owner_revoke_session: {
        Args: { _session_id: string }
        Returns: undefined
      }
      purchase_spending: {
        Args: { _from: string; _to: string }
        Returns: number
      }
      recent_frequent_items: {
        Args: { _limit?: number }
        Returns: {
          item_id: string
          last_used: string
          uses_30d: number
        }[]
      }
      record_action_result: {
        Args: { _action: string; _detail?: string; _success: boolean }
        Returns: number
      }
      record_balance_verification: { Args: { _p: Json }; Returns: Json }
      request_purchase_cancellation: {
        Args: { _pid: string; _reason: string; _request_id: string }
        Returns: Json
      }
      revoke_all_sessions: { Args: { _user_id: string }; Returns: number }
      set_opening_balance: {
        Args: {
          _amount: string
          _effective_date: string
          _notes?: string
          _reason?: string
          _sid: string
        }
        Returns: Json
      }
      set_payment_allocations: {
        Args: { _allocations: Json; _payment_id: string }
        Returns: Json
      }
      set_supplier_status: {
        Args: {
          _ack?: string[]
          _active: boolean
          _pending_decision?: string
          _sid: string
        }
        Returns: Json
      }
      supplier_balance: { Args: { _sid: string }; Returns: number }
      supplier_balances: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance: number
          name: string
          needs_review: boolean
          status: string
          supplier_id: string
        }[]
      }
      supplier_ledger: {
        Args: { _sid: string }
        Returns: {
          amount: number
          balance: number
          detail: string
          effect: number
          effective_date: string
          entered_at: string
          entry_id: string
          entry_type: string
          needs_review: boolean
          reference: string
          related_id: string
          status: string
        }[]
      }
      update_item: { Args: { _ack?: string[]; _p: Json }; Returns: Json }
      update_my_preferences: {
        Args: {
          _language?: string
          _theme?: string
          _walkthrough_completed?: boolean
        }
        Returns: undefined
      }
      update_supplier: { Args: { _ack?: string[]; _p: Json }; Returns: Json }
      user_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          id: string
          username: string
        }[]
      }
      write_audit: {
        Args: {
          _action: string
          _actor: string
          _after?: Json
          _before?: Json
          _category: string
          _entity_id: string
          _entity_type: string
          _metadata?: Json
          _reason?: string
          _summary: string
        }
        Returns: number
      }
    }
    Enums: {
      app_role: "owner" | "staff"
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
      app_role: ["owner", "staff"],
    },
  },
} as const
