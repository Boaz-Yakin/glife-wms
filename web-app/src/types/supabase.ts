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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action_type: string
          actor_id: string | null
          actor_name: string | null
          actor_role: string | null
          created_at: string
          description: string
          diff_data: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          source_app: string
          tenant_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_id?: string | null
          actor_name?: string | null
          actor_role?: string | null
          created_at?: string
          description: string
          diff_data?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          source_app?: string
          tenant_id?: string | null
          user_agent?: string | null
        }
        Update: {
          action_type?: string
          actor_id?: string | null
          actor_name?: string | null
          actor_role?: string | null
          created_at?: string
          description?: string
          diff_data?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          source_app?: string
          tenant_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      auth_login_attempts: {
        Row: {
          failed_count: number
          locked_until: string | null
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          failed_count?: number
          locked_until?: string | null
          phone: string
          updated_at?: string
        }
        Update: {
          failed_count?: number
          locked_until?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      billing_invoices: {
        Row: {
          base_amount: number
          created_at: string
          discount_amount: number
          id: string
          invoice_number: string
          paid_at: string | null
          payment_method: string | null
          payment_status: string
          plan_tier: string
          receipt_url: string | null
          tenant_id: string
          total_amount: number
          usage_amount: number
        }
        ComputedFields: never
        Insert: {
          base_amount?: number
          created_at?: string
          discount_amount?: number
          id?: string
          invoice_number: string
          paid_at?: string | null
          payment_method?: string | null
          payment_status?: string
          plan_tier: string
          receipt_url?: string | null
          tenant_id: string
          total_amount?: number
          usage_amount?: number
        }
        Update: {
          base_amount?: number
          created_at?: string
          discount_amount?: number
          id?: string
          invoice_number?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_status?: string
          plan_tier?: string
          receipt_url?: string | null
          tenant_id?: string
          total_amount?: number
          usage_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "billing_invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_billing_contracts: {
        Row: {
          billing_currency: string
          client_id: string
          created_at: string
          daily_cbm_storage_fee: number
          daily_chilled_pallet_fee: number
          daily_pallet_storage_fee: number
          id: string
          inbound_handling_fee_per_box: number
          outbound_picking_fee_per_ea: number
          packing_fee_per_order: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_currency?: string
          client_id: string
          created_at?: string
          daily_cbm_storage_fee?: number
          daily_chilled_pallet_fee?: number
          daily_pallet_storage_fee?: number
          id?: string
          inbound_handling_fee_per_box?: number
          outbound_picking_fee_per_ea?: number
          packing_fee_per_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          billing_currency?: string
          client_id?: string
          created_at?: string
          daily_cbm_storage_fee?: number
          daily_chilled_pallet_fee?: number
          daily_pallet_storage_fee?: number
          id?: string
          inbound_handling_fee_per_box?: number
          outbound_picking_fee_per_ea?: number
          packing_fee_per_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_billing_contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_billing_contracts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          code: string
          created_at: string | null
          id: string
          is_active: boolean
          name: string
          tenant_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          is_active?: boolean
          name: string
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          is_active?: boolean
          name?: string
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_count_requests: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          created_at: string | null
          id: string
          item_id: string | null
          location_id: string
          priority: string | null
          reported_by: string | null
          requested_by: string | null
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string | null
          id?: string
          item_id?: string | null
          location_id: string
          priority?: string | null
          reported_by?: string | null
          requested_by?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string | null
          id?: string
          item_id?: string | null
          location_id?: string
          priority?: string | null
          reported_by?: string | null
          requested_by?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cycle_count_requests_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_count_requests_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_count_requests_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_count_requests_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_count_requests_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "v_warehouse_summary"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "cycle_count_requests_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_count_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          detail: string | null
          id: string
          load_code: string | null
          load_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          load_code?: string | null
          load_id?: string | null
          tenant_id?: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          load_code?: string | null
          load_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_audit_logs_load_id_fkey"
            columns: ["load_id"]
            isOneToOne: false
            referencedRelation: "dispatch_loads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_drivers: {
        Row: {
          created_at: string
          display_name: string
          driver_code: string
          id: string
          is_active: boolean
          normalized_name: string | null
          source_origin: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          driver_code: string
          id?: string
          is_active?: boolean
          normalized_name?: never
          source_origin?: string
          tenant_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          driver_code?: string
          id?: string
          is_active?: boolean
          normalized_name?: never
          source_origin?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_drivers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_loads: {
        Row: {
          conflict_overridden: boolean
          conflict_reason: string | null
          created_at: string
          created_by: string | null
          created_by_email: string | null
          details: string | null
          dispatch_date: string
          driver_id: string
          gmail_thread_id: string | null
          id: string
          last_checked_at: string | null
          last_reply_at: string | null
          load_code: string
          order_id: string | null
          recipient_cc: string[]
          recipient_to: string[]
          response_summary: string | null
          route: string
          sent_message_id: string | null
          status: Database["public"]["Enums"]["dispatch_load_status"]
          tenant_id: string
          updated_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          conflict_overridden?: boolean
          conflict_reason?: string | null
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          details?: string | null
          dispatch_date: string
          driver_id: string
          gmail_thread_id?: string | null
          id?: string
          last_checked_at?: string | null
          last_reply_at?: string | null
          load_code: string
          order_id?: string | null
          recipient_cc?: string[]
          recipient_to?: string[]
          response_summary?: string | null
          route: string
          sent_message_id?: string | null
          status?: Database["public"]["Enums"]["dispatch_load_status"]
          tenant_id?: string
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          conflict_overridden?: boolean
          conflict_reason?: string | null
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          details?: string | null
          dispatch_date?: string
          driver_id?: string
          gmail_thread_id?: string | null
          id?: string
          last_checked_at?: string | null
          last_reply_at?: string | null
          load_code?: string
          order_id?: string | null
          recipient_cc?: string[]
          recipient_to?: string[]
          response_summary?: string | null
          route?: string
          sent_message_id?: string | null
          status?: Database["public"]["Enums"]["dispatch_load_status"]
          tenant_id?: string
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_loads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_loads_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "dispatch_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_loads_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_loads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_loads_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "dispatch_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_master_reviews: {
        Row: {
          candidate_name: string
          detected_at: string
          entity_type: Database["public"]["Enums"]["dispatch_master_entity_type"]
          id: string
          normalized_name: string | null
          notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source_ref: string
          status: Database["public"]["Enums"]["dispatch_review_status"]
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_name: string
          detected_at?: string
          entity_type: Database["public"]["Enums"]["dispatch_master_entity_type"]
          id?: string
          normalized_name?: never
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_ref?: string
          status?: Database["public"]["Enums"]["dispatch_review_status"]
          tenant_id?: string
        }
        Update: {
          candidate_name?: string
          detected_at?: string
          entity_type?: Database["public"]["Enums"]["dispatch_master_entity_type"]
          id?: string
          normalized_name?: never
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_ref?: string
          status?: Database["public"]["Enums"]["dispatch_review_status"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_master_reviews_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispatch_master_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_tlj_sync_runs: {
        Row: {
          error_message: string | null
          finished_at: string | null
          id: string
          new_candidates_added: number
          rows_scanned: number
          source_sheet_id: string
          started_at: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          error_message?: string | null
          finished_at?: string | null
          id?: string
          new_candidates_added?: number
          rows_scanned?: number
          source_sheet_id: string
          started_at?: string
          status: string
          tenant_id?: string
        }
        Update: {
          error_message?: string | null
          finished_at?: string | null
          id?: string
          new_candidates_added?: number
          rows_scanned?: number
          source_sheet_id?: string
          started_at?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_tlj_sync_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_vehicles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          is_active: boolean
          normalized_name: string | null
          source_origin: string
          tenant_id: string
          truck_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          is_active?: boolean
          normalized_name?: never
          source_origin?: string
          tenant_id?: string
          truck_code: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          is_active?: boolean
          normalized_name?: never
          source_origin?: string
          tenant_id?: string
          truck_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_shipment_notice_items: {
        Row: {
          asn_id: string
          created_at: string
          expected_qty: number
          expiration_date: string | null
          id: string
          item_id: string
          lot_no: string | null
          received_qty: number
        }
        ComputedFields: never
        Insert: {
          asn_id: string
          created_at?: string
          expected_qty: number
          expiration_date?: string | null
          id?: string
          item_id: string
          lot_no?: string | null
          received_qty?: number
        }
        Update: {
          asn_id?: string
          created_at?: string
          expected_qty?: number
          expiration_date?: string | null
          id?: string
          item_id?: string
          lot_no?: string | null
          received_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "inbound_shipment_notice_items_asn_id_fkey"
            columns: ["asn_id"]
            isOneToOne: false
            referencedRelation: "inbound_shipment_notices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbound_shipment_notice_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbound_shipment_notice_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_shipment_notices: {
        Row: {
          asn_no: string
          carrier_name: string | null
          created_at: string
          expected_delivery_date: string
          id: string
          note: string | null
          partner_id: string
          status: string
          tenant_id: string
          tracking_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asn_no: string
          carrier_name?: string | null
          created_at?: string
          expected_delivery_date: string
          id?: string
          note?: string | null
          partner_id: string
          status?: string
          tenant_id: string
          tracking_number?: string | null
          updated_at?: string
        }
        Update: {
          asn_no?: string
          carrier_name?: string | null
          created_at?: string
          expected_delivery_date?: string
          id?: string
          note?: string | null
          partner_id?: string
          status?: string
          tenant_id?: string
          tracking_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbound_shipment_notices_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbound_shipment_notices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integrity_findings: {
        Row: {
          detected_at: string
          domain: string
          finding_count: number
          finding_fingerprint: string
          id: string
          resolved_at: string | null
          rule_id: string
          sample_payload: NonNullable<Json>
          severity: string
          status: string
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          detected_at?: string
          domain: string
          finding_count?: number
          finding_fingerprint: string
          id?: string
          resolved_at?: string | null
          rule_id: string
          sample_payload?: NonNullable<Json>
          severity: string
          status?: string
          tenant_id?: string | null
        }
        Update: {
          detected_at?: string
          domain?: string
          finding_count?: number
          finding_fingerprint?: string
          id?: string
          resolved_at?: string | null
          rule_id?: string
          sample_payload?: NonNullable<Json>
          severity?: string
          status?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integrity_findings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          allocated_qty: number
          client_id: string | null
          created_at: string | null
          expiration_date: string | null
          id: string
          item_id: string
          location_id: string
          lot_no: string | null
          on_hand_qty: number
          tenant_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          allocated_qty?: number
          client_id?: string | null
          created_at?: string | null
          expiration_date?: string | null
          id?: string
          item_id: string
          location_id: string
          lot_no?: string | null
          on_hand_qty?: number
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          allocated_qty?: number
          client_id?: string | null
          created_at?: string | null
          expiration_date?: string | null
          id?: string
          item_id?: string
          location_id?: string
          lot_no?: string | null
          on_hand_qty?: number
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "v_warehouse_summary"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "inventory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_adjustments: {
        Row: {
          adjusted_by: string | null
          created_at: string | null
          id: string
          inventory_id: string
          new_qty: number
          previous_qty: number
          reason: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          adjusted_by?: string | null
          created_at?: string | null
          id?: string
          inventory_id: string
          new_qty: number
          previous_qty: number
          reason?: string | null
          tenant_id?: string | null
        }
        Update: {
          adjusted_by?: string | null
          created_at?: string | null
          id?: string
          inventory_id?: string
          new_qty?: number
          previous_qty?: number
          reason?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_adjustments_adjusted_by_fkey"
            columns: ["adjusted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_adjustments_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_adjustments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_audit_items: {
        Row: {
          adjustment_reason: string | null
          audit_id: string
          created_at: string
          credit_amount: number
          deficit_qty: number
          final_order_qty: number
          id: string
          item_id: string
          physical_count: number
          return_note: string | null
          return_qty: number
          return_reason:
            | Database["public"]["Enums"]["return_reason_type"]
            | null
          suggested_order_qty: number
          target_par: number
          tenant_id: string | null
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjustment_reason?: string | null
          audit_id: string
          created_at?: string
          credit_amount?: number
          deficit_qty?: number
          final_order_qty?: number
          id?: string
          item_id: string
          physical_count?: number
          return_note?: string | null
          return_qty?: number
          return_reason?:
            | Database["public"]["Enums"]["return_reason_type"]
            | null
          suggested_order_qty?: number
          target_par?: number
          tenant_id?: string | null
          unit_price?: number
          updated_at?: string
        }
        Update: {
          adjustment_reason?: string | null
          audit_id?: string
          created_at?: string
          credit_amount?: number
          deficit_qty?: number
          final_order_qty?: number
          id?: string
          item_id?: string
          physical_count?: number
          return_note?: string | null
          return_qty?: number
          return_reason?:
            | Database["public"]["Enums"]["return_reason_type"]
            | null
          suggested_order_qty?: number
          target_par?: number
          tenant_id?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_audit_items_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "inventory_audits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_audit_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_audit_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_audit_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_audits: {
        Row: {
          auditor_id: string | null
          created_at: string
          id: string
          notes: string | null
          order_id: string | null
          started_at: string
          status: Database["public"]["Enums"]["audit_status"]
          store_id: string
          submitted_at: string | null
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auditor_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          order_id?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["audit_status"]
          store_id: string
          submitted_at?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          auditor_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          order_id?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["audit_status"]
          store_id?: string
          submitted_at?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_audits_auditor_id_fkey"
            columns: ["auditor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_audits_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_audits_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_audits_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      item_conversions: {
        Row: {
          auto_dekit_on_order: boolean
          child_item_id: string
          conversion_ratio: number
          created_at: string | null
          id: string
          note: string | null
          parent_item_id: string
          target_location_id: string | null
          tenant_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          auto_dekit_on_order?: boolean
          child_item_id: string
          conversion_ratio: number
          created_at?: string | null
          id?: string
          note?: string | null
          parent_item_id: string
          target_location_id?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          auto_dekit_on_order?: boolean
          child_item_id?: string
          conversion_ratio?: number
          created_at?: string | null
          id?: string
          note?: string | null
          parent_item_id?: string
          target_location_id?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "item_conversions_child_item_id_fkey"
            columns: ["child_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_conversions_child_item_id_fkey"
            columns: ["child_item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_conversions_parent_item_id_fkey"
            columns: ["parent_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_conversions_parent_item_id_fkey"
            columns: ["parent_item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_conversions_target_location_id_fkey"
            columns: ["target_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_conversions_target_location_id_fkey"
            columns: ["target_location_id"]
            isOneToOne: false
            referencedRelation: "v_warehouse_summary"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "item_conversions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          box_barcode: string | null
          box_price: number | null
          category: string | null
          client_id: string
          created_at: string | null
          desc_en: string | null
          id: string
          image_url: string | null
          is_active: boolean | null
          item_volume: number | null
          lead_time_days: number | null
          manufacturer_id: string | null
          min_outbound_days: number | null
          min_stock_qty: number | null
          name_en: string
          note: string | null
          pack_price: number | null
          shelf_life_days: number | null
          sku: string
          supplier_id: string | null
          target_service_level: number | null
          tenant_id: string | null
          unit_price: number
          units_per_box: number | null
          uom: string
          upc: string | null
          updated_at: string | null
          volume_unit: string | null
          zone_type: Database["public"]["Enums"]["zone_type"]
        }
        ComputedFields: never
        Insert: {
          box_barcode?: string | null
          box_price?: number | null
          category?: string | null
          client_id: string
          created_at?: string | null
          desc_en?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          item_volume?: number | null
          lead_time_days?: number | null
          manufacturer_id?: string | null
          min_outbound_days?: number | null
          min_stock_qty?: number | null
          name_en: string
          note?: string | null
          pack_price?: number | null
          shelf_life_days?: number | null
          sku: string
          supplier_id?: string | null
          target_service_level?: number | null
          tenant_id?: string | null
          unit_price: number
          units_per_box?: number | null
          uom: string
          upc?: string | null
          updated_at?: string | null
          volume_unit?: string | null
          zone_type?: Database["public"]["Enums"]["zone_type"]
        }
        Update: {
          box_barcode?: string | null
          box_price?: number | null
          category?: string | null
          client_id?: string
          created_at?: string | null
          desc_en?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          item_volume?: number | null
          lead_time_days?: number | null
          manufacturer_id?: string | null
          min_outbound_days?: number | null
          min_stock_qty?: number | null
          name_en?: string
          note?: string | null
          pack_price?: number | null
          shelf_life_days?: number | null
          sku?: string
          supplier_id?: string | null
          target_service_level?: number | null
          tenant_id?: string | null
          unit_price?: number
          units_per_box?: number | null
          uom?: string
          upc?: string | null
          updated_at?: string | null
          volume_unit?: string | null
          zone_type?: Database["public"]["Enums"]["zone_type"]
        }
        Relationships: [
          {
            foreignKeyName: "items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_manufacturer_id_fkey"
            columns: ["manufacturer_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          code: string
          created_at: string | null
          id: string
          pos_x: number | null
          pos_y: number | null
          rotation: number | null
          temperature_zone: string | null
          tenant_id: string | null
          updated_at: string | null
          zone_type: Database["public"]["Enums"]["zone_type"]
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          pos_x?: number | null
          pos_y?: number | null
          rotation?: number | null
          temperature_zone?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          zone_type: Database["public"]["Enums"]["zone_type"]
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          pos_x?: number | null
          pos_y?: number | null
          rotation?: number | null
          temperature_zone?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          zone_type?: Database["public"]["Enums"]["zone_type"]
        }
        Relationships: [
          {
            foreignKeyName: "locations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_login_attempts: {
        Row: {
          failed_count: number
          locked_until: string | null
          operator_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          failed_count?: number
          locked_until?: string | null
          operator_key: string
          updated_at?: string
        }
        Update: {
          failed_count?: number
          locked_until?: string | null
          operator_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_item_allocations: {
        Row: {
          allocated_qty: number
          created_at: string | null
          id: string
          inventory_id: string
          order_item_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          allocated_qty: number
          created_at?: string | null
          id?: string
          inventory_id: string
          order_item_id: string
          updated_at?: string | null
        }
        Update: {
          allocated_qty?: number
          created_at?: string | null
          id?: string
          inventory_id?: string
          order_item_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_item_allocations_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_allocations_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string | null
          custom_item_name: string | null
          discount_rate: number | null
          id: string
          invoice_amount: number | null
          is_taxable: boolean | null
          item_id: string | null
          order_id: string
          picked_qty: number | null
          price: number
          qty: number
          requested_uom: string | null
          tenant_id: string | null
          uom: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          custom_item_name?: string | null
          discount_rate?: number | null
          id?: string
          invoice_amount?: number | null
          is_taxable?: boolean | null
          item_id?: string | null
          order_id: string
          picked_qty?: number | null
          price: number
          qty: number
          requested_uom?: string | null
          tenant_id?: string | null
          uom: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          custom_item_name?: string | null
          discount_rate?: number | null
          id?: string
          invoice_amount?: number | null
          is_taxable?: boolean | null
          item_id?: string | null
          order_id?: string
          picked_qty?: number | null
          price?: number
          qty?: number
          requested_uom?: string | null
          tenant_id?: string | null
          uom?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_users: {
        Row: {
          created_at: string | null
          id: string
          name: string
          password_hash: string
          phone: string
          role: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          password_hash: string
          phone: string
          role?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          password_hash?: string
          phone?: string
          role?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          billing_address: string | null
          cancelled_categories: Json | null
          category_credits: Json | null
          category_invoices: Json | null
          client_id: string | null
          created_at: string | null
          deleted_at: string | null
          discount_amount: number | null
          id: string
          invoice_date: string | null
          invoice_number: string | null
          note: string | null
          order_date: string | null
          order_no: string
          requested_delivery_date: string | null
          shipping_address: string | null
          shipping_method: string | null
          status: Database["public"]["Enums"]["order_status"]
          store_id: string
          tax_amount: number | null
          tenant_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          billing_address?: string | null
          cancelled_categories?: Json | null
          category_credits?: Json | null
          category_invoices?: Json | null
          client_id?: string | null
          created_at?: string | null
          deleted_at?: string | null
          discount_amount?: number | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          note?: string | null
          order_date?: string | null
          order_no: string
          requested_delivery_date?: string | null
          shipping_address?: string | null
          shipping_method?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          store_id: string
          tax_amount?: number | null
          tenant_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          billing_address?: string | null
          cancelled_categories?: Json | null
          category_credits?: Json | null
          category_invoices?: Json | null
          client_id?: string | null
          created_at?: string | null
          deleted_at?: string | null
          discount_amount?: number | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          note?: string | null
          order_date?: string | null
          order_no?: string
          requested_delivery_date?: string | null
          shipping_address?: string | null
          shipping_method?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          store_id?: string
          tax_amount?: number | null
          tenant_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      pallet_histories: {
        Row: {
          action_type: string
          created_at: string
          from_location_id: string | null
          id: number
          notes: string | null
          operator_name: string
          pallet_id: string
          to_location_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          from_location_id?: string | null
          id?: never
          notes?: string | null
          operator_name: string
          pallet_id: string
          to_location_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          from_location_id?: string | null
          id?: never
          notes?: string | null
          operator_name?: string
          pallet_id?: string
          to_location_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pallet_histories_from_location_id_fkey"
            columns: ["from_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pallet_histories_from_location_id_fkey"
            columns: ["from_location_id"]
            isOneToOne: false
            referencedRelation: "v_warehouse_summary"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "pallet_histories_pallet_id_fkey"
            columns: ["pallet_id"]
            isOneToOne: false
            referencedRelation: "pallets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pallet_histories_to_location_id_fkey"
            columns: ["to_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pallet_histories_to_location_id_fkey"
            columns: ["to_location_id"]
            isOneToOne: false
            referencedRelation: "v_warehouse_summary"
            referencedColumns: ["location_id"]
          },
        ]
      }
      pallets: {
        Row: {
          batch_no: string
          client_id: string
          created_at: string
          id: string
          location_id: string
          notes: string | null
          operator_name: string
          pallet_no: string
          stack_count: number
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_no: string
          client_id: string
          created_at?: string
          id?: string
          location_id: string
          notes?: string | null
          operator_name: string
          pallet_no: string
          stack_count?: number
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          batch_no?: string
          client_id?: string
          created_at?: string
          id?: string
          location_id?: string
          notes?: string | null
          operator_name?: string
          pallet_no?: string
          stack_count?: number
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pallets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pallets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pallets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "v_warehouse_summary"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "pallets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          address: string | null
          contact_person: string | null
          created_at: string | null
          email: string | null
          id: string
          name: string
          phone: string | null
          tenant_id: string | null
          type: Database["public"]["Enums"]["partner_type"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          contact_person?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          tenant_id?: string | null
          type?: Database["public"]["Enums"]["partner_type"]
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          contact_person?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          tenant_id?: string | null
          type?: Database["public"]["Enums"]["partner_type"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      picking_waves: {
        Row: {
          assigned_picker_id: string | null
          cluster_criteria: Json | null
          created_at: string
          id: string
          name: string
          picked_qty: number
          status: string
          tenant_id: string
          total_items: number
          total_orders: number
          total_qty: number
          updated_at: string
          wave_no: string
          zone_type: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_picker_id?: string | null
          cluster_criteria?: Json | null
          created_at?: string
          id?: string
          name: string
          picked_qty?: number
          status?: string
          tenant_id: string
          total_items?: number
          total_orders?: number
          total_qty?: number
          updated_at?: string
          wave_no: string
          zone_type?: string | null
        }
        Update: {
          assigned_picker_id?: string | null
          cluster_criteria?: Json | null
          created_at?: string
          id?: string
          name?: string
          picked_qty?: number
          status?: string
          tenant_id?: string
          total_items?: number
          total_orders?: number
          total_qty?: number
          updated_at?: string
          wave_no?: string
          zone_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "picking_waves_assigned_picker_id_fkey"
            columns: ["assigned_picker_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "picking_waves_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      print_jobs: {
        Row: {
          copies: number
          created_at: string
          document_type: string
          error_message: string | null
          id: string
          printed_at: string | null
          printer_name: string | null
          status: Database["public"]["Enums"]["print_job_status"]
          target_id: string
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          copies?: number
          created_at?: string
          document_type: string
          error_message?: string | null
          id?: string
          printed_at?: string | null
          printer_name?: string | null
          status?: Database["public"]["Enums"]["print_job_status"]
          target_id: string
          task_id?: string | null
        }
        Update: {
          copies?: number
          created_at?: string
          document_type?: string
          error_message?: string | null
          id?: string
          printed_at?: string | null
          printer_name?: string | null
          status?: Database["public"]["Enums"]["print_job_status"]
          target_id?: string
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "print_jobs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "secretary_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      sandy_springs_item_histories: {
        Row: {
          action_type: string
          after_qty: number
          before_qty: number
          created_at: string
          from_location_code: string | null
          id: number
          item_id: string
          notes: string | null
          operator_name: string
          order_unit: string
          qty_delta: number
          to_location_code: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          after_qty?: number
          before_qty?: number
          created_at?: string
          from_location_code?: string | null
          id?: never
          item_id: string
          notes?: string | null
          operator_name: string
          order_unit?: string
          qty_delta?: number
          to_location_code: string
        }
        Update: {
          action_type?: string
          after_qty?: number
          before_qty?: number
          created_at?: string
          from_location_code?: string | null
          id?: never
          item_id?: string
          notes?: string | null
          operator_name?: string
          order_unit?: string
          qty_delta?: number
          to_location_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "sandy_springs_item_histories_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "sandy_springs_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sandy_springs_items: {
        Row: {
          category: string | null
          created_at: string
          ea_per_box: number
          ea_per_pac: number
          id: string
          is_active: boolean
          item_name_en: string | null
          item_name_kr: string | null
          kr_sap_code: string | null
          kr_sap_norm: string | null
          location_code: string
          location_id: string
          material_type: string | null
          notes: string | null
          operator_name: string
          order_unit: string
          pac_per_box: number
          sort_order: number
          stock_qty: number
          tenant_id: string
          updated_at: string
          us_sap_code: string
          us_sap_norm: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          ea_per_box?: number
          ea_per_pac?: number
          id?: string
          is_active?: boolean
          item_name_en?: string | null
          item_name_kr?: string | null
          kr_sap_code?: string | null
          kr_sap_norm?: string | null
          location_code: string
          location_id: string
          material_type?: string | null
          notes?: string | null
          operator_name?: string
          order_unit?: string
          pac_per_box?: number
          sort_order?: number
          stock_qty?: number
          tenant_id: string
          updated_at?: string
          us_sap_code: string
          us_sap_norm: string
        }
        Update: {
          category?: string | null
          created_at?: string
          ea_per_box?: number
          ea_per_pac?: number
          id?: string
          is_active?: boolean
          item_name_en?: string | null
          item_name_kr?: string | null
          kr_sap_code?: string | null
          kr_sap_norm?: string | null
          location_code?: string
          location_id?: string
          material_type?: string | null
          notes?: string | null
          operator_name?: string
          order_unit?: string
          pac_per_box?: number
          sort_order?: number
          stock_qty?: number
          tenant_id?: string
          updated_at?: string
          us_sap_code?: string
          us_sap_norm?: string
        }
        Relationships: [
          {
            foreignKeyName: "sandy_springs_items_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sandy_springs_items_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "v_warehouse_summary"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "sandy_springs_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      secretary_audit_logs: {
        Row: {
          action: string
          after_state: NonNullable<Json>
          before_state: NonNullable<Json>
          created_at: string
          id: string
          operator_id: string
          record_id: string
          table_name: string
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          after_state: NonNullable<Json>
          before_state: NonNullable<Json>
          created_at?: string
          id?: string
          operator_id: string
          record_id: string
          table_name: string
          task_id?: string | null
        }
        Update: {
          action?: string
          after_state?: NonNullable<Json>
          before_state?: NonNullable<Json>
          created_at?: string
          id?: string
          operator_id?: string
          record_id?: string
          table_name?: string
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "secretary_audit_logs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "secretary_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      secretary_tasks: {
        Row: {
          action_type: string
          created_at: string
          diff_summary: string
          error_message: string | null
          id: string
          parameters: NonNullable<Json>
          status: Database["public"]["Enums"]["secretary_task_status"]
          telegram_chat_id: number
          telegram_message_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          diff_summary: string
          error_message?: string | null
          id?: string
          parameters?: NonNullable<Json>
          status?: Database["public"]["Enums"]["secretary_task_status"]
          telegram_chat_id: number
          telegram_message_id?: number | null
          updated_at?: string
        }
        Update: {
          action_type?: string
          created_at?: string
          diff_summary?: string
          error_message?: string | null
          id?: string
          parameters?: NonNullable<Json>
          status?: Database["public"]["Enums"]["secretary_task_status"]
          telegram_chat_id?: number
          telegram_message_id?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      store_credits: {
        Row: {
          audit_id: string | null
          created_at: string
          credit_amount: number
          credit_unit_price: number
          id: string
          item_id: string
          note: string | null
          return_qty: number
          return_reason: Database["public"]["Enums"]["return_reason_type"]
          status: string
          store_id: string
          tenant_id: string | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          audit_id?: string | null
          created_at?: string
          credit_amount?: number
          credit_unit_price?: number
          id?: string
          item_id: string
          note?: string | null
          return_qty: number
          return_reason?: Database["public"]["Enums"]["return_reason_type"]
          status?: string
          store_id: string
          tenant_id?: string | null
          unit_price?: number
        }
        Update: {
          audit_id?: string | null
          created_at?: string
          credit_amount?: number
          credit_unit_price?: number
          id?: string
          item_id?: string
          note?: string | null
          return_qty?: number
          return_reason?: Database["public"]["Enums"]["return_reason_type"]
          status?: string
          store_id?: string
          tenant_id?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "store_credits_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "inventory_audits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_credits_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_credits_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_credits_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_credits_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_item_prices: {
        Row: {
          client_id: string | null
          created_at: string
          custom_price: number
          id: string
          item_id: string
          note: string | null
          price_tier: string | null
          store_id: string | null
          tenant_id: string
          uom: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          custom_price: number
          id?: string
          item_id: string
          note?: string | null
          price_tier?: string | null
          store_id?: string | null
          tenant_id: string
          uom?: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          custom_price?: number
          id?: string
          item_id?: string
          note?: string | null
          price_tier?: string | null
          store_id?: string | null
          tenant_id?: string
          uom?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_item_prices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_prices_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_prices_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_prices_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_prices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_item_targets: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          item_id: string
          min_order_qty: number
          par_level: number
          store_id: string
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          item_id: string
          min_order_qty?: number
          par_level?: number
          store_id: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          item_id?: string
          min_order_qty?: number
          par_level?: number
          store_id?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_item_targets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_targets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_targets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_targets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_target_logs: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          item_id: string
          new_par: number
          old_par: number
          reason: string | null
          store_id: string
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          item_id: string
          new_par: number
          old_par: number
          reason?: string | null
          store_id: string
          tenant_id?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          item_id?: string
          new_par?: number
          old_par?: number
          reason?: string | null
          store_id?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_target_logs_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_target_logs_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_target_logs_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_target_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_target_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          address: string | null
          client_id: string
          contact_person: string | null
          created_at: string | null
          credit_limit: number
          id: string
          is_active: boolean
          latitude: number | null
          longitude: number | null
          name: string
          note: string | null
          outstanding_balance: number
          phone: string | null
          price_tier: string
          store_no: string
          tenant_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          client_id: string
          contact_person?: string | null
          created_at?: string | null
          credit_limit?: number
          id?: string
          is_active?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          note?: string | null
          outstanding_balance?: number
          phone?: string | null
          price_tier?: string
          store_no: string
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          client_id?: string
          contact_person?: string | null
          created_at?: string | null
          credit_limit?: number
          id?: string
          is_active?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          note?: string | null
          outstanding_balance?: number
          phone?: string | null
          price_tier?: string
          store_no?: string
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stores_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          admin_notes: string | null
          category: string
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          id: string
          message: string
          priority: string
          status: string
          subject: string
          tenant_id: string
          ticket_number: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          category?: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          message: string
          priority?: string
          status?: string
          subject: string
          tenant_id: string
          ticket_number: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          category?: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          message?: string
          priority?: string
          status?: string
          subject?: string
          tenant_id?: string
          ticket_number?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          created_at: string | null
          description: string | null
          key: string
          updated_at: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          key: string
          updated_at?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          created_at?: string | null
          description?: string | null
          key?: string
          updated_at?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      tenant_api_keys: {
        Row: {
          created_at: string
          expires_at: string | null
          hashed_secret: string
          id: string
          is_active: boolean
          key_prefix: string
          last_used_at: string | null
          name: string
          permissions: NonNullable<Json>
          rate_limit_per_minute: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          hashed_secret: string
          id?: string
          is_active?: boolean
          key_prefix: string
          last_used_at?: string | null
          name: string
          permissions?: NonNullable<Json>
          rate_limit_per_minute?: number
          tenant_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          hashed_secret?: string
          id?: string
          is_active?: boolean
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          permissions?: NonNullable<Json>
          rate_limit_per_minute?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_api_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_settings: {
        Row: {
          auto_dekit_enabled: boolean | null
          created_at: string | null
          currency: string | null
          currency_symbol: string | null
          default_dekit_location_id: string | null
          favicon_url: string | null
          logo_url: string | null
          onboarding_completed: boolean
          onboarding_step: number
          perishable_mode: boolean | null
          primary_color: string | null
          stock_policy: string | null
          tenant_id: string
          timezone: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          auto_dekit_enabled?: boolean | null
          created_at?: string | null
          currency?: string | null
          currency_symbol?: string | null
          default_dekit_location_id?: string | null
          favicon_url?: string | null
          logo_url?: string | null
          onboarding_completed?: boolean
          onboarding_step?: number
          perishable_mode?: boolean | null
          primary_color?: string | null
          stock_policy?: string | null
          tenant_id: string
          timezone?: string | null
          updated_at?: string | null
        }
        Update: {
          auto_dekit_enabled?: boolean | null
          created_at?: string | null
          currency?: string | null
          currency_symbol?: string | null
          default_dekit_location_id?: string | null
          favicon_url?: string | null
          logo_url?: string | null
          onboarding_completed?: boolean
          onboarding_step?: number
          perishable_mode?: boolean | null
          primary_color?: string | null
          stock_policy?: string | null
          tenant_id?: string
          timezone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_settings_default_dekit_location_id_fkey"
            columns: ["default_dekit_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_settings_default_dekit_location_id_fkey"
            columns: ["default_dekit_location_id"]
            isOneToOne: false
            referencedRelation: "v_warehouse_summary"
            referencedColumns: ["location_id"]
          },
          {
            foreignKeyName: "tenant_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_subscriptions: {
        Row: {
          billing_cycle: string
          billing_key: string | null
          canceled_at: string | null
          card_info: Json | null
          created_at: string
          current_period_end: string
          current_period_start: string
          id: string
          payment_method: string
          plan_tier: string
          status: string
          tenant_id: string
          trial_end_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string
          billing_key?: string | null
          canceled_at?: string | null
          card_info?: Json | null
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          id?: string
          payment_method?: string
          plan_tier?: string
          status?: string
          tenant_id: string
          trial_end_at?: string | null
          updated_at?: string
        }
        Update: {
          billing_cycle?: string
          billing_key?: string | null
          canceled_at?: string | null
          card_info?: Json | null
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          id?: string
          payment_method?: string
          plan_tier?: string
          status?: string
          tenant_id?: string
          trial_end_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_usage_meters: {
        Row: {
          created_at: string
          id: string
          metric_type: string
          period_month: string
          tenant_id: string
          unit_price: number
          updated_at: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metric_type: string
          period_month: string
          tenant_id: string
          unit_price?: number
          updated_at?: string
          usage_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          metric_type?: string
          period_month?: string
          tenant_id?: string
          unit_price?: number
          updated_at?: string
          usage_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "tenant_usage_meters_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_webhooks: {
        Row: {
          created_at: string
          failure_count: number
          id: string
          is_active: boolean
          last_status_code: number | null
          last_triggered_at: string | null
          secret_key: string
          subscribed_events: NonNullable<Json>
          tenant_id: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failure_count?: number
          id?: string
          is_active?: boolean
          last_status_code?: number | null
          last_triggered_at?: string | null
          secret_key: string
          subscribed_events?: NonNullable<Json>
          tenant_id: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          failure_count?: number
          id?: string
          is_active?: boolean
          last_status_code?: number | null
          last_triggered_at?: string | null
          secret_key?: string
          subscribed_events?: NonNullable<Json>
          tenant_id?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_webhooks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          business_number: string | null
          code: string
          company_name: string
          contact_email: string | null
          contact_phone: string | null
          created_at: string | null
          custom_domain: string | null
          id: string
          subscription_plan: string | null
          subscription_status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          business_number?: string | null
          code: string
          company_name: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          custom_domain?: string | null
          id?: string
          subscription_plan?: string | null
          subscription_status?: string | null
          updated_at?: string | null
        }
        Update: {
          business_number?: string | null
          code?: string
          company_name?: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          custom_domain?: string | null
          id?: string
          subscription_plan?: string | null
          subscription_status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      third_party_logistics_ledger: {
        Row: {
          chilled_pallet_count: number
          client_id: string
          created_at: string
          handling_fee: number
          id: string
          inbound_boxes: number
          inbound_fee: number
          outbound_items_count: number
          outbound_orders_count: number
          pallet_count: number
          record_date: string
          settlement_month: string
          storage_fee: number
          tenant_id: string
          total_daily_fee: number
        }
        ComputedFields: never
        Insert: {
          chilled_pallet_count?: number
          client_id: string
          created_at?: string
          handling_fee?: number
          id?: string
          inbound_boxes?: number
          inbound_fee?: number
          outbound_items_count?: number
          outbound_orders_count?: number
          pallet_count?: number
          record_date: string
          settlement_month: string
          storage_fee?: number
          tenant_id: string
          total_daily_fee?: number
        }
        Update: {
          chilled_pallet_count?: number
          client_id?: string
          created_at?: string
          handling_fee?: number
          id?: string
          inbound_boxes?: number
          inbound_fee?: number
          outbound_items_count?: number
          outbound_orders_count?: number
          pallet_count?: number
          record_date?: string
          settlement_month?: string
          storage_fee?: number
          tenant_id?: string
          total_daily_fee?: number
        }
        Relationships: [
          {
            foreignKeyName: "third_party_logistics_ledger_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "third_party_logistics_ledger_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string | null
          first_name: string
          id: string
          last_name: string | null
          must_change_pin: boolean
          partner_id: string | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          status: string | null
          tenant_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          first_name: string
          id: string
          last_name?: string | null
          must_change_pin?: boolean
          partner_id?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          status?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          first_name?: string
          id?: string
          last_name?: string | null
          must_change_pin?: boolean
          partner_id?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          status?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "users_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_layouts: {
        Row: {
          created_at: string
          grid_height: number
          grid_width: number
          id: string
          is_active: boolean
          layout_data: NonNullable<Json>
          tenant_id: string
          updated_at: string
          warehouse_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grid_height?: number
          grid_width?: number
          id?: string
          is_active?: boolean
          layout_data?: NonNullable<Json>
          tenant_id: string
          updated_at?: string
          warehouse_name?: string
        }
        Update: {
          created_at?: string
          grid_height?: number
          grid_width?: number
          id?: string
          is_active?: boolean
          layout_data?: NonNullable<Json>
          tenant_id?: string
          updated_at?: string
          warehouse_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_layouts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_operators: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          must_change_pin: boolean
          name: string
          pin_code: string
          pin_hash: string | null
          role: string
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          must_change_pin?: boolean
          name: string
          pin_code: string
          pin_hash?: string | null
          role?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          must_change_pin?: boolean
          name?: string
          pin_code?: string
          pin_hash?: string | null
          role?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_operators_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wave_orders: {
        Row: {
          created_at: string
          id: string
          order_id: string
          status: string
          tote_barcode: string
          tote_no: number
          wave_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          status?: string
          tote_barcode: string
          tote_no: number
          wave_id: string
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          status?: string
          tote_barcode?: string
          tote_no?: number
          wave_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wave_orders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wave_orders_wave_id_fkey"
            columns: ["wave_id"]
            isOneToOne: false
            referencedRelation: "picking_waves"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      items_with_pricing: {
        Row: {
          box_price: number | null
          category: string | null
          client_id: string | null
          created_at: string | null
          desc_en: string | null
          effective_price: number | null
          id: string | null
          image_url: string | null
          is_active: boolean | null
          item_volume: number | null
          manufacturer_id: string | null
          min_stock_qty: number | null
          name_en: string | null
          note: string | null
          pack_price: number | null
          shelf_life_days: number | null
          sku: string | null
          supplier_id: string | null
          unit_price: number | null
          units_per_box: number | null
          uom: string | null
          upc: string | null
          updated_at: string | null
          volume_unit: string | null
          zone_type: Database["public"]["Enums"]["zone_type"] | null
        }
        ComputedFields: never
        Insert: {
          box_price?: number | null
          category?: string | null
          client_id?: string | null
          created_at?: string | null
          desc_en?: string | null
          effective_price?: never
          id?: string | null
          image_url?: string | null
          is_active?: boolean | null
          item_volume?: number | null
          manufacturer_id?: string | null
          min_stock_qty?: number | null
          name_en?: string | null
          note?: string | null
          pack_price?: number | null
          shelf_life_days?: number | null
          sku?: string | null
          supplier_id?: string | null
          unit_price?: number | null
          units_per_box?: number | null
          uom?: string | null
          upc?: string | null
          updated_at?: string | null
          volume_unit?: string | null
          zone_type?: Database["public"]["Enums"]["zone_type"] | null
        }
        Update: {
          box_price?: number | null
          category?: string | null
          client_id?: string | null
          created_at?: string | null
          desc_en?: string | null
          effective_price?: never
          id?: string | null
          image_url?: string | null
          is_active?: boolean | null
          item_volume?: number | null
          manufacturer_id?: string | null
          min_stock_qty?: number | null
          name_en?: string | null
          note?: string | null
          pack_price?: number | null
          shelf_life_days?: number | null
          sku?: string | null
          supplier_id?: string | null
          unit_price?: number | null
          units_per_box?: number | null
          uom?: string | null
          upc?: string | null
          updated_at?: string | null
          volume_unit?: string | null
          zone_type?: Database["public"]["Enums"]["zone_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_manufacturer_id_fkey"
            columns: ["manufacturer_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      v_store_item_targets: {
        Row: {
          category: string | null
          display_order: number | null
          id: string | null
          is_active: boolean | null
          item_id: string | null
          item_name: string | null
          par_boxes: number | null
          par_level: number | null
          sku: string | null
          store_id: string | null
          store_name: string | null
          store_no: string | null
          units_per_box: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "store_item_targets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_targets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_with_pricing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_item_targets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      v_warehouse_summary: {
        Row: {
          batch_list: string | null
          is_double_stack: boolean | null
          location_code: string | null
          location_id: string | null
          max_stack_count: number | null
          pallet_list: string | null
          physical_pallet_count: number | null
          slot_status: string | null
          stored_pallet_count: number | null
          zone_type: Database["public"]["Enums"]["zone_type"] | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      adjust_inventory_stock: {
        Args: {
          p_inventory_id: string
          p_new_qty: number
          p_reason: string
          p_user_id: string
        }
        Returns: undefined
      }
      admin_apply_repair_allocations: {
        Args: {
          p_actor_id: string
          p_reason: string
          p_snapshot_hash: string
          p_target_inventory_ids: string[]
          p_tenant_id: string
        }
        Returns: Json
      }
      admin_diagnose_allocations: {
        Args: { p_tenant_id: string }
        Returns: Json
      }
      admin_get_active_locks: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_get_db_telemetry: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_preview_repair_allocations: {
        Args: { p_limit?: number; p_tenant_id: string }
        Returns: Json
      }
      admin_run_security_lint: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      allocate_order_stock: { Args: { p_order_id: string }; Returns: number }
      allocate_single_order_item: {
        Args: { p_order_item_id: string }
        Returns: number
      }
      apply_store_credit_charge: {
        Args: { p_order_amount: number; p_store_id: string }
        Returns: Json
      }
      approve_dispatch_master_review: {
        Args: {
          p_actor_id: string
          p_decision: string
          p_notes?: string
          p_review_id: string
        }
        Returns: Json
      }
      auto_generate_warehouse_locations: {
        Args: {
          p_levels_per_rack: number
          p_racks_per_zone: number
          p_temp_zones: string[]
          p_tenant_id: string
          p_zone_codes: string[]
        }
        Returns: Json
      }
      calculate_daily_3pl_settlement: {
        Args: { p_date?: string; p_tenant_id: string }
        Returns: Json
      }
      calculate_item_dynamic_thresholds: {
        Args: { p_client_id?: string; p_lookback_days?: number }
        Returns: {
          daily_velocity: number
          demand_std_dev: number
          has_history: boolean
          item_id: string
          lead_time_days: number
          name_en: string
          reorder_point: number
          safety_stock: number
          sku: string
          surplus_point: number
        }[]
      }
      check_dispatch_conflicts: {
        Args: {
          p_dispatch_date: string
          p_driver_id: string
          p_exclude_load_id?: string
          p_tenant_id: string
          p_vehicle_id: string
        }
        Returns: Json
      }
      check_store_credit_limit: {
        Args: { p_order_amount: number; p_store_id: string }
        Returns: Json
      }
      clone_store_targets: {
        Args: {
          p_overwrite?: boolean
          p_source_store_id: string
          p_target_store_id: string
        }
        Returns: number
      }
      complete_picking_wave: { Args: { p_wave_id: string }; Returns: Json }
      complete_tenant_onboarding: {
        Args: { p_tenant_id: string }
        Returns: Json
      }
      create_order: { Args: { p_items: Json; p_order: Json }; Returns: string }
      create_picking_wave: {
        Args: {
          p_cluster_criteria?: Json
          p_name: string
          p_order_ids: string[]
          p_wave_no: string
          p_zone_type?: string
        }
        Returns: Json
      }
      deallocate_order_stock: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      dekit_bundle_item: {
        Args: {
          p_from_location_id?: string
          p_operator_id?: string
          p_parent_item_id: string
          p_parent_qty: number
          p_tenant_id: string
        }
        Returns: Json
      }
      dekit_multi_to_single: {
        Args: {
          p_from_location_id?: string
          p_operator_id?: string
          p_parent_item_id: string
          p_parent_qty: number
        }
        Returns: Json
      }
      fulfill_order_stock: {
        Args: { p_operator_id?: string; p_order_id: string }
        Returns: undefined
      }
      get_current_tenant_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_effective_price_for_item: {
        Args: { p_item_id: string; p_order_uom?: string }
        Returns: number
      }
      get_item_effective_price: {
        Args: {
          p_box_price: number
          p_pack_price: number
          p_unit_price: number
          p_uom: string
        }
        Returns: number
      }
      get_item_virtual_available_stock: {
        Args: { p_item_id: string }
        Returns: Json
      }
      get_my_role: { Args: Record<PropertyKey, never>; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_platform_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      record_login_failure: { Args: { p_phone: string }; Returns: string }
      submit_store_audit_order: {
        Args: { p_audit_id: string; p_notes?: string; p_user_id?: string }
        Returns: string
      }
      sync_all_active_order_allocations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sync_tenant_usage_meter: {
        Args: { p_period_month?: string; p_tenant_id: string }
        Returns: Json
      }
      verify_warehouse_operator_pin: {
        Args: { p_operator_name: string; p_pin: string; p_tenant_id?: string }
        Returns: Json
      }
    }
    Enums: {
      audit_status: "in_progress" | "submitted" | "cancelled"
      dispatch_load_status:
        | "DRAFT"
        | "AWAITING_REPLY"
        | "CONFIRMED"
        | "CHANGE_REQUESTED"
        | "REVIEW_REQUIRED"
        | "CANCELLED"
      dispatch_master_entity_type: "TRUCK" | "DRIVER"
      dispatch_review_status: "PENDING" | "APPROVED" | "REJECTED"
      order_status:
        | "PENDING"
        | "RECEIVED"
        | "ALLOCATED"
        | "PICKING"
        | "PICKED"
        | "DISPATCHED"
        | "CANCELED"
        | "PACKED"
        | "INVOICED"
        | "SHIPPED"
      partner_type: "MANUFACTURER" | "SUPPLIER" | "BOTH"
      print_job_status: "QUEUED" | "PROCESSING" | "PRINTED" | "FAILED"
      return_reason_type: "DAMAGED" | "OUT_OF_DATE" | "DEFECTIVE" | "OTHER"
      secretary_task_status:
        | "DRAFT"
        | "PENDING_APPROVAL"
        | "APPROVED"
        | "REJECTED"
        | "COMPLETED"
        | "FAILED"
      user_role:
        | "ADMIN"
        | "INSPECTOR"
        | "PICKER"
        | "STORE"
        | "SUPERVISOR"
        | "SUPER_ADMIN"
        | "VENDOR"
      zone_type: "A" | "F" | "S"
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
      audit_status: ["in_progress", "submitted", "cancelled"],
      dispatch_load_status: [
        "DRAFT",
        "AWAITING_REPLY",
        "CONFIRMED",
        "CHANGE_REQUESTED",
        "REVIEW_REQUIRED",
        "CANCELLED",
      ],
      dispatch_master_entity_type: ["TRUCK", "DRIVER"],
      dispatch_review_status: ["PENDING", "APPROVED", "REJECTED"],
      order_status: [
        "PENDING",
        "RECEIVED",
        "ALLOCATED",
        "PICKING",
        "PICKED",
        "DISPATCHED",
        "CANCELED",
        "PACKED",
        "INVOICED",
        "SHIPPED",
      ],
      partner_type: ["MANUFACTURER", "SUPPLIER", "BOTH"],
      print_job_status: ["QUEUED", "PROCESSING", "PRINTED", "FAILED"],
      return_reason_type: ["DAMAGED", "OUT_OF_DATE", "DEFECTIVE", "OTHER"],
      secretary_task_status: [
        "DRAFT",
        "PENDING_APPROVAL",
        "APPROVED",
        "REJECTED",
        "COMPLETED",
        "FAILED",
      ],
      user_role: [
        "ADMIN",
        "INSPECTOR",
        "PICKER",
        "STORE",
        "SUPERVISOR",
        "SUPER_ADMIN",
        "VENDOR",
      ],
      zone_type: ["A", "F", "S"],
    },
  },
} as const
