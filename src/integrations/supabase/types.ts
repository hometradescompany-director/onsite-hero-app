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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      approval_requests: {
        Row: {
          approver_id: string | null
          consumed_at: string | null
          consumed_by: string | null
          decided_at: string | null
          decision_reason: string | null
          entity_id: string | null
          entity_type: string | null
          expires_at: string | null
          id: string
          payload: NonNullable<Json>
          permission_key: string
          plan_digest: string | null
          request_reason: string | null
          requested_at: string
          requested_by: string
          status: string
        }
        ComputedFields: never
        Insert: {
          approver_id?: string | null
          consumed_at?: string | null
          consumed_by?: string | null
          decided_at?: string | null
          decision_reason?: string | null
          entity_id?: string | null
          entity_type?: string | null
          expires_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          permission_key: string
          plan_digest?: string | null
          request_reason?: string | null
          requested_at?: string
          requested_by: string
          status?: string
        }
        Update: {
          approver_id?: string | null
          consumed_at?: string | null
          consumed_by?: string | null
          decided_at?: string | null
          decision_reason?: string | null
          entity_id?: string | null
          entity_type?: string | null
          expires_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          permission_key?: string
          plan_digest?: string | null
          request_reason?: string | null
          requested_at?: string
          requested_by?: string
          status?: string
        }
        Relationships: []
      }
      assemblies: {
        Row: {
          archived_at: string | null
          archived_reason: string | null
          category: string | null
          created_at: string
          default_price: number | null
          description: string | null
          effective_from: string | null
          effective_to: string | null
          id: string
          is_active: boolean
          name: string
          source_module: string | null
          source_record_id: string | null
          superseded_by_id: string | null
          sync_status: string | null
          synced_at: string | null
          updated_at: string
          version_number: number
          warranty_tier_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string
          default_price?: number | null
          description?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name: string
          source_module?: string | null
          source_record_id?: string | null
          superseded_by_id?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          version_number?: number
          warranty_tier_id?: string | null
        }
        Update: {
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string
          default_price?: number | null
          description?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name?: string
          source_module?: string | null
          source_record_id?: string | null
          superseded_by_id?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          version_number?: number
          warranty_tier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assemblies_superseded_by_id_fkey"
            columns: ["superseded_by_id"]
            isOneToOne: false
            referencedRelation: "assemblies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assemblies_warranty_tier_id_fkey"
            columns: ["warranty_tier_id"]
            isOneToOne: false
            referencedRelation: "warranty_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      assembly_items: {
        Row: {
          assembly_id: string
          created_at: string
          id: string
          item_id: string
          item_kind: string
          notes: string | null
          position: number
          quantity: number
        }
        ComputedFields: never
        Insert: {
          assembly_id: string
          created_at?: string
          id?: string
          item_id: string
          item_kind: string
          notes?: string | null
          position?: number
          quantity?: number
        }
        Update: {
          assembly_id?: string
          created_at?: string
          id?: string
          item_id?: string
          item_kind?: string
          notes?: string | null
          position?: number
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "assembly_items_assembly_id_fkey"
            columns: ["assembly_id"]
            isOneToOne: false
            referencedRelation: "assemblies"
            referencedColumns: ["id"]
          },
        ]
      }
      atlas_access_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          spam_suspected: boolean
          team: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          spam_suspected?: boolean
          team: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          spam_suspected?: boolean
          team?: string
        }
        Relationships: []
      }
      cloud_budget_settings: {
        Row: {
          bigquery_max_bytes_billed: number
          cloud_run_max_instances: number
          created_at: string
          daily_budget_aud: number
          emergency_disable: boolean
          human_approval_threshold_aud: number
          id: string
          monthly_budget_aud: number
          promotional_credit_aud: number
          promotional_credit_expires_on: string | null
          singleton: boolean
          storage_ceiling_gb: number
          updated_at: string
          vertex_per_request_ceiling_aud: number
        }
        ComputedFields: never
        Insert: {
          bigquery_max_bytes_billed?: number
          cloud_run_max_instances?: number
          created_at?: string
          daily_budget_aud?: number
          emergency_disable?: boolean
          human_approval_threshold_aud?: number
          id?: string
          monthly_budget_aud?: number
          promotional_credit_aud?: number
          promotional_credit_expires_on?: string | null
          singleton?: boolean
          storage_ceiling_gb?: number
          updated_at?: string
          vertex_per_request_ceiling_aud?: number
        }
        Update: {
          bigquery_max_bytes_billed?: number
          cloud_run_max_instances?: number
          created_at?: string
          daily_budget_aud?: number
          emergency_disable?: boolean
          human_approval_threshold_aud?: number
          id?: string
          monthly_budget_aud?: number
          promotional_credit_aud?: number
          promotional_credit_expires_on?: string | null
          singleton?: boolean
          storage_ceiling_gb?: number
          updated_at?: string
          vertex_per_request_ceiling_aud?: number
        }
        Relationships: []
      }
      cloud_health_checks: {
        Row: {
          checked_at: string
          checked_by: string | null
          detail: string | null
          error_code: string | null
          id: string
          latency_ms: number | null
          ok: boolean
          service_key: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          checked_by?: string | null
          detail?: string | null
          error_code?: string | null
          id?: string
          latency_ms?: number | null
          ok: boolean
          service_key: string
        }
        Update: {
          checked_at?: string
          checked_by?: string | null
          detail?: string | null
          error_code?: string | null
          id?: string
          latency_ms?: number | null
          ok?: boolean
          service_key?: string
        }
        Relationships: []
      }
      cloud_integrations: {
        Row: {
          auth_method: string
          created_at: string
          enabled: boolean
          estimated_month_spend_aud: number
          human_approval_required: boolean
          id: string
          last_error: string | null
          last_success_at: string | null
          last_test_at: string | null
          monthly_budget_aud: number
          notes: string | null
          permission_scope: string
          project_id: string | null
          provider: string
          region: string | null
          service_account_email: string | null
          service_key: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_method?: string
          created_at?: string
          enabled?: boolean
          estimated_month_spend_aud?: number
          human_approval_required?: boolean
          id?: string
          last_error?: string | null
          last_success_at?: string | null
          last_test_at?: string | null
          monthly_budget_aud?: number
          notes?: string | null
          permission_scope?: string
          project_id?: string | null
          provider?: string
          region?: string | null
          service_account_email?: string | null
          service_key: string
          status?: string
          updated_at?: string
        }
        Update: {
          auth_method?: string
          created_at?: string
          enabled?: boolean
          estimated_month_spend_aud?: number
          human_approval_required?: boolean
          id?: string
          last_error?: string | null
          last_success_at?: string | null
          last_test_at?: string | null
          monthly_budget_aud?: number
          notes?: string | null
          permission_scope?: string
          project_id?: string | null
          provider?: string
          region?: string | null
          service_account_email?: string | null
          service_key?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      cloud_usage_events: {
        Row: {
          actor_user_id: string | null
          bytes_processed: number
          error_code: string | null
          estimated_cost_aud: number
          id: string
          input_tokens: number
          latency_ms: number | null
          mission_id: string | null
          model: string | null
          occurred_at: string
          output_tokens: number
          provider: string
          purpose: string
          service_key: string
          success: boolean
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          bytes_processed?: number
          error_code?: string | null
          estimated_cost_aud?: number
          id?: string
          input_tokens?: number
          latency_ms?: number | null
          mission_id?: string | null
          model?: string | null
          occurred_at?: string
          output_tokens?: number
          provider?: string
          purpose: string
          service_key: string
          success?: boolean
        }
        Update: {
          actor_user_id?: string | null
          bytes_processed?: number
          error_code?: string | null
          estimated_cost_aud?: number
          id?: string
          input_tokens?: number
          latency_ms?: number | null
          mission_id?: string | null
          model?: string | null
          occurred_at?: string
          output_tokens?: number
          provider?: string
          purpose?: string
          service_key?: string
          success?: boolean
        }
        Relationships: []
      }
      codex_documents: {
        Row: {
          body: NonNullable<Json>
          content_hash: string
          contract_version: string
          created_at: string
          id: string
          organization_id: string
          provenance: Json | null
          refusal_reasons: NonNullable<Json>
          status: Database["public"]["Enums"]["codex_document_status"]
          submitted_by: string
          supersedes_id: string | null
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: NonNullable<Json>
          content_hash: string
          contract_version: string
          created_at?: string
          id?: string
          organization_id: string
          provenance?: Json | null
          refusal_reasons?: NonNullable<Json>
          status: Database["public"]["Enums"]["codex_document_status"]
          submitted_by?: string
          supersedes_id?: string | null
          unit_id?: string | null
        }
        Update: {
          body?: NonNullable<Json>
          content_hash?: string
          contract_version?: string
          created_at?: string
          id?: string
          organization_id?: string
          provenance?: Json | null
          refusal_reasons?: NonNullable<Json>
          status?: Database["public"]["Enums"]["codex_document_status"]
          submitted_by?: string
          supersedes_id?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "codex_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_documents_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "codex_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_links: {
        Row: {
          communication_id: string
          confidence: number
          created_at: string
          id: string
          reason: string | null
          target_id: string
          target_kind: string
        }
        ComputedFields: never
        Insert: {
          communication_id: string
          confidence?: number
          created_at?: string
          id?: string
          reason?: string | null
          target_id: string
          target_kind: string
        }
        Update: {
          communication_id?: string
          confidence?: number
          created_at?: string
          id?: string
          reason?: string | null
          target_id?: string
          target_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_links_communication_id_fkey"
            columns: ["communication_id"]
            isOneToOne: false
            referencedRelation: "communications"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_sync_state: {
        Row: {
          channel: Database["public"]["Enums"]["comm_channel"]
          customer_id: string
          imported_count: number
          last_external_id: string | null
          last_occurred_at: string | null
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["comm_channel"]
          customer_id: string
          imported_count?: number
          last_external_id?: string | null
          last_occurred_at?: string | null
          source: string
          updated_at?: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["comm_channel"]
          customer_id?: string
          imported_count?: number
          last_external_id?: string | null
          last_occurred_at?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_sync_state_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      communications: {
        Row: {
          attachments: NonNullable<Json>
          body: string | null
          channel: Database["public"]["Enums"]["comm_channel"]
          contact_handle: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          dedup_hash: string
          direction: Database["public"]["Enums"]["comm_direction"]
          external_id: string | null
          id: string
          job_id: string | null
          occurred_at: string
          property_id: string | null
          raw: Json | null
          source: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          body?: string | null
          channel: Database["public"]["Enums"]["comm_channel"]
          contact_handle?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          dedup_hash: string
          direction: Database["public"]["Enums"]["comm_direction"]
          external_id?: string | null
          id?: string
          job_id?: string | null
          occurred_at: string
          property_id?: string | null
          raw?: Json | null
          source?: string
        }
        Update: {
          attachments?: NonNullable<Json>
          body?: string | null
          channel?: Database["public"]["Enums"]["comm_channel"]
          contact_handle?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          dedup_hash?: string
          direction?: Database["public"]["Enums"]["comm_direction"]
          external_id?: string | null
          id?: string
          job_id?: string | null
          occurred_at?: string
          property_id?: string | null
          raw?: Json | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "communications_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communications_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_history: {
        Row: {
          amount: number
          changed_by: string | null
          cost_type: string
          created_at: string
          currency: string
          effective_from: string
          effective_to: string | null
          entity_id: string
          entity_kind: string
          id: string
          metadata: NonNullable<Json>
          reason: string | null
          source: string | null
          source_ref: string | null
          supplier_id: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          changed_by?: string | null
          cost_type: string
          created_at?: string
          currency?: string
          effective_from?: string
          effective_to?: string | null
          entity_id: string
          entity_kind: string
          id?: string
          metadata?: NonNullable<Json>
          reason?: string | null
          source?: string | null
          source_ref?: string | null
          supplier_id?: string | null
          unit?: string | null
        }
        Update: {
          amount?: number
          changed_by?: string | null
          cost_type?: string
          created_at?: string
          currency?: string
          effective_from?: string
          effective_to?: string | null
          entity_id?: string
          entity_kind?: string
          id?: string
          metadata?: NonNullable<Json>
          reason?: string | null
          source?: string | null
          source_ref?: string | null
          supplier_id?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_history_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_history_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_properties: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          is_primary: boolean
          notes: string | null
          property_id: string
          role: string
          updated_at: string
          valid_from: string | null
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          is_primary?: boolean
          notes?: string | null
          property_id: string
          role?: string
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          is_primary?: boolean
          notes?: string | null
          property_id?: string
          role?: string
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_properties_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_properties_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          archived_at: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          merged_into_id: string | null
          name: string
          notes: string | null
          organisation_id: string | null
          phone: string | null
          public_token: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          merged_into_id?: string | null
          name: string
          notes?: string | null
          organisation_id?: string | null
          phone?: string | null
          public_token?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          merged_into_id?: string | null
          name?: string
          notes?: string | null
          organisation_id?: string | null
          phone?: string | null
          public_token?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_merged_into_id_fkey"
            columns: ["merged_into_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      denial_alert_subscriptions: {
        Row: {
          created_at: string
          created_by: string | null
          domains: string[]
          enabled: boolean
          id: string
          last_dedup_key: string | null
          last_raised_at: string | null
          name: string
          node_id: string
          node_label: string
          prefixes: string[]
          source: string | null
          stage: string | null
          subjects: string[]
          subscriber_user_ids: string[]
          threshold_count: number
          updated_at: string
          window_minutes: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          domains?: string[]
          enabled?: boolean
          id?: string
          last_dedup_key?: string | null
          last_raised_at?: string | null
          name: string
          node_id: string
          node_label?: string
          prefixes?: string[]
          source?: string | null
          stage?: string | null
          subjects?: string[]
          subscriber_user_ids?: string[]
          threshold_count?: number
          updated_at?: string
          window_minutes?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          domains?: string[]
          enabled?: boolean
          id?: string
          last_dedup_key?: string | null
          last_raised_at?: string | null
          name?: string
          node_id?: string
          node_label?: string
          prefixes?: string[]
          source?: string | null
          stage?: string | null
          subjects?: string[]
          subscriber_user_ids?: string[]
          threshold_count?: number
          updated_at?: string
          window_minutes?: number
        }
        Relationships: []
      }
      device_alert_rules: {
        Row: {
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          kind: string | null
          min_duration_seconds: number
          min_overdue_factor: number | null
          name: string
          subscriber_user_ids: string[]
          trigger: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          kind?: string | null
          min_duration_seconds?: number
          min_overdue_factor?: number | null
          name: string
          subscriber_user_ids?: string[]
          trigger: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          kind?: string | null
          min_duration_seconds?: number
          min_overdue_factor?: number | null
          name?: string
          subscriber_user_ids?: string[]
          trigger?: string
          updated_at?: string
        }
        Relationships: []
      }
      device_liveness_policies: {
        Row: {
          created_at: string
          expected_interval_seconds: number
          idle_factor: number
          kind: string
          stale_factor: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expected_interval_seconds: number
          idle_factor: number
          kind: string
          stale_factor: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          expected_interval_seconds?: number
          idle_factor?: number
          kind?: string
          stale_factor?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      diamond_attestations: {
        Row: {
          attested_at: string
          attested_by: string
          basis: string
          expires_at: string
          id: string
          revoked_at: string | null
          revoked_by: string | null
          statement: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          attested_at?: string
          attested_by: string
          basis: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          statement: string
          target_id: string
        }
        Update: {
          attested_at?: string
          attested_by?: string
          basis?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          statement?: string
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "diamond_attestations_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "diamond_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      diamond_control: {
        Row: {
          emergency_stop: boolean
          id: boolean
          note: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          emergency_stop?: boolean
          id?: boolean
          note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          emergency_stop?: boolean
          id?: boolean
          note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      diamond_findings: {
        Row: {
          confidence: number
          created_at: string
          id: string
          observation: string
          probe_id: string
          remediation: string
          reproduction: string | null
          run_id: string
          severity: string
          standing: string
          target_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          id?: string
          observation: string
          probe_id: string
          remediation: string
          reproduction?: string | null
          run_id: string
          severity?: string
          standing?: string
          target_id: string
          title: string
          updated_at?: string
        }
        Update: {
          confidence?: number
          created_at?: string
          id?: string
          observation?: string
          probe_id?: string
          remediation?: string
          reproduction?: string | null
          run_id?: string
          severity?: string
          standing?: string
          target_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "diamond_findings_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "diamond_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diamond_findings_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "diamond_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      diamond_notification_channels: {
        Row: {
          created_at: string
          created_by: string | null
          destination: string
          enabled: boolean
          events: string[]
          id: string
          kind: string
          label: string
          signing_secret: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          destination: string
          enabled?: boolean
          events?: string[]
          id?: string
          kind: string
          label: string
          signing_secret?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          destination?: string
          enabled?: boolean
          events?: string[]
          id?: string
          kind?: string
          label?: string
          signing_secret?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      diamond_notification_deliveries: {
        Row: {
          channel_id: string
          created_at: string
          detail: string | null
          event_name: string
          id: string
          payload: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          detail?: string | null
          event_name: string
          id?: string
          payload?: NonNullable<Json>
          status: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          detail?: string | null
          event_name?: string
          id?: string
          payload?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "diamond_notification_deliveries_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "diamond_notification_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      diamond_probe_results: {
        Row: {
          absence_kind: string | null
          created_at: string
          duration_ms: number
          id: string
          method: string
          observation: string
          outcome: string
          probe_id: string
          run_id: string
          status_code: number | null
        }
        ComputedFields: never
        Insert: {
          absence_kind?: string | null
          created_at?: string
          duration_ms?: number
          id?: string
          method: string
          observation: string
          outcome: string
          probe_id: string
          run_id: string
          status_code?: number | null
        }
        Update: {
          absence_kind?: string | null
          created_at?: string
          duration_ms?: number
          id?: string
          method?: string
          observation?: string
          outcome?: string
          probe_id?: string
          run_id?: string
          status_code?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "diamond_probe_results_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "diamond_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      diamond_refusals: {
        Row: {
          agent_id: string | null
          constrained: string
          created_at: string
          id: string
          intent: string
          operator_id: string | null
          reason: string
          refusals: string[]
          request_url: string | null
          run_id: string | null
          target_id: string | null
          tier: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          constrained: string
          created_at?: string
          id?: string
          intent: string
          operator_id?: string | null
          reason: string
          refusals?: string[]
          request_url?: string | null
          run_id?: string | null
          target_id?: string | null
          tier: string
        }
        Update: {
          agent_id?: string | null
          constrained?: string
          created_at?: string
          id?: string
          intent?: string
          operator_id?: string | null
          reason?: string
          refusals?: string[]
          request_url?: string | null
          run_id?: string | null
          target_id?: string | null
          tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "diamond_refusals_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "diamond_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diamond_refusals_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "diamond_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      diamond_remediation_tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          finding_id: string
          id: string
          notes: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          finding_id: string
          id?: string
          notes?: string | null
          status?: string
          title: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          finding_id?: string
          id?: string
          notes?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "diamond_remediation_tasks_finding_id_fkey"
            columns: ["finding_id"]
            isOneToOne: false
            referencedRelation: "diamond_findings"
            referencedColumns: ["id"]
          },
        ]
      }
      diamond_runs: {
        Row: {
          abort_reason: string | null
          agent_id: string
          envelope: NonNullable<Json>
          finished_at: string | null
          id: string
          operator_id: string
          probes_completed: number
          probes_planned: number | null
          reason: string
          requests_issued: number
          started_at: string
          status: string
          target_id: string
          tier: string
        }
        ComputedFields: never
        Insert: {
          abort_reason?: string | null
          agent_id: string
          envelope?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          operator_id: string
          probes_completed?: number
          probes_planned?: number | null
          reason: string
          requests_issued?: number
          started_at?: string
          status?: string
          target_id: string
          tier: string
        }
        Update: {
          abort_reason?: string | null
          agent_id?: string
          envelope?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          operator_id?: string
          probes_completed?: number
          probes_planned?: number | null
          reason?: string
          requests_issued?: number
          started_at?: string
          status?: string
          target_id?: string
          tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "diamond_runs_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "diamond_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      diamond_targets: {
        Row: {
          created_at: string
          created_by: string | null
          enabled: boolean
          exclude_hosts: string[]
          exclude_paths: string[]
          id: string
          include_hosts: string[]
          include_paths: string[]
          label: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          exclude_hosts?: string[]
          exclude_paths?: string[]
          id?: string
          include_hosts?: string[]
          include_paths?: string[]
          label: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          exclude_hosts?: string[]
          exclude_paths?: string[]
          id?: string
          include_hosts?: string[]
          include_paths?: string[]
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      diamond_tier_approvals: {
        Row: {
          approved_by: string
          confirmation_phrase: string | null
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          run_id: string | null
          target_id: string | null
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_by: string
          confirmation_phrase?: string | null
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          run_id?: string | null
          target_id?: string | null
          tier: string
          updated_at?: string
        }
        Update: {
          approved_by?: string
          confirmation_phrase?: string | null
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          run_id?: string | null
          target_id?: string | null
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "diamond_tier_approvals_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "diamond_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diamond_tier_approvals_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "diamond_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      document_uploads: {
        Row: {
          confidence: number | null
          created_at: string
          customer_id: string | null
          doc_date: string | null
          doc_number: string | null
          extracted: NonNullable<Json>
          gst_amount: number | null
          id: string
          invoice_id: string | null
          job_id: string | null
          kind: Database["public"]["Enums"]["intake_doc_kind"]
          mime_type: string | null
          organisation_id: string | null
          original_filename: string | null
          property_id: string | null
          quote_id: string | null
          review_notes: string | null
          size_bytes: number | null
          status: Database["public"]["Enums"]["intake_status"]
          storage_path: string
          supplier_id: string | null
          total_amount: number | null
          updated_at: string
          uploaded_by: string | null
          vendor_name: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          customer_id?: string | null
          doc_date?: string | null
          doc_number?: string | null
          extracted?: NonNullable<Json>
          gst_amount?: number | null
          id?: string
          invoice_id?: string | null
          job_id?: string | null
          kind?: Database["public"]["Enums"]["intake_doc_kind"]
          mime_type?: string | null
          organisation_id?: string | null
          original_filename?: string | null
          property_id?: string | null
          quote_id?: string | null
          review_notes?: string | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["intake_status"]
          storage_path: string
          supplier_id?: string | null
          total_amount?: number | null
          updated_at?: string
          uploaded_by?: string | null
          vendor_name?: string | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          customer_id?: string | null
          doc_date?: string | null
          doc_number?: string | null
          extracted?: NonNullable<Json>
          gst_amount?: number | null
          id?: string
          invoice_id?: string | null
          job_id?: string | null
          kind?: Database["public"]["Enums"]["intake_doc_kind"]
          mime_type?: string | null
          organisation_id?: string | null
          original_filename?: string | null
          property_id?: string | null
          quote_id?: string | null
          review_notes?: string | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["intake_status"]
          storage_path?: string
          supplier_id?: string | null
          total_amount?: number | null
          updated_at?: string
          uploaded_by?: string | null
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_uploads_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_uploads_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_uploads_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_uploads_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_attachments: {
        Row: {
          caption: string | null
          category: string
          created_at: string
          entity_id: string
          entity_kind: string
          file_name: string | null
          file_type: string | null
          file_url: string
          id: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          category?: string
          created_at?: string
          entity_id: string
          entity_kind: string
          file_name?: string | null
          file_type?: string | null
          file_url: string
          id?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          caption?: string | null
          category?: string
          created_at?: string
          entity_id?: string
          entity_kind?: string
          file_name?: string | null
          file_type?: string | null
          file_url?: string
          id?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      entity_attributes: {
        Row: {
          confidence: number | null
          created_at: string
          created_by: string | null
          data_type: string
          effective_from: string | null
          effective_to: string | null
          entity_id: string
          entity_kind: string
          id: string
          key: string
          source: string | null
          unit: string | null
          updated_at: string
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          created_by?: string | null
          data_type?: string
          effective_from?: string | null
          effective_to?: string | null
          entity_id: string
          entity_kind: string
          id?: string
          key: string
          source?: string | null
          unit?: string | null
          updated_at?: string
          value?: Json | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          created_by?: string | null
          data_type?: string
          effective_from?: string | null
          effective_to?: string | null
          entity_id?: string
          entity_kind?: string
          id?: string
          key?: string
          source?: string | null
          unit?: string | null
          updated_at?: string
          value?: Json | null
        }
        Relationships: []
      }
      entity_culture_blocks: {
        Row: {
          block_end: number
          block_start: number
          created_at: string
          culture: string
          label: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          block_end: number
          block_start: number
          created_at?: string
          culture: string
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          block_end?: number
          block_start?: number
          created_at?: string
          culture?: string
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      entity_notes: {
        Row: {
          created_at: string
          created_by: string | null
          entity_id: string
          entity_kind: string
          id: string
          note_text: string
          note_type: string
          pinned: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          entity_id: string
          entity_kind: string
          id?: string
          note_text: string
          note_type?: string
          pinned?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          entity_id?: string
          entity_kind?: string
          id?: string
          note_text?: string
          note_type?: string
          pinned?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      entity_register: {
        Row: {
          created_at: string
          culture: string
          domain: string
          entity_code: string
          entity_number: number
          epithet: string
          hail: string
          house: string
          id: string
          name: string
          opening: string
          portrait_key: string | null
          slug: string
          sort_order: number
          status: string
          system_prompt: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          culture: string
          domain: string
          entity_code: string
          entity_number: number
          epithet: string
          hail?: string
          house: string
          id?: string
          name: string
          opening?: string
          portrait_key?: string | null
          slug: string
          sort_order?: number
          status?: string
          system_prompt?: string
          tier: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          culture?: string
          domain?: string
          entity_code?: string
          entity_number?: number
          epithet?: string
          hail?: string
          house?: string
          id?: string
          name?: string
          opening?: string
          portrait_key?: string | null
          slug?: string
          sort_order?: number
          status?: string
          system_prompt?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      entity_relationships: {
        Row: {
          created_at: string
          created_by: string | null
          from_id: string
          from_kind: string
          id: string
          metadata: NonNullable<Json>
          relation: string
          strength: number | null
          to_id: string
          to_kind: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          from_id: string
          from_kind: string
          id?: string
          metadata?: NonNullable<Json>
          relation: string
          strength?: number | null
          to_id: string
          to_kind: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_id?: string
          from_kind?: string
          id?: string
          metadata?: NonNullable<Json>
          relation?: string
          strength?: number | null
          to_id?: string
          to_kind?: string
          updated_at?: string
        }
        Relationships: []
      }
      entity_release_waves: {
        Row: {
          cancelled_at: string | null
          created_at: string
          culture: string
          id: string
          label: string
          notes: string
          release_at: string
          released_at: string | null
          released_count: number
          target_status: string
          tier: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          culture: string
          id?: string
          label: string
          notes?: string
          release_at?: string
          released_at?: string | null
          released_count?: number
          target_status?: string
          tier?: string | null
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          culture?: string
          id?: string
          label?: string
          notes?: string
          release_at?: string
          released_at?: string | null
          released_count?: number
          target_status?: string
          tier?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      entity_tags: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          tag_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment: {
        Row: {
          archived_at: string | null
          archived_reason: string | null
          brand: string | null
          category: string | null
          created_at: string
          daily_rate: number | null
          id: string
          is_active: boolean
          model: string | null
          name: string
          notes: string | null
          source_module: string | null
          source_record_id: string | null
          sync_status: string | null
          synced_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_reason?: string | null
          brand?: string | null
          category?: string | null
          created_at?: string
          daily_rate?: number | null
          id?: string
          is_active?: boolean
          model?: string | null
          name: string
          notes?: string | null
          source_module?: string | null
          source_record_id?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          archived_reason?: string | null
          brand?: string | null
          category?: string | null
          created_at?: string
          daily_rate?: number | null
          id?: string
          is_active?: boolean
          model?: string | null
          name?: string
          notes?: string | null
          source_module?: string | null
          source_record_id?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      external_entity_map: {
        Row: {
          atlas_entity_id: string
          atlas_entity_kind: string
          client_id: string
          created_at: string
          enabled: boolean
          external_id: string
          external_type: string
          id: string
          label: string | null
          metadata: NonNullable<Json>
          reconciled_at: string | null
          reconciled_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          atlas_entity_id?: string
          atlas_entity_kind: string
          client_id: string
          created_at?: string
          enabled?: boolean
          external_id: string
          external_type: string
          id?: string
          label?: string | null
          metadata?: NonNullable<Json>
          reconciled_at?: string | null
          reconciled_by?: string | null
          updated_at?: string
        }
        Update: {
          atlas_entity_id?: string
          atlas_entity_kind?: string
          client_id?: string
          created_at?: string
          enabled?: boolean
          external_id?: string
          external_type?: string
          id?: string
          label?: string | null
          metadata?: NonNullable<Json>
          reconciled_at?: string | null
          reconciled_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_entity_map_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "gateway_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      fengshui_claim_contradictions: {
        Row: {
          claim_id: string
          contradicts_claim_id: string
          created_at: string
          id: string
          nature: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          claim_id: string
          contradicts_claim_id: string
          created_at?: string
          id?: string
          nature: string
          note?: string | null
        }
        Update: {
          claim_id?: string
          contradicts_claim_id?: string
          created_at?: string
          id?: string
          nature?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fengshui_claim_contradictions_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "fengshui_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fengshui_claim_contradictions_contradicts_claim_id_fkey"
            columns: ["contradicts_claim_id"]
            isOneToOne: false
            referencedRelation: "fengshui_claims"
            referencedColumns: ["id"]
          },
        ]
      }
      fengshui_claim_observations: {
        Row: {
          claim_id: string
          client_slug: string | null
          confidence: number
          id: string
          observed_at: string
          outcome: string
          promoted: boolean
          subject_ref: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          claim_id: string
          client_slug?: string | null
          confidence?: number
          id?: string
          observed_at?: string
          outcome: string
          promoted?: boolean
          subject_ref: string
          summary?: string | null
        }
        Update: {
          claim_id?: string
          client_slug?: string | null
          confidence?: number
          id?: string
          observed_at?: string
          outcome?: string
          promoted?: boolean
          subject_ref?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fengshui_claim_observations_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "fengshui_claims"
            referencedColumns: ["id"]
          },
        ]
      }
      fengshui_claim_sources: {
        Row: {
          citation: string | null
          claim_id: string
          created_at: string
          id: string
          quoted_passage: string | null
          source_id: string | null
          translation_note: string | null
        }
        ComputedFields: never
        Insert: {
          citation?: string | null
          claim_id: string
          created_at?: string
          id?: string
          quoted_passage?: string | null
          source_id?: string | null
          translation_note?: string | null
        }
        Update: {
          citation?: string | null
          claim_id?: string
          created_at?: string
          id?: string
          quoted_passage?: string | null
          source_id?: string | null
          translation_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fengshui_claim_sources_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "fengshui_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fengshui_claim_sources_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "research_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      fengshui_claims: {
        Row: {
          claim_normalised: string
          claim_original: string | null
          claim_original_language: string | null
          confidence: number
          corroboration: number
          created_at: string
          created_by: string | null
          cultural_context: string | null
          directness: number
          disabled_at: string | null
          domain_id: string
          enabled: boolean
          environment_context: string | null
          evidence_type: Database["public"]["Enums"]["knowledge_evidence_type"]
          id: string
          intended_outcome: string | null
          mission_id: string | null
          orientation: string | null
          orientation_dependent: boolean
          recency: number
          research_claim_id: string | null
          review_state: Database["public"]["Enums"]["knowledge_review_state"]
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          source_quality: number
          spatial_entity: string
          supersedes_id: string | null
          testability: string
          tradition_id: string | null
          translation_note: string | null
          uncertainty_note: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          claim_normalised: string
          claim_original?: string | null
          claim_original_language?: string | null
          confidence?: number
          corroboration?: number
          created_at?: string
          created_by?: string | null
          cultural_context?: string | null
          directness?: number
          disabled_at?: string | null
          domain_id: string
          enabled?: boolean
          environment_context?: string | null
          evidence_type?: Database["public"]["Enums"]["knowledge_evidence_type"]
          id?: string
          intended_outcome?: string | null
          mission_id?: string | null
          orientation?: string | null
          orientation_dependent?: boolean
          recency?: number
          research_claim_id?: string | null
          review_state?: Database["public"]["Enums"]["knowledge_review_state"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          source_quality?: number
          spatial_entity: string
          supersedes_id?: string | null
          testability?: string
          tradition_id?: string | null
          translation_note?: string | null
          uncertainty_note?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          claim_normalised?: string
          claim_original?: string | null
          claim_original_language?: string | null
          confidence?: number
          corroboration?: number
          created_at?: string
          created_by?: string | null
          cultural_context?: string | null
          directness?: number
          disabled_at?: string | null
          domain_id?: string
          enabled?: boolean
          environment_context?: string | null
          evidence_type?: Database["public"]["Enums"]["knowledge_evidence_type"]
          id?: string
          intended_outcome?: string | null
          mission_id?: string | null
          orientation?: string | null
          orientation_dependent?: boolean
          recency?: number
          research_claim_id?: string | null
          review_state?: Database["public"]["Enums"]["knowledge_review_state"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          source_quality?: number
          spatial_entity?: string
          supersedes_id?: string | null
          testability?: string
          tradition_id?: string | null
          translation_note?: string | null
          uncertainty_note?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fengshui_claims_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "knowledge_domains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fengshui_claims_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fengshui_claims_research_claim_id_fkey"
            columns: ["research_claim_id"]
            isOneToOne: false
            referencedRelation: "research_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fengshui_claims_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "fengshui_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fengshui_claims_tradition_id_fkey"
            columns: ["tradition_id"]
            isOneToOne: false
            referencedRelation: "fengshui_traditions"
            referencedColumns: ["id"]
          },
        ]
      }
      fengshui_traditions: {
        Row: {
          created_at: string
          description: string | null
          enabled: boolean
          id: string
          name: string
          period: string | null
          region: string | null
          school: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          name: string
          period?: string | null
          region?: string | null
          school: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          name?: string
          period?: string | null
          region?: string | null
          school?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      gateway_capabilities: {
        Row: {
          client_id: string
          created_at: string
          expires_at: string | null
          granted_by: string | null
          id: string
          revoked_at: string | null
          scope: NonNullable<Json>
          subject_kind: string
          verb: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          revoked_at?: string | null
          scope?: NonNullable<Json>
          subject_kind: string
          verb: string
        }
        Update: {
          client_id?: string
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          revoked_at?: string | null
          scope?: NonNullable<Json>
          subject_kind?: string
          verb?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_capabilities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "gateway_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_capsules: {
        Row: {
          client_id: string | null
          contents: NonNullable<Json>
          created_at: string
          id: string
          intent: string | null
          item_count: number
          request_id: string | null
          subject_id: string | null
          subject_kind: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          contents?: NonNullable<Json>
          created_at?: string
          id?: string
          intent?: string | null
          item_count?: number
          request_id?: string | null
          subject_id?: string | null
          subject_kind: string
        }
        Update: {
          client_id?: string | null
          contents?: NonNullable<Json>
          created_at?: string
          id?: string
          intent?: string | null
          item_count?: number
          request_id?: string | null
          subject_id?: string | null
          subject_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_capsules_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "gateway_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_clients: {
        Row: {
          created_at: string
          description: string | null
          id: string
          kind: string
          metadata: NonNullable<Json>
          name: string
          owner_user_id: string | null
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          name: string
          owner_user_id?: string | null
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          name?: string
          owner_user_id?: string | null
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      gateway_proposals: {
        Row: {
          client_id: string | null
          created_at: string
          decision_notes: string | null
          evaluation: NonNullable<Json>
          evidence: NonNullable<Json>
          id: string
          idempotency_key: string | null
          kind: string
          proposal: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          risk: string
          status: string
          subject_id: string | null
          subject_kind: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          decision_notes?: string | null
          evaluation?: NonNullable<Json>
          evidence?: NonNullable<Json>
          id?: string
          idempotency_key?: string | null
          kind: string
          proposal?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk?: string
          status?: string
          subject_id?: string | null
          subject_kind?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          decision_notes?: string | null
          evaluation?: NonNullable<Json>
          evidence?: NonNullable<Json>
          id?: string
          idempotency_key?: string | null
          kind?: string
          proposal?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk?: string
          status?: string
          subject_id?: string | null
          subject_kind?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_proposals_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "gateway_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_requests: {
        Row: {
          allowed: boolean
          client_id: string | null
          created_at: string
          duration_ms: number | null
          id: string
          method: string
          path: string
          refusal_reason: string | null
          refusal_stage: string | null
          request_id: string
          status_code: number
          subject_kind: string | null
          token_id: string | null
          verb: string | null
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          client_id?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          method: string
          path: string
          refusal_reason?: string | null
          refusal_stage?: string | null
          request_id: string
          status_code?: number
          subject_kind?: string | null
          token_id?: string | null
          verb?: string | null
        }
        Update: {
          allowed?: boolean
          client_id?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          method?: string
          path?: string
          refusal_reason?: string | null
          refusal_stage?: string | null
          request_id?: string
          status_code?: number
          subject_kind?: string | null
          token_id?: string | null
          verb?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gateway_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "gateway_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateway_requests_token_id_fkey"
            columns: ["token_id"]
            isOneToOne: false
            referencedRelation: "gateway_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_tokens: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          label: string | null
          last_used_at: string | null
          revoked_at: string | null
          token_hash: string
          token_prefix: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          label?: string | null
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash: string
          token_prefix: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          label?: string | null
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash?: string
          token_prefix?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_tokens_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "gateway_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      github_delegated_attempts: {
        Row: {
          browser_hash: string
          created_at: string
          expires_at: string
          id: string
          origin: string
          owner_id: string
          phase: string
          sealed_code: string | null
          sealed_verifier: string
          state_hash: string
        }
        ComputedFields: never
        Insert: {
          browser_hash: string
          created_at?: string
          expires_at: string
          id: string
          origin: string
          owner_id: string
          phase?: string
          sealed_code?: string | null
          sealed_verifier: string
          state_hash: string
        }
        Update: {
          browser_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          origin?: string
          owner_id?: string
          phase?: string
          sealed_code?: string | null
          sealed_verifier?: string
          state_hash?: string
        }
        Relationships: []
      }
      github_delegated_lease: {
        Row: {
          expires_at: string
          holder: string
          name: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          holder: string
          name: string
        }
        Update: {
          expires_at?: string
          holder?: string
          name?: string
        }
        Relationships: []
      }
      github_report_shares: {
        Row: {
          consumed_at: string | null
          consumed_note: string | null
          created_at: string
          created_by: string | null
          expires_at: string
          focus_account: string
          id: string
          payload: NonNullable<Json>
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          consumed_note?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          focus_account: string
          id?: string
          payload: NonNullable<Json>
          token_hash: string
        }
        Update: {
          consumed_at?: string | null
          consumed_note?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          focus_account?: string
          id?: string
          payload?: NonNullable<Json>
          token_hash?: string
        }
        Relationships: []
      }
      github_watch_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          current_value: string | null
          detail: string
          id: string
          kind: string
          observation_id: string | null
          previous_value: string | null
          raised_at: string
          schedule_id: string
          severity: string
          title: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          current_value?: string | null
          detail: string
          id?: string
          kind: string
          observation_id?: string | null
          previous_value?: string | null
          raised_at?: string
          schedule_id: string
          severity?: string
          title: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          current_value?: string | null
          detail?: string
          id?: string
          kind?: string
          observation_id?: string | null
          previous_value?: string | null
          raised_at?: string
          schedule_id?: string
          severity?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "github_watch_alerts_observation_id_fkey"
            columns: ["observation_id"]
            isOneToOne: false
            referencedRelation: "github_watch_observations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "github_watch_alerts_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "github_watch_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      github_watch_observations: {
        Row: {
          changed: boolean
          fingerprint: NonNullable<Json>
          id: string
          observed_at: string
          schedule_id: string
          status: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          changed?: boolean
          fingerprint: NonNullable<Json>
          id?: string
          observed_at?: string
          schedule_id: string
          status: string
          trigger?: string
        }
        Update: {
          changed?: boolean
          fingerprint?: NonNullable<Json>
          id?: string
          observed_at?: string
          schedule_id?: string
          status?: string
          trigger?: string
        }
        Relationships: [
          {
            foreignKeyName: "github_watch_observations_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "github_watch_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      github_watch_schedules: {
        Row: {
          created_at: string
          created_by: string | null
          enabled: boolean
          focus_account: string
          id: string
          interval_minutes: number
          last_fingerprint: Json | null
          last_run_at: string | null
          last_run_status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          focus_account: string
          id?: string
          interval_minutes?: number
          last_fingerprint?: Json | null
          last_run_at?: string | null
          last_run_status?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          focus_account?: string
          id?: string
          interval_minutes?: number
          last_fingerprint?: Json | null
          last_run_at?: string | null
          last_run_status?: string | null
        }
        Relationships: []
      }
      inspiration_requests: {
        Row: {
          ai_suggestions: Json | null
          area: string | null
          created_at: string
          customer_id: string
          id: string
          notes: string | null
          status: string
          storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          ai_suggestions?: Json | null
          area?: string | null
          created_at?: string
          customer_id: string
          id?: string
          notes?: string | null
          status?: string
          storage_path?: string | null
        }
        Update: {
          ai_suggestions?: Json | null
          area?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          notes?: string | null
          status?: string
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspiration_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_inbound_events: {
        Row: {
          actor_ref: string | null
          causation_id: string | null
          correlation_id: string
          dedup_key: string
          delivery_id: string
          envelope: NonNullable<Json>
          event_id: string
          event_type: string
          event_version: number
          id: string
          occurred_at: string
          peer: string
          permission_context: NonNullable<Json>
          processing_note: string | null
          processing_state: string
          provenance: NonNullable<Json>
          purpose: string
          received_at: string
          subject_id: string
          subject_type: string
          tenant_ref: string | null
          verification: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_ref?: string | null
          causation_id?: string | null
          correlation_id: string
          dedup_key: string
          delivery_id: string
          envelope: NonNullable<Json>
          event_id: string
          event_type: string
          event_version: number
          id?: string
          occurred_at: string
          peer?: string
          permission_context?: NonNullable<Json>
          processing_note?: string | null
          processing_state?: string
          provenance?: NonNullable<Json>
          purpose: string
          received_at?: string
          subject_id: string
          subject_type: string
          tenant_ref?: string | null
          verification?: NonNullable<Json>
        }
        Update: {
          actor_ref?: string | null
          causation_id?: string | null
          correlation_id?: string
          dedup_key?: string
          delivery_id?: string
          envelope?: NonNullable<Json>
          event_id?: string
          event_type?: string
          event_version?: number
          id?: string
          occurred_at?: string
          peer?: string
          permission_context?: NonNullable<Json>
          processing_note?: string | null
          processing_state?: string
          provenance?: NonNullable<Json>
          purpose?: string
          received_at?: string
          subject_id?: string
          subject_type?: string
          tenant_ref?: string | null
          verification?: NonNullable<Json>
        }
        Relationships: []
      }
      integration_outbox: {
        Row: {
          attempt_count: number
          causation_id: string | null
          claimed_at: string | null
          claimed_by: string | null
          correlation_id: string
          created_at: string
          delivered_at: string | null
          delivery_id: string
          envelope: NonNullable<Json>
          event_id: string
          event_type: string
          id: string
          last_error_category: string | null
          last_error_detail: string | null
          last_status_code: number | null
          max_attempts: number
          next_attempt_at: string
          peer: string
          status: string
          subject_id: string
          subject_type: string
          tenant_ref: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          causation_id?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          correlation_id: string
          created_at?: string
          delivered_at?: string | null
          delivery_id?: string
          envelope: NonNullable<Json>
          event_id: string
          event_type: string
          id?: string
          last_error_category?: string | null
          last_error_detail?: string | null
          last_status_code?: number | null
          max_attempts?: number
          next_attempt_at?: string
          peer?: string
          status?: string
          subject_id: string
          subject_type: string
          tenant_ref?: string | null
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          causation_id?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          correlation_id?: string
          created_at?: string
          delivered_at?: string | null
          delivery_id?: string
          envelope?: NonNullable<Json>
          event_id?: string
          event_type?: string
          id?: string
          last_error_category?: string | null
          last_error_detail?: string | null
          last_status_code?: number | null
          max_attempts?: number
          next_attempt_at?: string
          peer?: string
          status?: string
          subject_id?: string
          subject_type?: string
          tenant_ref?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      integration_outbox_attempts: {
        Row: {
          attempt_number: number
          attempted_at: string
          duration_ms: number | null
          error_category: string | null
          error_detail: string | null
          id: string
          outbox_id: string
          outcome: string
          replay_of: string | null
          response_headers: NonNullable<Json>
          status_code: number | null
          triggered_by: string
        }
        ComputedFields: never
        Insert: {
          attempt_number: number
          attempted_at?: string
          duration_ms?: number | null
          error_category?: string | null
          error_detail?: string | null
          id?: string
          outbox_id: string
          outcome: string
          replay_of?: string | null
          response_headers?: NonNullable<Json>
          status_code?: number | null
          triggered_by?: string
        }
        Update: {
          attempt_number?: number
          attempted_at?: string
          duration_ms?: number | null
          error_category?: string | null
          error_detail?: string | null
          id?: string
          outbox_id?: string
          outcome?: string
          replay_of?: string | null
          response_headers?: NonNullable<Json>
          status_code?: number | null
          triggered_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_outbox_attempts_outbox_id_fkey"
            columns: ["outbox_id"]
            isOneToOne: false
            referencedRelation: "integration_outbox"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          is_deposit: boolean
          method: string
          note: string | null
          paid_at: string
          recorded_by: string | null
          reference: string | null
          reversal_reason: string | null
          reversed_at: string | null
          reversed_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          is_deposit?: boolean
          method?: string
          note?: string | null
          paid_at?: string
          recorded_by?: string | null
          reference?: string | null
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          is_deposit?: boolean
          method?: string
          note?: string | null
          paid_at?: string
          recorded_by?: string | null
          reference?: string | null
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_reminder_log: {
        Row: {
          balance_due: number | null
          body: string
          channel: Database["public"]["Enums"]["comm_channel"]
          communication_id: string | null
          contact_handle: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          failure_reason: string | null
          id: string
          invoice_id: string
          offset_day: number
          policy_id: string | null
          scheduled_for: string | null
          sent_at: string | null
          status: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance_due?: number | null
          body: string
          channel: Database["public"]["Enums"]["comm_channel"]
          communication_id?: string | null
          contact_handle?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          failure_reason?: string | null
          id?: string
          invoice_id: string
          offset_day: number
          policy_id?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          balance_due?: number | null
          body?: string
          channel?: Database["public"]["Enums"]["comm_channel"]
          communication_id?: string | null
          contact_handle?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          failure_reason?: string | null
          id?: string
          invoice_id?: string
          offset_day?: number
          policy_id?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_reminder_log_communication_id_fkey"
            columns: ["communication_id"]
            isOneToOne: false
            referencedRelation: "communications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_reminder_log_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_reminder_log_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "invoice_reminder_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_reminder_policies: {
        Row: {
          channel: Database["public"]["Enums"]["comm_channel"]
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          max_reminders: number
          min_balance: number
          name: string
          offsets_days: number[]
          organisation_id: string | null
          template_body: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel?: Database["public"]["Enums"]["comm_channel"]
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          max_reminders?: number
          min_balance?: number
          name: string
          offsets_days?: number[]
          organisation_id?: string | null
          template_body: string
          updated_at?: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["comm_channel"]
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          max_reminders?: number
          min_balance?: number
          name?: string
          offsets_days?: number[]
          organisation_id?: string | null
          template_body?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_reminder_policies_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          balance_due: number
          created_at: string
          customer_id: string
          deposit_amount: number
          deposit_paid_at: string | null
          due_date: string | null
          id: string
          number: string
          paid_at: string | null
          property_id: string | null
          quote_id: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          subtotal: number
          tax: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance_due?: number
          created_at?: string
          customer_id: string
          deposit_amount?: number
          deposit_paid_at?: string | null
          due_date?: string | null
          id?: string
          number?: string
          paid_at?: string | null
          property_id?: string | null
          quote_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          tax?: number
          total?: number
          updated_at?: string
        }
        Update: {
          balance_due?: number
          created_at?: string
          customer_id?: string
          deposit_amount?: number
          deposit_paid_at?: string | null
          due_date?: string | null
          id?: string
          number?: string
          paid_at?: string | null
          property_id?: string | null
          quote_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          tax?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      job_costs: {
        Row: {
          gross_profit: number | null
          invoiced_amount: number
          job_id: string
          labour_cost: number
          materials_cost: number
          notes: string | null
          other_cost: number
          quoted_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          gross_profit?: never
          invoiced_amount?: number
          job_id: string
          labour_cost?: number
          materials_cost?: number
          notes?: string | null
          other_cost?: number
          quoted_amount?: number
          updated_at?: string
        }
        Update: {
          gross_profit?: never
          invoiced_amount?: number
          job_id?: string
          labour_cost?: number
          materials_cost?: number
          notes?: string | null
          other_cost?: number
          quoted_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      job_documents: {
        Row: {
          created_at: string
          customer_id: string | null
          doc_type: string | null
          id: string
          job_id: string | null
          name: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          doc_type?: string | null
          id?: string
          job_id?: string | null
          name: string
          storage_path: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          doc_type?: string | null
          id?: string
          job_id?: string | null
          name?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_documents_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          job_id: string
          kind: Database["public"]["Enums"]["photo_kind"]
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          job_id: string
          kind?: Database["public"]["Enums"]["photo_kind"]
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          job_id?: string
          kind?: Database["public"]["Enums"]["photo_kind"]
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_photos_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          address: string | null
          assigned_to: string | null
          category: Database["public"]["Enums"]["service_category"] | null
          completed_at: string | null
          created_at: string
          customer_id: string
          description: string | null
          id: string
          portal_stage: Database["public"]["Enums"]["portal_stage"]
          property_id: string | null
          quote_id: string | null
          scheduled_at: string | null
          status: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          assigned_to?: string | null
          category?: Database["public"]["Enums"]["service_category"] | null
          completed_at?: string | null
          created_at?: string
          customer_id: string
          description?: string | null
          id?: string
          portal_stage?: Database["public"]["Enums"]["portal_stage"]
          property_id?: string | null
          quote_id?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          assigned_to?: string | null
          category?: Database["public"]["Enums"]["service_category"] | null
          completed_at?: string | null
          created_at?: string
          customer_id?: string
          description?: string | null
          id?: string
          portal_stage?: Database["public"]["Enums"]["portal_stage"]
          property_id?: string | null
          quote_id?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_domains: {
        Row: {
          contract_version: string
          created_at: string
          description: string | null
          disabled_at: string | null
          enabled: boolean
          id: string
          knowledge_version: number
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contract_version?: string
          created_at?: string
          description?: string | null
          disabled_at?: string | null
          enabled?: boolean
          id?: string
          knowledge_version?: number
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          contract_version?: string
          created_at?: string
          description?: string | null
          disabled_at?: string | null
          enabled?: boolean
          id?: string
          knowledge_version?: number
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      labour_tasks: {
        Row: {
          archived_at: string | null
          archived_reason: string | null
          category: string | null
          created_at: string
          default_hours: number | null
          default_rate: number | null
          description: string | null
          effective_from: string | null
          effective_to: string | null
          id: string
          is_active: boolean
          name: string
          skill_level: string | null
          sop_id: string | null
          source_module: string | null
          source_record_id: string | null
          superseded_by_id: string | null
          sync_notes: string | null
          sync_status: string | null
          synced_at: string | null
          updated_at: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string
          default_hours?: number | null
          default_rate?: number | null
          description?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name: string
          skill_level?: string | null
          sop_id?: string | null
          source_module?: string | null
          source_record_id?: string | null
          superseded_by_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          version_number?: number
        }
        Update: {
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string
          default_hours?: number | null
          default_rate?: number | null
          description?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name?: string
          skill_level?: string | null
          sop_id?: string | null
          source_module?: string | null
          source_record_id?: string | null
          superseded_by_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "labour_tasks_sop_id_fkey"
            columns: ["sop_id"]
            isOneToOne: false
            referencedRelation: "sops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "labour_tasks_superseded_by_id_fkey"
            columns: ["superseded_by_id"]
            isOneToOne: false
            referencedRelation: "labour_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          category: Database["public"]["Enums"]["service_category"] | null
          created_at: string
          customer_id: string | null
          id: string
          notes: string | null
          organisation_id: string | null
          property_id: string | null
          source: string | null
          source_receipt: string | null
          stage: Database["public"]["Enums"]["lead_stage"]
          title: string
          updated_at: string
          value_estimate: number | null
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["service_category"] | null
          created_at?: string
          customer_id?: string | null
          id?: string
          notes?: string | null
          organisation_id?: string | null
          property_id?: string | null
          source?: string | null
          source_receipt?: string | null
          stage?: Database["public"]["Enums"]["lead_stage"]
          title: string
          updated_at?: string
          value_estimate?: number | null
        }
        Update: {
          category?: Database["public"]["Enums"]["service_category"] | null
          created_at?: string
          customer_id?: string | null
          id?: string
          notes?: string | null
          organisation_id?: string | null
          property_id?: string | null
          source?: string | null
          source_receipt?: string | null
          stage?: Database["public"]["Enums"]["lead_stage"]
          title?: string
          updated_at?: string
          value_estimate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      line_item_comments: {
        Row: {
          author_id: string | null
          author_role: Database["public"]["Enums"]["app_role"]
          body: string
          created_at: string
          id: string
          line_item_id: string
          quote_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_role: Database["public"]["Enums"]["app_role"]
          body: string
          created_at?: string
          id?: string
          line_item_id: string
          quote_id: string
        }
        Update: {
          author_id?: string | null
          author_role?: Database["public"]["Enums"]["app_role"]
          body?: string
          created_at?: string
          id?: string
          line_item_id?: string
          quote_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "line_item_comments_line_item_id_fkey"
            columns: ["line_item_id"]
            isOneToOne: false
            referencedRelation: "quote_line_items"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_records: {
        Row: {
          category: Database["public"]["Enums"]["service_category"] | null
          created_at: string
          customer_id: string
          details: NonNullable<Json>
          id: string
          job_id: string | null
          serviced_at: string | null
          title: string
          warranty_until: string | null
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["service_category"] | null
          created_at?: string
          customer_id: string
          details?: NonNullable<Json>
          id?: string
          job_id?: string | null
          serviced_at?: string | null
          title: string
          warranty_until?: string | null
        }
        Update: {
          category?: Database["public"]["Enums"]["service_category"] | null
          created_at?: string
          customer_id?: string
          details?: NonNullable<Json>
          id?: string
          job_id?: string | null
          serviced_at?: string | null
          title?: string
          warranty_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_records_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_records_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      material_catalog: {
        Row: {
          archived_at: string | null
          archived_reason: string | null
          avg_unit_price: number | null
          category: string | null
          created_at: string
          default_unit: string | null
          effective_from: string | null
          effective_to: string | null
          id: string
          is_active: boolean
          last_purchased_at: string | null
          last_supplier: string | null
          last_supplier_id: string | null
          last_unit_price: number | null
          name: string
          normalized_name: string
          purchase_count: number
          source_module: string | null
          source_record_id: string | null
          superseded_by_id: string | null
          sync_notes: string | null
          sync_status: string | null
          synced_at: string | null
          unit_cost: number | null
          updated_at: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_reason?: string | null
          avg_unit_price?: number | null
          category?: string | null
          created_at?: string
          default_unit?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          last_purchased_at?: string | null
          last_supplier?: string | null
          last_supplier_id?: string | null
          last_unit_price?: number | null
          name: string
          normalized_name: string
          purchase_count?: number
          source_module?: string | null
          source_record_id?: string | null
          superseded_by_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          unit_cost?: number | null
          updated_at?: string
          version_number?: number
        }
        Update: {
          archived_at?: string | null
          archived_reason?: string | null
          avg_unit_price?: number | null
          category?: string | null
          created_at?: string
          default_unit?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          last_purchased_at?: string | null
          last_supplier?: string | null
          last_supplier_id?: string | null
          last_unit_price?: number | null
          name?: string
          normalized_name?: string
          purchase_count?: number
          source_module?: string | null
          source_record_id?: string | null
          superseded_by_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          unit_cost?: number | null
          updated_at?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "material_catalog_last_supplier_id_fkey"
            columns: ["last_supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_catalog_last_supplier_id_fkey"
            columns: ["last_supplier_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_catalog_superseded_by_id_fkey"
            columns: ["superseded_by_id"]
            isOneToOne: false
            referencedRelation: "material_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          archived_at: string | null
          body: string
          created_at: string
          id: string
          is_active: boolean
          key: Database["public"]["Enums"]["message_template_key"]
          source_module: string | null
          source_record_id: string | null
          sync_status: string | null
          synced_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          body: string
          created_at?: string
          id?: string
          is_active?: boolean
          key: Database["public"]["Enums"]["message_template_key"]
          source_module?: string | null
          source_record_id?: string | null
          sync_status?: string | null
          synced_at?: string | null
          title: string
        }
        Update: {
          archived_at?: string | null
          body?: string
          created_at?: string
          id?: string
          is_active?: boolean
          key?: Database["public"]["Enums"]["message_template_key"]
          source_module?: string | null
          source_record_id?: string | null
          sync_status?: string | null
          synced_at?: string | null
          title?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          created_at: string
          customer_id: string
          id: string
          job_id: string | null
          sender_id: string | null
          sender_role: Database["public"]["Enums"]["app_role"]
          template_key:
            | Database["public"]["Enums"]["message_template_key"]
            | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          customer_id: string
          id?: string
          job_id?: string | null
          sender_id?: string | null
          sender_role: Database["public"]["Enums"]["app_role"]
          template_key?:
            | Database["public"]["Enums"]["message_template_key"]
            | null
        }
        Update: {
          body?: string
          created_at?: string
          customer_id?: string
          id?: string
          job_id?: string | null
          sender_id?: string | null
          sender_role?: Database["public"]["Enums"]["app_role"]
          template_key?:
            | Database["public"]["Enums"]["message_template_key"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_batches: {
        Row: {
          completed_at: string | null
          created_at: string
          fixture_id: string | null
          id: string
          is_synthetic: boolean
          manifest: Json | null
          name: string
          notes: string | null
          organisation_id: string | null
          payload_checksum: string | null
          source_name: string | null
          source_period_end: string | null
          source_period_start: string | null
          source_seed: string | null
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          fixture_id?: string | null
          id?: string
          is_synthetic?: boolean
          manifest?: Json | null
          name: string
          notes?: string | null
          organisation_id?: string | null
          payload_checksum?: string | null
          source_name?: string | null
          source_period_end?: string | null
          source_period_start?: string | null
          source_seed?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          fixture_id?: string | null
          id?: string
          is_synthetic?: boolean
          manifest?: Json | null
          name?: string
          notes?: string | null
          organisation_id?: string | null
          payload_checksum?: string | null
          source_name?: string | null
          source_period_end?: string | null
          source_period_start?: string | null
          source_seed?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "migration_batches_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_entity_map: {
        Row: {
          absence_reason: string | null
          confidence: number | null
          created_at: string
          id: string
          migration_batch_id: string | null
          migration_status: string
          new_record_id: string | null
          new_table_name: string
          notes: string | null
          old_record_id: string
          old_table_name: string
          organisation_id: string | null
          payload_checksum: string | null
          source_fixture_id: string | null
          source_occurred_at: string | null
        }
        ComputedFields: never
        Insert: {
          absence_reason?: string | null
          confidence?: number | null
          created_at?: string
          id?: string
          migration_batch_id?: string | null
          migration_status?: string
          new_record_id?: string | null
          new_table_name: string
          notes?: string | null
          old_record_id: string
          old_table_name: string
          organisation_id?: string | null
          payload_checksum?: string | null
          source_fixture_id?: string | null
          source_occurred_at?: string | null
        }
        Update: {
          absence_reason?: string | null
          confidence?: number | null
          created_at?: string
          id?: string
          migration_batch_id?: string | null
          migration_status?: string
          new_record_id?: string | null
          new_table_name?: string
          notes?: string | null
          old_record_id?: string
          old_table_name?: string
          organisation_id?: string | null
          payload_checksum?: string | null
          source_fixture_id?: string | null
          source_occurred_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "migration_entity_map_migration_batch_id_fkey"
            columns: ["migration_batch_id"]
            isOneToOne: false
            referencedRelation: "migration_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "migration_entity_map_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      module_option_groups: {
        Row: {
          created_at: string
          help_text: string | null
          id: string
          kind: string
          max_selections: number | null
          min_selections: number
          name: string
          parent_option_id: string | null
          position: number
          quote_module_id: string
          required: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          help_text?: string | null
          id?: string
          kind?: string
          max_selections?: number | null
          min_selections?: number
          name: string
          parent_option_id?: string | null
          position?: number
          quote_module_id: string
          required?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          help_text?: string | null
          id?: string
          kind?: string
          max_selections?: number | null
          min_selections?: number
          name?: string
          parent_option_id?: string | null
          position?: number
          quote_module_id?: string
          required?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_option_groups_parent_option_fk"
            columns: ["parent_option_id"]
            isOneToOne: false
            referencedRelation: "module_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_option_groups_quote_module_id_fkey"
            columns: ["quote_module_id"]
            isOneToOne: false
            referencedRelation: "quote_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_options: {
        Row: {
          assembly_id: string | null
          created_at: string
          customer_selectable: boolean
          customer_visible: boolean
          description: string | null
          hours_delta: number
          id: string
          is_active: boolean
          is_default: boolean
          label: string
          meta: NonNullable<Json>
          option_group_id: string
          position: number
          price_delta: number
          updated_at: string
          warranty_tier_id: string | null
        }
        ComputedFields: never
        Insert: {
          assembly_id?: string | null
          created_at?: string
          customer_selectable?: boolean
          customer_visible?: boolean
          description?: string | null
          hours_delta?: number
          id?: string
          is_active?: boolean
          is_default?: boolean
          label: string
          meta?: NonNullable<Json>
          option_group_id: string
          position?: number
          price_delta?: number
          updated_at?: string
          warranty_tier_id?: string | null
        }
        Update: {
          assembly_id?: string | null
          created_at?: string
          customer_selectable?: boolean
          customer_visible?: boolean
          description?: string | null
          hours_delta?: number
          id?: string
          is_active?: boolean
          is_default?: boolean
          label?: string
          meta?: NonNullable<Json>
          option_group_id?: string
          position?: number
          price_delta?: number
          updated_at?: string
          warranty_tier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "module_options_assembly_id_fkey"
            columns: ["assembly_id"]
            isOneToOne: false
            referencedRelation: "assemblies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_options_option_group_id_fkey"
            columns: ["option_group_id"]
            isOneToOne: false
            referencedRelation: "module_option_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_options_warranty_tier_id_fkey"
            columns: ["warranty_tier_id"]
            isOneToOne: false
            referencedRelation: "warranty_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_active_context: {
        Row: {
          created_at: string
          organisation_id: string
          switched_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organisation_id: string
          switched_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          organisation_id?: string
          switched_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_active_context_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_memberships: {
        Row: {
          created_at: string
          id: string
          organisation_id: string
          role: Database["public"]["Enums"]["app_role"]
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organisation_id: string
          role?: Database["public"]["Enums"]["app_role"]
          state?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organisation_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_memberships_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisations: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          fixture_id: string | null
          gst_rate: number
          id: string
          is_synthetic: boolean
          legal_name: string | null
          name: string
          notes: string | null
          period_end: string | null
          period_start: string | null
          slug: string
          source_seed: string | null
          status: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          fixture_id?: string | null
          gst_rate?: number
          id?: string
          is_synthetic?: boolean
          legal_name?: string | null
          name: string
          notes?: string | null
          period_end?: string | null
          period_start?: string | null
          slug: string
          source_seed?: string | null
          status?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          fixture_id?: string | null
          gst_rate?: number
          id?: string
          is_synthetic?: boolean
          legal_name?: string | null
          name?: string
          notes?: string | null
          period_end?: string | null
          period_start?: string | null
          slug?: string
          source_seed?: string | null
          status?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      permission_checks: {
        Row: {
          actor_id: string | null
          actor_type: string
          allowed: boolean
          checked_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          permission_key: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_type?: string
          allowed: boolean
          checked_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          permission_key: string
          reason?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_type?: string
          allowed?: boolean
          checked_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          permission_key?: string
          reason?: string | null
        }
        Relationships: []
      }
      permissions: {
        Row: {
          action: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          key: string
          module: string
          requires_approval: boolean
          risk_level: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          key: string
          module: string
          requires_approval?: boolean
          risk_level?: string
          updated_at?: string
        }
        Update: {
          action?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          key?: string
          module?: string
          requires_approval?: boolean
          risk_level?: string
          updated_at?: string
        }
        Relationships: []
      }
      persona_messages: {
        Row: {
          client_message_id: string | null
          created_at: string
          id: string
          parts: NonNullable<Json>
          role: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_message_id?: string | null
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role: string
          thread_id: string
          user_id: string
        }
        Update: {
          client_message_id?: string | null
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "persona_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "persona_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      persona_threads: {
        Row: {
          context_id: string
          context_kind: string
          created_at: string
          entity_id: string | null
          id: string
          last_spoke_at: string
          persona_slug: string
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context_id?: string
          context_kind?: string
          created_at?: string
          entity_id?: string | null
          id?: string
          last_spoke_at?: string
          persona_slug: string
          title?: string | null
          user_id: string
        }
        Update: {
          context_id?: string
          context_kind?: string
          created_at?: string
          entity_id?: string | null
          id?: string
          last_spoke_at?: string
          persona_slug?: string
          title?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "persona_threads_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_register"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_otp_challenges: {
        Row: {
          attempts: number
          code_hash: string
          code_plain: string | null
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          failed_attempts: number
          id: string
          quote_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          code_plain?: string | null
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          failed_attempts?: number
          id?: string
          quote_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          code_plain?: string | null
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          failed_attempts?: number
          id?: string
          quote_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_otp_challenges_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_templates: {
        Row: {
          archived_at: string | null
          category: Database["public"]["Enums"]["service_category"]
          conditions: string | null
          created_at: string
          flat_rate: number
          id: string
          is_active: boolean
          name: string
          source_module: string | null
          source_record_id: string | null
          sync_notes: string | null
          sync_status: string | null
          synced_at: string | null
          warranty: string | null
          whats_included: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          category: Database["public"]["Enums"]["service_category"]
          conditions?: string | null
          created_at?: string
          flat_rate?: number
          id?: string
          is_active?: boolean
          name: string
          source_module?: string | null
          source_record_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          warranty?: string | null
          whats_included?: string | null
        }
        Update: {
          archived_at?: string | null
          category?: Database["public"]["Enums"]["service_category"]
          conditions?: string | null
          created_at?: string
          flat_rate?: number
          id?: string
          is_active?: boolean
          name?: string
          source_module?: string | null
          source_record_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          warranty?: string | null
          whats_included?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      properties: {
        Row: {
          address_hash: string | null
          address_line1: string
          address_line2: string | null
          construction_year: number | null
          country: string | null
          created_at: string
          id: string
          latitude: number | null
          longitude: number | null
          notes: string | null
          organisation_id: string | null
          ownership_status: string | null
          postcode: string | null
          property_type: string | null
          roof_type: string | null
          state: string | null
          storeys: number | null
          suburb: string | null
          updated_at: string
          wall_type: string | null
        }
        ComputedFields: never
        Insert: {
          address_hash?: never
          address_line1: string
          address_line2?: string | null
          construction_year?: number | null
          country?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          organisation_id?: string | null
          ownership_status?: string | null
          postcode?: string | null
          property_type?: string | null
          roof_type?: string | null
          state?: string | null
          storeys?: number | null
          suburb?: string | null
          updated_at?: string
          wall_type?: string | null
        }
        Update: {
          address_hash?: never
          address_line1?: string
          address_line2?: string | null
          construction_year?: number | null
          country?: string | null
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          organisation_id?: string | null
          ownership_status?: string | null
          postcode?: string | null
          property_type?: string | null
          roof_type?: string | null
          state?: string | null
          storeys?: number | null
          suburb?: string | null
          updated_at?: string
          wall_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "properties_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      property_assets: {
        Row: {
          attributes: NonNullable<Json>
          brand: string | null
          category: string
          condition: string | null
          created_at: string
          id: string
          installed_at: string | null
          last_inspection_at: string | null
          last_service_at: string | null
          model: string | null
          name: string
          notes: string | null
          photos: NonNullable<Json>
          property_id: string
          serial: string | null
          subtype: string | null
          updated_at: string
          warranty_until: string | null
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          brand?: string | null
          category: string
          condition?: string | null
          created_at?: string
          id?: string
          installed_at?: string | null
          last_inspection_at?: string | null
          last_service_at?: string | null
          model?: string | null
          name: string
          notes?: string | null
          photos?: NonNullable<Json>
          property_id: string
          serial?: string | null
          subtype?: string | null
          updated_at?: string
          warranty_until?: string | null
        }
        Update: {
          attributes?: NonNullable<Json>
          brand?: string | null
          category?: string
          condition?: string | null
          created_at?: string
          id?: string
          installed_at?: string | null
          last_inspection_at?: string | null
          last_service_at?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          photos?: NonNullable<Json>
          property_id?: string
          serial?: string | null
          subtype?: string | null
          updated_at?: string
          warranty_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "property_assets_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_components: {
        Row: {
          component: string
          condition: string | null
          created_at: string
          id: string
          last_inspection_at: string | null
          last_service_at: string | null
          notes: string | null
          photos: NonNullable<Json>
          property_id: string
          risk_level: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          component: string
          condition?: string | null
          created_at?: string
          id?: string
          last_inspection_at?: string | null
          last_service_at?: string | null
          notes?: string | null
          photos?: NonNullable<Json>
          property_id: string
          risk_level?: string | null
          updated_at?: string
        }
        Update: {
          component?: string
          condition?: string | null
          created_at?: string
          id?: string
          last_inspection_at?: string | null
          last_service_at?: string | null
          notes?: string | null
          photos?: NonNullable<Json>
          property_id?: string
          risk_level?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_components_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      proposition_outcomes: {
        Row: {
          created_at: string
          gateway_client_id: string | null
          id: string
          kind: string
          metadata: NonNullable<Json>
          notes: string | null
          occurred_at: string
          proposition_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gateway_client_id?: string | null
          id?: string
          kind: string
          metadata?: NonNullable<Json>
          notes?: string | null
          occurred_at?: string
          proposition_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          gateway_client_id?: string | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          notes?: string | null
          occurred_at?: string
          proposition_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proposition_outcomes_gateway_client_id_fkey"
            columns: ["gateway_client_id"]
            isOneToOne: false
            referencedRelation: "gateway_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      proposition_scores: {
        Row: {
          claim: string
          confidence: number
          created_at: string
          evidence_weight: number
          gateway_client_id: string | null
          id: string
          maturity_band: string
          may_enter_doctrine: boolean
          proposition: Json | null
          proposition_id: string
          reached_stage: string
          score: NonNullable<Json>
          user_id: string | null
          verdict: string
        }
        ComputedFields: never
        Insert: {
          claim: string
          confidence?: number
          created_at?: string
          evidence_weight?: number
          gateway_client_id?: string | null
          id?: string
          maturity_band: string
          may_enter_doctrine?: boolean
          proposition?: Json | null
          proposition_id: string
          reached_stage: string
          score: NonNullable<Json>
          user_id?: string | null
          verdict: string
        }
        Update: {
          claim?: string
          confidence?: number
          created_at?: string
          evidence_weight?: number
          gateway_client_id?: string | null
          id?: string
          maturity_band?: string
          may_enter_doctrine?: boolean
          proposition?: Json | null
          proposition_id?: string
          reached_stage?: string
          score?: NonNullable<Json>
          user_id?: string | null
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposition_scores_gateway_client_id_fkey"
            columns: ["gateway_client_id"]
            isOneToOne: false
            referencedRelation: "gateway_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_credential_bindings: {
        Row: {
          created_at: string
          credential_type: string
          ended_at: string | null
          ended_by: string | null
          expires_at: string
          fingerprint: string
          id: string
          organisation_id: string
          owner_user_id: string
          provider: string
          purpose: string
          secret_ref: string
          status: string
          superseded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credential_type?: string
          ended_at?: string | null
          ended_by?: string | null
          expires_at: string
          fingerprint: string
          id?: string
          organisation_id: string
          owner_user_id: string
          provider: string
          purpose: string
          secret_ref: string
          status?: string
          superseded_by?: string | null
        }
        Update: {
          created_at?: string
          credential_type?: string
          ended_at?: string | null
          ended_by?: string | null
          expires_at?: string
          fingerprint?: string
          id?: string
          organisation_id?: string
          owner_user_id?: string
          provider?: string
          purpose?: string
          secret_ref?: string
          status?: string
          superseded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_credential_bindings_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_credential_bindings_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "provider_credential_bindings"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_actions: {
        Row: {
          action: Database["public"]["Enums"]["quote_action_type"]
          actor_id: string | null
          actor_role: Database["public"]["Enums"]["app_role"]
          created_at: string
          id: string
          payload: NonNullable<Json>
          quote_id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["quote_action_type"]
          actor_id?: string | null
          actor_role: Database["public"]["Enums"]["app_role"]
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          quote_id: string
          reason?: string | null
        }
        Update: {
          action?: Database["public"]["Enums"]["quote_action_type"]
          actor_id?: string | null
          actor_role?: Database["public"]["Enums"]["app_role"]
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          quote_id?: string
          reason?: string | null
        }
        Relationships: []
      }
      quote_line_items: {
        Row: {
          amount: number
          assembly_id: string | null
          description: string
          id: string
          is_cache: boolean
          materials: NonNullable<Json>
          media: NonNullable<Json>
          optional_upgrades: NonNullable<Json>
          position: number
          quantity: number
          quote_id: string
          quote_module_id: string | null
          sop_included: string[]
          source_instance_id: string | null
          source_library_id: string | null
          source_library_kind: string | null
          synced_at: string | null
          unit_price: number
          warranty_note: string | null
          why_it_matters: string | null
          workmanship_standards: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          assembly_id?: string | null
          description: string
          id?: string
          is_cache?: boolean
          materials?: NonNullable<Json>
          media?: NonNullable<Json>
          optional_upgrades?: NonNullable<Json>
          position?: number
          quantity?: number
          quote_id: string
          quote_module_id?: string | null
          sop_included?: string[]
          source_instance_id?: string | null
          source_library_id?: string | null
          source_library_kind?: string | null
          synced_at?: string | null
          unit_price?: number
          warranty_note?: string | null
          why_it_matters?: string | null
          workmanship_standards?: string | null
        }
        Update: {
          amount?: number
          assembly_id?: string | null
          description?: string
          id?: string
          is_cache?: boolean
          materials?: NonNullable<Json>
          media?: NonNullable<Json>
          optional_upgrades?: NonNullable<Json>
          position?: number
          quantity?: number
          quote_id?: string
          quote_module_id?: string | null
          sop_included?: string[]
          source_instance_id?: string | null
          source_library_id?: string | null
          source_library_kind?: string | null
          synced_at?: string | null
          unit_price?: number
          warranty_note?: string | null
          why_it_matters?: string | null
          workmanship_standards?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_line_items_assembly_fk"
            columns: ["assembly_id"]
            isOneToOne: false
            referencedRelation: "assemblies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_line_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_line_items_quote_module_fk"
            columns: ["quote_module_id"]
            isOneToOne: false
            referencedRelation: "quote_modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_line_items_source_instance_id_fkey"
            columns: ["source_instance_id"]
            isOneToOne: false
            referencedRelation: "quote_module_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_module_instances: {
        Row: {
          cached_at: string | null
          cached_hours: number | null
          cached_total: number | null
          created_at: string
          id: string
          label: string | null
          line_item_id: string | null
          notes: string | null
          position: number
          quantity: number
          quote_id: string
          quote_module_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cached_at?: string | null
          cached_hours?: number | null
          cached_total?: number | null
          created_at?: string
          id?: string
          label?: string | null
          line_item_id?: string | null
          notes?: string | null
          position?: number
          quantity?: number
          quote_id: string
          quote_module_id: string
          updated_at?: string
        }
        Update: {
          cached_at?: string | null
          cached_hours?: number | null
          cached_total?: number | null
          created_at?: string
          id?: string
          label?: string | null
          line_item_id?: string | null
          notes?: string | null
          position?: number
          quantity?: number
          quote_id?: string
          quote_module_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_module_instances_line_item_id_fkey"
            columns: ["line_item_id"]
            isOneToOne: false
            referencedRelation: "quote_line_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_module_instances_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_module_instances_quote_module_id_fkey"
            columns: ["quote_module_id"]
            isOneToOne: false
            referencedRelation: "quote_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_module_items: {
        Row: {
          assembly_id: string | null
          created_at: string
          id: string
          item_id: string | null
          item_kind: string | null
          notes: string | null
          position: number
          quantity: number
          quote_module_id: string
        }
        ComputedFields: never
        Insert: {
          assembly_id?: string | null
          created_at?: string
          id?: string
          item_id?: string | null
          item_kind?: string | null
          notes?: string | null
          position?: number
          quantity?: number
          quote_module_id: string
        }
        Update: {
          assembly_id?: string | null
          created_at?: string
          id?: string
          item_id?: string | null
          item_kind?: string | null
          notes?: string | null
          position?: number
          quantity?: number
          quote_module_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_module_items_assembly_id_fkey"
            columns: ["assembly_id"]
            isOneToOne: false
            referencedRelation: "assemblies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_module_items_quote_module_id_fkey"
            columns: ["quote_module_id"]
            isOneToOne: false
            referencedRelation: "quote_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_module_option_selections: {
        Row: {
          created_at: string
          custom_value: string | null
          id: string
          instance_id: string
          option_group_id: string
          option_id: string
          quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_value?: string | null
          id?: string
          instance_id: string
          option_group_id: string
          option_id: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_value?: string | null
          id?: string
          instance_id?: string
          option_group_id?: string
          option_id?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_module_option_selections_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "quote_module_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_module_option_selections_option_group_id_fkey"
            columns: ["option_group_id"]
            isOneToOne: false
            referencedRelation: "module_option_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_module_option_selections_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "module_options"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_modules: {
        Row: {
          archived_at: string | null
          archived_reason: string | null
          category: string | null
          created_at: string
          default_price: number | null
          effective_from: string | null
          effective_to: string | null
          id: string
          is_active: boolean
          name: string
          source_module: string | null
          source_record_id: string | null
          summary: string | null
          superseded_by_id: string | null
          sync_status: string | null
          synced_at: string | null
          updated_at: string
          version_number: number
          warranty_tier_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string
          default_price?: number | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name: string
          source_module?: string | null
          source_record_id?: string | null
          summary?: string | null
          superseded_by_id?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          version_number?: number
          warranty_tier_id?: string | null
        }
        Update: {
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string
          default_price?: number | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name?: string
          source_module?: string | null
          source_record_id?: string | null
          summary?: string | null
          superseded_by_id?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          version_number?: number
          warranty_tier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_modules_superseded_by_id_fkey"
            columns: ["superseded_by_id"]
            isOneToOne: false
            referencedRelation: "quote_modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_modules_warranty_tier_id_fkey"
            columns: ["warranty_tier_id"]
            isOneToOne: false
            referencedRelation: "warranty_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_snapshots: {
        Row: {
          accepted_by_email: string | null
          accepted_by_name: string | null
          accepted_ip: string | null
          accepted_user_agent: string | null
          created_at: string
          deposit_amount: number | null
          gst_amount: number | null
          id: string
          kind: string
          module_defs_version: string | null
          quote_id: string
          snapshot: NonNullable<Json>
          subtotal: number | null
          total: number | null
        }
        ComputedFields: never
        Insert: {
          accepted_by_email?: string | null
          accepted_by_name?: string | null
          accepted_ip?: string | null
          accepted_user_agent?: string | null
          created_at?: string
          deposit_amount?: number | null
          gst_amount?: number | null
          id?: string
          kind: string
          module_defs_version?: string | null
          quote_id: string
          snapshot: NonNullable<Json>
          subtotal?: number | null
          total?: number | null
        }
        Update: {
          accepted_by_email?: string | null
          accepted_by_name?: string | null
          accepted_ip?: string | null
          accepted_user_agent?: string | null
          created_at?: string
          deposit_amount?: number | null
          gst_amount?: number | null
          id?: string
          kind?: string
          module_defs_version?: string | null
          quote_id?: string
          snapshot?: NonNullable<Json>
          subtotal?: number | null
          total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quote_snapshots_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_versions: {
        Row: {
          change_summary: string | null
          created_at: string
          created_by: string | null
          id: string
          quote_id: string
          snapshot: NonNullable<Json>
          version_number: number
        }
        ComputedFields: never
        Insert: {
          change_summary?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          quote_id: string
          snapshot: NonNullable<Json>
          version_number: number
        }
        Update: {
          change_summary?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          quote_id?: string
          snapshot?: NonNullable<Json>
          version_number?: number
        }
        Relationships: []
      }
      quotes: {
        Row: {
          accepted_at: string | null
          accepted_snapshot_id: string | null
          category: Database["public"]["Enums"]["service_category"] | null
          conditions: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          decline_reason: string | null
          declined_at: string | null
          deposit_amount: number
          deposit_pct: number
          first_viewed_at: string | null
          gst_rate: number
          id: string
          last_viewed_at: string | null
          locked_at: string | null
          number: string
          property_id: string | null
          public_token: string | null
          revision_of_quote_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["quote_status"]
          subtotal: number
          tax: number
          title: string
          total: number
          updated_at: string
          valid_until: string | null
          warranty: string | null
          whats_included: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_snapshot_id?: string | null
          category?: Database["public"]["Enums"]["service_category"] | null
          conditions?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          decline_reason?: string | null
          declined_at?: string | null
          deposit_amount?: number
          deposit_pct?: number
          first_viewed_at?: string | null
          gst_rate?: number
          id?: string
          last_viewed_at?: string | null
          locked_at?: string | null
          number?: string
          property_id?: string | null
          public_token?: string | null
          revision_of_quote_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["quote_status"]
          subtotal?: number
          tax?: number
          title: string
          total?: number
          updated_at?: string
          valid_until?: string | null
          warranty?: string | null
          whats_included?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_snapshot_id?: string | null
          category?: Database["public"]["Enums"]["service_category"] | null
          conditions?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          decline_reason?: string | null
          declined_at?: string | null
          deposit_amount?: number
          deposit_pct?: number
          first_viewed_at?: string | null
          gst_rate?: number
          id?: string
          last_viewed_at?: string | null
          locked_at?: string | null
          number?: string
          property_id?: string | null
          public_token?: string | null
          revision_of_quote_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["quote_status"]
          subtotal?: number
          tax?: number
          title?: string
          total?: number
          updated_at?: string
          valid_until?: string | null
          warranty?: string | null
          whats_included?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_revision_of_quote_id_fkey"
            columns: ["revision_of_quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      receipt_items: {
        Row: {
          catalog_id: string | null
          category: string | null
          created_at: string
          document_id: string
          id: string
          job_id: string | null
          name: string
          purchased_at: string | null
          quantity: number
          supplier: string | null
          supplier_id: string | null
          total_price: number | null
          unit: string | null
          unit_price: number | null
        }
        ComputedFields: never
        Insert: {
          catalog_id?: string | null
          category?: string | null
          created_at?: string
          document_id: string
          id?: string
          job_id?: string | null
          name: string
          purchased_at?: string | null
          quantity?: number
          supplier?: string | null
          supplier_id?: string | null
          total_price?: number | null
          unit?: string | null
          unit_price?: number | null
        }
        Update: {
          catalog_id?: string | null
          category?: string | null
          created_at?: string
          document_id?: string
          id?: string
          job_id?: string | null
          name?: string
          purchased_at?: string | null
          quantity?: number
          supplier?: string | null
          supplier_id?: string | null
          total_price?: number | null
          unit?: string | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "receipt_items_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "material_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipt_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "document_uploads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipt_items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipt_items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_schedules: {
        Row: {
          active: boolean
          cadence_months: number
          category: Database["public"]["Enums"]["service_category"]
          created_at: string
          customer_id: string
          id: string
          last_done: string | null
          next_due: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cadence_months?: number
          category: Database["public"]["Enums"]["service_category"]
          created_at?: string
          customer_id: string
          id?: string
          last_done?: string | null
          next_due?: string | null
          title: string
        }
        Update: {
          active?: boolean
          cadence_months?: number
          category?: Database["public"]["Enums"]["service_category"]
          created_at?: string
          customer_id?: string
          id?: string
          last_done?: string | null
          next_due?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_schedules_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      registry_definitions: {
        Row: {
          created_at: string
          description: string | null
          duties: NonNullable<Json>
          event_prefix: string | null
          kind: string
          name: string
          owner_module: string | null
          permission_keys: string[]
          pillar: string
          promoted_at: string | null
          status: string
          table_names: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duties?: NonNullable<Json>
          event_prefix?: string | null
          kind: string
          name: string
          owner_module?: string | null
          permission_keys?: string[]
          pillar: string
          promoted_at?: string | null
          status: string
          table_names?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duties?: NonNullable<Json>
          event_prefix?: string | null
          kind?: string
          name?: string
          owner_module?: string | null
          permission_keys?: string[]
          pillar?: string
          promoted_at?: string | null
          status?: string
          table_names?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      registry_provenance: {
        Row: {
          actor_user_id: string | null
          captured_at: string
          confidence: number | null
          created_at: string
          entity_id: string
          entity_kind: string
          id: string
          metadata: NonNullable<Json>
          source: string
          source_ref: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          captured_at?: string
          confidence?: number | null
          created_at?: string
          entity_id: string
          entity_kind: string
          id?: string
          metadata?: NonNullable<Json>
          source: string
          source_ref?: string | null
        }
        Update: {
          actor_user_id?: string | null
          captured_at?: string
          confidence?: number | null
          created_at?: string
          entity_id?: string
          entity_kind?: string
          id?: string
          metadata?: NonNullable<Json>
          source?: string
          source_ref?: string | null
        }
        Relationships: []
      }
      registry_subscriptions: {
        Row: {
          created_at: string
          event_pattern: string
          handler: string | null
          id: string
          is_active: boolean
          notes: string | null
          registry_kind: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_pattern: string
          handler?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          registry_kind: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_pattern?: string
          handler?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          registry_kind?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "registry_subscriptions_registry_kind_fkey"
            columns: ["registry_kind"]
            isOneToOne: false
            referencedRelation: "registry_definitions"
            referencedColumns: ["kind"]
          },
          {
            foreignKeyName: "registry_subscriptions_registry_kind_fkey"
            columns: ["registry_kind"]
            isOneToOne: false
            referencedRelation: "registry_health"
            referencedColumns: ["kind"]
          },
        ]
      }
      research_boundaries: {
        Row: {
          created_at: string
          id: string
          inside: NonNullable<Json>
          mission_id: string
          outside: NonNullable<Json>
          rationale: string
          review_status: Database["public"]["Enums"]["research_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inside?: NonNullable<Json>
          mission_id: string
          outside?: NonNullable<Json>
          rationale?: string
          review_status?: Database["public"]["Enums"]["research_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          inside?: NonNullable<Json>
          mission_id?: string
          outside?: NonNullable<Json>
          rationale?: string
          review_status?: Database["public"]["Enums"]["research_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_boundaries_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      research_capabilities: {
        Row: {
          created_at: string
          id: string
          key: string
          label: string
          notes: string | null
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          label: string
          notes?: string | null
          state?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          label?: string
          notes?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      research_claim_versions: {
        Row: {
          changed_by: string | null
          claim_id: string
          confidence: number
          created_at: string
          dimensions: NonNullable<Json>
          epistemic_class: Database["public"]["Enums"]["research_epistemic_class"]
          id: string
          statement: string
          version: number
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          claim_id: string
          confidence?: number
          created_at?: string
          dimensions?: NonNullable<Json>
          epistemic_class: Database["public"]["Enums"]["research_epistemic_class"]
          id?: string
          statement: string
          version: number
        }
        Update: {
          changed_by?: string | null
          claim_id?: string
          confidence?: number
          created_at?: string
          dimensions?: NonNullable<Json>
          epistemic_class?: Database["public"]["Enums"]["research_epistemic_class"]
          id?: string
          statement?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "research_claim_versions_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "research_claims"
            referencedColumns: ["id"]
          },
        ]
      }
      research_claims: {
        Row: {
          confidence: number
          created_at: string
          created_by: string | null
          dimensions: NonNullable<Json>
          epistemic_class: Database["public"]["Enums"]["research_epistemic_class"]
          id: string
          mission_id: string
          statement: string
          superseded_by: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          created_by?: string | null
          dimensions?: NonNullable<Json>
          epistemic_class?: Database["public"]["Enums"]["research_epistemic_class"]
          id?: string
          mission_id: string
          statement: string
          superseded_by?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          confidence?: number
          created_at?: string
          created_by?: string | null
          dimensions?: NonNullable<Json>
          epistemic_class?: Database["public"]["Enums"]["research_epistemic_class"]
          id?: string
          mission_id?: string
          statement?: string
          superseded_by?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "research_claims_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_claims_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "research_claims"
            referencedColumns: ["id"]
          },
        ]
      }
      research_evidence_links: {
        Row: {
          created_at: string
          created_by: string | null
          excerpt: string | null
          id: string
          mission_id: string
          source_id: string
          target_id: string
          target_kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          excerpt?: string | null
          id?: string
          mission_id: string
          source_id: string
          target_id: string
          target_kind: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          excerpt?: string | null
          id?: string
          mission_id?: string
          source_id?: string
          target_id?: string
          target_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_evidence_links_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_evidence_links_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "research_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      research_missions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          question: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          question: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          question?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      research_model_runs: {
        Row: {
          assumptions: NonNullable<Json>
          conditional: boolean
          counter_model: NonNullable<Json>
          created_at: string
          created_by: string | null
          id: string
          mission_id: string
          scenario: string
          trajectory: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          assumptions?: NonNullable<Json>
          conditional?: boolean
          counter_model?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          mission_id: string
          scenario: string
          trajectory?: NonNullable<Json>
        }
        Update: {
          assumptions?: NonNullable<Json>
          conditional?: boolean
          counter_model?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          mission_id?: string
          scenario?: string
          trajectory?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "research_model_runs_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      research_promotion_candidates: {
        Row: {
          candidate_type: string
          created_at: string
          created_by: string | null
          id: string
          mission_id: string
          proposal: NonNullable<Json>
          review_status: Database["public"]["Enums"]["research_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          mission_id: string
          proposal?: NonNullable<Json>
          review_status?: Database["public"]["Enums"]["research_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          candidate_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          mission_id?: string
          proposal?: NonNullable<Json>
          review_status?: Database["public"]["Enums"]["research_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_promotion_candidates_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      research_runs: {
        Row: {
          checkpoint: NonNullable<Json>
          created_at: string
          id: string
          mission_id: string
          paused: boolean
          stage: Database["public"]["Enums"]["research_run_stage"]
          started_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checkpoint?: NonNullable<Json>
          created_at?: string
          id?: string
          mission_id: string
          paused?: boolean
          stage?: Database["public"]["Enums"]["research_run_stage"]
          started_by?: string | null
          updated_at?: string
        }
        Update: {
          checkpoint?: NonNullable<Json>
          created_at?: string
          id?: string
          mission_id?: string
          paused?: boolean
          stage?: Database["public"]["Enums"]["research_run_stage"]
          started_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_runs_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      research_sources: {
        Row: {
          byte_size: number | null
          content_hash: string | null
          content_type: string | null
          created_at: string
          created_by: string | null
          eligibility: string
          eligibility_reason: string | null
          fingerprint_algo: string
          fingerprint_observed: string | null
          fingerprint_status: string
          fingerprint_verified_at: string | null
          format_eligible: boolean
          format_kind: string | null
          http_status: number | null
          id: string
          inspected: boolean
          license_detected_from: string | null
          license_eligible: boolean
          license_id: string | null
          license_url: string | null
          mission_id: string
          provenance_mode: Database["public"]["Enums"]["research_provenance_mode"]
          publisher: string | null
          retrieved_at: string | null
          snapshot_path: string | null
          title: string | null
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          byte_size?: number | null
          content_hash?: string | null
          content_type?: string | null
          created_at?: string
          created_by?: string | null
          eligibility?: string
          eligibility_reason?: string | null
          fingerprint_algo?: string
          fingerprint_observed?: string | null
          fingerprint_status?: string
          fingerprint_verified_at?: string | null
          format_eligible?: boolean
          format_kind?: string | null
          http_status?: number | null
          id?: string
          inspected?: boolean
          license_detected_from?: string | null
          license_eligible?: boolean
          license_id?: string | null
          license_url?: string | null
          mission_id: string
          provenance_mode?: Database["public"]["Enums"]["research_provenance_mode"]
          publisher?: string | null
          retrieved_at?: string | null
          snapshot_path?: string | null
          title?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          byte_size?: number | null
          content_hash?: string | null
          content_type?: string | null
          created_at?: string
          created_by?: string | null
          eligibility?: string
          eligibility_reason?: string | null
          fingerprint_algo?: string
          fingerprint_observed?: string | null
          fingerprint_status?: string
          fingerprint_verified_at?: string | null
          format_eligible?: boolean
          format_kind?: string | null
          http_status?: number | null
          id?: string
          inspected?: boolean
          license_detected_from?: string | null
          license_eligible?: boolean
          license_id?: string | null
          license_url?: string | null
          mission_id?: string
          provenance_mode?: Database["public"]["Enums"]["research_provenance_mode"]
          publisher?: string | null
          retrieved_at?: string | null
          snapshot_path?: string | null
          title?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_sources_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      research_unknowns: {
        Row: {
          blocking: boolean
          created_at: string
          created_by: string | null
          id: string
          mission_id: string
          question: string
          reason: string | null
          resolved: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocking?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          mission_id: string
          question: string
          reason?: string | null
          resolved?: boolean
          updated_at?: string
        }
        Update: {
          blocking?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          mission_id?: string
          question?: string
          reason?: string | null
          resolved?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_unknowns_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "research_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      researcher_annotations: {
        Row: {
          body: string
          created_at: string
          id: string
          researcher_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          target_id: string | null
          target_kind: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          researcher_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_id?: string | null
          target_kind?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          researcher_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_id?: string | null
          target_kind?: string | null
        }
        Relationships: []
      }
      researcher_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          institution: string | null
          invited_by: string | null
          invitee_name: string | null
          note: string | null
          revoked_at: string | null
          revoked_by: string | null
          status: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          institution?: string | null
          invited_by?: string | null
          invitee_name?: string | null
          note?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          institution?: string | null
          invited_by?: string | null
          invitee_name?: string | null
          note?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          conditions_json: NonNullable<Json>
          created_at: string
          id: string
          permission_id: string
          requires_approval: boolean | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conditions_json?: NonNullable<Json>
          created_at?: string
          id?: string
          permission_id: string
          requires_approval?: boolean | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          conditions_json?: NonNullable<Json>
          created_at?: string
          id?: string
          permission_id?: string
          requires_approval?: boolean | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_system_role: boolean
          name: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_system_role?: boolean
          name: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_system_role?: boolean
          name?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      safety_notes: {
        Row: {
          archived_at: string | null
          body: string | null
          category: string | null
          created_at: string
          id: string
          is_active: boolean
          severity: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          body?: string | null
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          severity?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          body?: string | null
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          severity?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      sops: {
        Row: {
          archived_at: string | null
          archived_reason: string | null
          body: string | null
          category: string | null
          created_at: string
          effective_from: string | null
          effective_to: string | null
          id: string
          is_active: boolean
          name: string
          source_module: string | null
          source_record_id: string | null
          steps: NonNullable<Json>
          superseded_by_id: string | null
          sync_notes: string | null
          sync_status: string | null
          synced_at: string | null
          updated_at: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_reason?: string | null
          body?: string | null
          category?: string | null
          created_at?: string
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name: string
          source_module?: string | null
          source_record_id?: string | null
          steps?: NonNullable<Json>
          superseded_by_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          version_number?: number
        }
        Update: {
          archived_at?: string | null
          archived_reason?: string | null
          body?: string | null
          category?: string | null
          created_at?: string
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name?: string
          source_module?: string | null
          source_record_id?: string | null
          steps?: NonNullable<Json>
          superseded_by_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "sops_superseded_by_id_fkey"
            columns: ["superseded_by_id"]
            isOneToOne: false
            referencedRelation: "sops"
            referencedColumns: ["id"]
          },
        ]
      }
      steward_oath_versions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          media_link: string | null
          oath_text: string
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          media_link?: string | null
          oath_text: string
          title: string
          updated_at?: string
          version: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          media_link?: string | null
          oath_text?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      steward_observation_kinds: {
        Row: {
          created_at: string
          description: string | null
          event_name: string
          id: string
          is_active: boolean
          updated_at: string
          weight: number
          window_days: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          event_name: string
          id?: string
          is_active?: boolean
          updated_at?: string
          weight?: number
          window_days?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          event_name?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          weight?: number
          window_days?: number | null
        }
        Relationships: []
      }
      steward_observations: {
        Row: {
          created_at: string
          event_id: string | null
          event_name: string
          id: string
          metadata: NonNullable<Json>
          occurred_at: string
          score_value: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id?: string | null
          event_name: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          score_value?: number
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string | null
          event_name?: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          score_value?: number
          user_id?: string
        }
        Relationships: []
      }
      steward_standing: {
        Row: {
          created_at: string
          id: string
          inducted_at: string | null
          inducted_by: string | null
          oath_acknowledged_at: string | null
          oath_version_id: string | null
          reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          score: number
          standing: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inducted_at?: string | null
          inducted_by?: string | null
          oath_acknowledged_at?: string | null
          oath_version_id?: string | null
          reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          score?: number
          standing: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          inducted_at?: string | null
          inducted_by?: string | null
          oath_acknowledged_at?: string | null
          oath_version_id?: string | null
          reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          score?: number
          standing?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "steward_standing_oath_version_id_fkey"
            columns: ["oath_version_id"]
            isOneToOne: false
            referencedRelation: "steward_oath_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      steward_thresholds: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          min_score: number
          standing: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          min_score?: number
          standing: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          min_score?: number
          standing?: string
          updated_at?: string
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          account_number: string | null
          archived_at: string | null
          archived_reason: string | null
          category: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          normalized_name: string
          notes: string | null
          source_module: string | null
          source_record_id: string | null
          sync_notes: string | null
          sync_status: string | null
          synced_at: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          normalized_name: string
          notes?: string | null
          source_module?: string | null
          source_record_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          account_number?: string | null
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          normalized_name?: string
          notes?: string | null
          source_module?: string | null
          source_record_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      system_events: {
        Row: {
          actor_user_id: string | null
          cell_id: string | null
          cell_kind: string | null
          created_at: string
          dedup_key: string | null
          id: string
          name: string
          occurred_at: string
          payload: NonNullable<Json>
          pillar: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          cell_id?: string | null
          cell_kind?: string | null
          created_at?: string
          dedup_key?: string | null
          id?: string
          name: string
          occurred_at?: string
          payload?: NonNullable<Json>
          pillar: string
        }
        Update: {
          actor_user_id?: string | null
          cell_id?: string | null
          cell_kind?: string | null
          created_at?: string
          dedup_key?: string | null
          id?: string
          name?: string
          occurred_at?: string
          payload?: NonNullable<Json>
          pillar?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          category: string | null
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      user_facts: {
        Row: {
          category: string
          created_at: string
          fact: string
          id: string
          recorded_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          fact: string
          id?: string
          recorded_by?: string | null
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          fact?: string
          id?: string
          recorded_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          scope_id: string | null
          scope_type: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          scope_id?: string | null
          scope_type?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          scope_id?: string | null
          scope_type?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      warranty_tiers: {
        Row: {
          archived_at: string | null
          coverage: string | null
          created_at: string
          duration_months: number | null
          effective_from: string | null
          effective_to: string | null
          id: string
          is_active: boolean
          name: string
          superseded_by_id: string | null
          updated_at: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          coverage?: string | null
          created_at?: string
          duration_months?: number | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name: string
          superseded_by_id?: string | null
          updated_at?: string
          version_number?: number
        }
        Update: {
          archived_at?: string | null
          coverage?: string | null
          created_at?: string
          duration_months?: number | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name?: string
          superseded_by_id?: string | null
          updated_at?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "warranty_tiers_superseded_by_id_fkey"
            columns: ["superseded_by_id"]
            isOneToOne: false
            referencedRelation: "warranty_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      current_costs: {
        Row: {
          amount: number | null
          cost_type: string | null
          currency: string | null
          effective_from: string | null
          entity_id: string | null
          entity_kind: string | null
          source: string | null
          supplier_id: string | null
          unit: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "cost_history_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_history_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      dependency_map: {
        Row: {
          from_id: string | null
          from_kind: string | null
          relation: string | null
          to_id: string | null
          to_kind: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      knowledge_graph_edges: {
        Row: {
          created_at: string | null
          from_id: string | null
          from_kind: string | null
          id: string | null
          metadata: Json | null
          relation: string | null
          to_id: string | null
          to_kind: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      library_quality_flags: {
        Row: {
          flags: string[] | null
          id: string | null
          kind: string | null
          name: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      registry_health: {
        Row: {
          event_count: number | null
          event_prefix: string | null
          kind: string | null
          last_event_at: string | null
          pillar: string | null
          provenance_count: number | null
          status: string | null
          subscription_count: number | null
        }
        ComputedFields: never
        Insert: {
          event_count?: never
          event_prefix?: string | null
          kind?: string | null
          last_event_at?: never
          pillar?: string | null
          provenance_count?: never
          status?: string | null
          subscription_count?: never
        }
        Update: {
          event_count?: never
          event_prefix?: string | null
          kind?: string | null
          last_event_at?: never
          pillar?: string | null
          provenance_count?: never
          status?: string | null
          subscription_count?: never
        }
        Relationships: []
      }
      vendors: {
        Row: {
          account_number: string | null
          archived_at: string | null
          archived_reason: string | null
          category: string | null
          created_at: string | null
          id: string | null
          is_active: boolean | null
          name: string | null
          normalized_name: string | null
          notes: string | null
          source_module: string | null
          source_record_id: string | null
          sync_notes: string | null
          sync_status: string | null
          synced_at: string | null
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string | null
          id?: string | null
          is_active?: boolean | null
          name?: string | null
          normalized_name?: string | null
          notes?: string | null
          source_module?: string | null
          source_record_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          account_number?: string | null
          archived_at?: string | null
          archived_reason?: string | null
          category?: string | null
          created_at?: string | null
          id?: string | null
          is_active?: boolean | null
          name?: string | null
          normalized_name?: string | null
          notes?: string | null
          source_module?: string | null
          source_record_id?: string | null
          sync_notes?: string | null
          sync_status?: string | null
          synced_at?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      active_organisation_id: { Args: { _user_id: string }; Returns: string }
      allocate_entity_number: { Args: { _culture: string }; Returns: number }
      assert_same_organisation: {
        Args: { _orgs: string[] }
        Returns: undefined
      }
      can_steward_provider_credentials: {
        Args: { _org_id: string }
        Returns: boolean
      }
      claim_atlas_gitlab_smoke: {
        Args: { p_actor: string; p_project: number; p_request: string }
        Returns: string
      }
      claim_github_delegated_lease: {
        Args: { p_holder: string }
        Returns: boolean
      }
      communication_in_active_org: {
        Args: { _communication_id: string }
        Returns: boolean
      }
      consume_github_pr_approval: {
        Args: { _plan_digest: string; _request_id: string }
        Returns: Json
      }
      customer_in_active_org: {
        Args: { _customer_id: string }
        Returns: boolean
      }
      document_upload_in_active_org: {
        Args: { _document_id: string }
        Returns: boolean
      }
      entity_in_active_org: {
        Args: { _id: string; _kind: string }
        Returns: boolean
      }
      entity_organisation_id: {
        Args: { _id: string; _kind: string }
        Returns: string
      }
      entity_scope: {
        Args: { _id: string; _kind: string }
        Returns: {
          organisation_id: string
          status: string
        }[]
      }
      has_permission: {
        Args: { _permission_key: string; _user_id: string }
        Returns: {
          allowed: boolean
          reason: string
          requires_approval: boolean
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      in_active_org: { Args: { _org_id: string }; Returns: boolean }
      invoice_in_active_org: { Args: { _invoice_id: string }; Returns: boolean }
      is_org_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_researcher: { Args: { _user_id: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      job_in_active_org: { Args: { _job_id: string }; Returns: boolean }
      merge_customers: {
        Args: { _source: string; _target: string }
        Returns: Json
      }
      normalize_address: { Args: { addr: string }; Returns: string }
      normalize_phone: { Args: { p: string }; Returns: string }
      portal_accept_quote: {
        Args: {
          _email: string
          _ip: string
          _name: string
          _otp: string
          _token: string
          _ua: string
        }
        Returns: Json
      }
      portal_customer_documents: { Args: { _token: string }; Returns: Json }
      portal_customer_get: { Args: { _token: string }; Returns: Json }
      portal_customer_invoices: { Args: { _token: string }; Returns: Json }
      portal_customer_jobs: { Args: { _token: string }; Returns: Json }
      portal_customer_photos: { Args: { _token: string }; Returns: Json }
      portal_customer_quotes: { Args: { _token: string }; Returns: Json }
      portal_customer_record_view: {
        Args: { _token: string }
        Returns: undefined
      }
      portal_customer_rotate_token:
        | { Args: { _customer_id: string }; Returns: string }
        | { Args: { _actor: string; _customer_id: string }; Returns: string }
      portal_decline_quote:
        | {
            Args: {
              _email: string
              _ip: string
              _name: string
              _reason: string
              _token: string
              _ua: string
            }
            Returns: Json
          }
        | {
            Args: {
              _email: string
              _ip: string
              _name: string
              _otp: string
              _reason: string
              _token: string
              _ua: string
            }
            Returns: Json
          }
      portal_get_quote: { Args: { _token: string }; Returns: Json }
      portal_issue_otp: {
        Args: { _email: string; _token: string }
        Returns: Json
      }
      portal_pending_otp: { Args: { _quote_id: string }; Returns: Json }
      portal_publish_quote: {
        Args: { _actor: string; _quote_id: string }
        Returns: Json
      }
      portal_request_changes: {
        Args: {
          _email: string
          _message: string
          _name: string
          _token: string
        }
        Returns: Json
      }
      portal_update_selection: {
        Args: {
          _instance_id: string
          _option_group_id: string
          _option_id: string
          _token: string
        }
        Returns: Json
      }
      property_in_active_org: {
        Args: { _property_id: string }
        Returns: boolean
      }
      quote_in_active_org: { Args: { _quote_id: string }; Returns: boolean }
      quote_instance_in_active_org: {
        Args: { _instance_id: string }
        Returns: boolean
      }
      register_provider_credential_binding: {
        Args: {
          _credential_type: string
          _expires_at: string
          _fingerprint: string
          _provider: string
          _purpose: string
        }
        Returns: string
      }
      research_event_feed: {
        Args: { _limit?: number; _offset?: number }
        Returns: {
          cell_kind: string
          id: string
          name: string
          occurred_at: string
          pillar: string
        }[]
      }
      research_relationship_feed: {
        Args: { _limit?: number }
        Returns: {
          created_at: string
          from_kind: string
          relation: string
          strength: number
          to_kind: string
        }[]
      }
      resolve_or_create_property: {
        Args: {
          _address_line1: string
          _postcode?: string
          _state?: string
          _suburb?: string
        }
        Returns: string
      }
      resolve_or_create_property_ex: {
        Args: {
          _address_line1: string
          _postcode?: string
          _state?: string
          _suburb?: string
        }
        Returns: {
          created: boolean
          property_id: string
        }[]
      }
      resolve_or_create_property_in_org: {
        Args: {
          _address_line1: string
          _org_id: string
          _postcode?: string
          _state?: string
          _suburb?: string
        }
        Returns: {
          created: boolean
          property_id: string
        }[]
      }
      set_active_organisation: { Args: { _org_id: string }; Returns: Json }
      steward_pilot_db_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      transfer_property_primary: {
        Args: { _customer_id: string; _property_id: string; _role?: string }
        Returns: {
          link_id: string
          owner_changed: boolean
          prior_owner_id: string
        }[]
      }
      transfer_property_primary_for_actor: {
        Args: {
          _actor_user_id: string
          _customer_id: string
          _property_id: string
          _role?: string
        }
        Returns: {
          link_id: string
          owner_changed: boolean
          prior_owner_id: string
        }[]
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "tradie"
        | "customer"
        | "office"
        | "estimator"
        | "installer"
        | "apprentice"
        | "supplier"
        | "owner"
        | "ai_agent"
        | "researcher"
      codex_document_status: "accepted" | "refused"
      comm_channel:
        | "sms"
        | "mms"
        | "email"
        | "whatsapp"
        | "messenger"
        | "instagram"
        | "call"
        | "voicemail"
        | "portal"
      comm_direction: "inbound" | "outbound"
      intake_doc_kind:
        | "accepted_quote"
        | "paid_invoice"
        | "material_receipt"
        | "supplier_receipt"
        | "job_document"
        | "unknown"
      intake_status:
        | "pending"
        | "extracting"
        | "review"
        | "committed"
        | "failed"
        | "ignored"
      invoice_status: "draft" | "sent" | "deposit_paid" | "paid" | "overdue"
      job_status:
        | "scheduled"
        | "in_progress"
        | "on_hold"
        | "completed"
        | "cancelled"
      knowledge_evidence_type:
        | "traditional_claim"
        | "modern_design_interpretation"
        | "empirical_finding"
        | "calculation"
        | "hypothesis"
        | "unknown"
      knowledge_review_state:
        | "draft"
        | "under_review"
        | "labelled"
        | "approved"
        | "rejected"
        | "retired"
      lead_stage: "new" | "contacted" | "quoted" | "won" | "lost"
      message_template_key:
        | "deposit_request"
        | "reschedule"
        | "supplier_delay"
        | "quote_thanks"
        | "weather_delay"
        | "appointment_confirm"
      photo_kind: "before" | "after" | "progress"
      portal_stage:
        | "enquiry_received"
        | "inspection_scheduled"
        | "quote_sent"
        | "deposit_received"
        | "materials_ordered"
        | "work_scheduled"
        | "in_progress"
        | "completed"
        | "warranty_active"
      quote_action_type:
        | "accept"
        | "reject"
        | "renegotiate"
        | "request_changes"
        | "ask_question"
        | "revision_published"
      quote_status:
        | "draft"
        | "sent"
        | "accepted"
        | "declined"
        | "expired"
        | "viewed"
        | "changes_requested"
        | "superseded"
      research_epistemic_class:
        | "observed"
        | "reported"
        | "inferred"
        | "modelled"
        | "speculative"
      research_provenance_mode:
        | "direct_fetch"
        | "human_entry"
        | "model_inference"
      research_review_status: "pending" | "accepted" | "rejected" | "returned"
      research_run_stage:
        | "mission"
        | "boundary"
        | "sources"
        | "claims"
        | "identities"
        | "relationships"
        | "unknowns"
        | "models"
        | "promotion"
        | "complete"
      service_category:
        | "roofing"
        | "guttering"
        | "plumbing"
        | "feature_walls"
        | "carpentry"
        | "maintenance"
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
        "tradie",
        "customer",
        "office",
        "estimator",
        "installer",
        "apprentice",
        "supplier",
        "owner",
        "ai_agent",
        "researcher",
      ],
      codex_document_status: ["accepted", "refused"],
      comm_channel: [
        "sms",
        "mms",
        "email",
        "whatsapp",
        "messenger",
        "instagram",
        "call",
        "voicemail",
        "portal",
      ],
      comm_direction: ["inbound", "outbound"],
      intake_doc_kind: [
        "accepted_quote",
        "paid_invoice",
        "material_receipt",
        "supplier_receipt",
        "job_document",
        "unknown",
      ],
      intake_status: [
        "pending",
        "extracting",
        "review",
        "committed",
        "failed",
        "ignored",
      ],
      invoice_status: ["draft", "sent", "deposit_paid", "paid", "overdue"],
      job_status: [
        "scheduled",
        "in_progress",
        "on_hold",
        "completed",
        "cancelled",
      ],
      knowledge_evidence_type: [
        "traditional_claim",
        "modern_design_interpretation",
        "empirical_finding",
        "calculation",
        "hypothesis",
        "unknown",
      ],
      knowledge_review_state: [
        "draft",
        "under_review",
        "labelled",
        "approved",
        "rejected",
        "retired",
      ],
      lead_stage: ["new", "contacted", "quoted", "won", "lost"],
      message_template_key: [
        "deposit_request",
        "reschedule",
        "supplier_delay",
        "quote_thanks",
        "weather_delay",
        "appointment_confirm",
      ],
      photo_kind: ["before", "after", "progress"],
      portal_stage: [
        "enquiry_received",
        "inspection_scheduled",
        "quote_sent",
        "deposit_received",
        "materials_ordered",
        "work_scheduled",
        "in_progress",
        "completed",
        "warranty_active",
      ],
      quote_action_type: [
        "accept",
        "reject",
        "renegotiate",
        "request_changes",
        "ask_question",
        "revision_published",
      ],
      quote_status: [
        "draft",
        "sent",
        "accepted",
        "declined",
        "expired",
        "viewed",
        "changes_requested",
        "superseded",
      ],
      research_epistemic_class: [
        "observed",
        "reported",
        "inferred",
        "modelled",
        "speculative",
      ],
      research_provenance_mode: [
        "direct_fetch",
        "human_entry",
        "model_inference",
      ],
      research_review_status: ["pending", "accepted", "rejected", "returned"],
      research_run_stage: [
        "mission",
        "boundary",
        "sources",
        "claims",
        "identities",
        "relationships",
        "unknowns",
        "models",
        "promotion",
        "complete",
      ],
      service_category: [
        "roofing",
        "guttering",
        "plumbing",
        "feature_walls",
        "carpentry",
        "maintenance",
      ],
    },
  },
} as const
