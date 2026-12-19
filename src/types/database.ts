export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      author_contact_lookups: {
        Row: {
          author_id: string
          created_at: string
          id: string
          looked_up_by: string
          looked_up_role: Database['public']['Enums']['user_role']
          report_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          id?: string
          looked_up_by: string
          looked_up_role: Database['public']['Enums']['user_role']
          report_id: string
        }
        Update: {
          author_id?: string
          created_at?: string
          id?: string
          looked_up_by?: string
          looked_up_role?: Database['public']['Enums']['user_role']
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'author_contact_lookups_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'author_contact_lookups_looked_up_by_fkey'
            columns: ['looked_up_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'author_contact_lookups_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'author_contact_lookups_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'author_contact_lookups_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'author_contact_lookups_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
      campaign_link_scans: {
        Row: {
          id: number
          link_was_active: boolean
          scanned_at: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          link_was_active: boolean
          scanned_at?: string
          slug: string
        }
        Update: {
          id?: never
          link_was_active?: boolean
          scanned_at?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: 'campaign_link_scans_slug_fkey'
            columns: ['slug']
            isOneToOne: false
            referencedRelation: 'campaign_links'
            referencedColumns: ['slug']
          },
        ]
      }
      campaign_links: {
        Row: {
          campaign: string
          content: string
          created_at: string
          created_by: string | null
          destination: string
          is_active: boolean
          medium: Database['public']['Enums']['campaign_medium']
          slug: string
          source: string
        }
        ComputedFields: never
        Insert: {
          campaign: string
          content?: string
          created_at?: string
          created_by?: string | null
          destination?: string
          is_active?: boolean
          medium: Database['public']['Enums']['campaign_medium']
          slug: string
          source: string
        }
        Update: {
          campaign?: string
          content?: string
          created_at?: string
          created_by?: string | null
          destination?: string
          is_active?: boolean
          medium?: Database['public']['Enums']['campaign_medium']
          slug?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: 'campaign_links_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'campaign_links_source_fkey'
            columns: ['source']
            isOneToOne: false
            referencedRelation: 'campaign_sources'
            referencedColumns: ['source']
          },
        ]
      }
      campaign_sources: {
        Row: {
          label: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          label?: string | null
          source: string
        }
        Update: {
          label?: string | null
          source?: string
        }
        Relationships: []
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          hidden: boolean
          id: string
          klash_id: string | null
          report_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          hidden?: boolean
          id?: string
          klash_id?: string | null
          report_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          hidden?: boolean
          id?: string
          klash_id?: string | null
          report_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'comments_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
      communes: {
        Row: {
          cog_year: number
          epci_name: string | null
          epci_siren: string | null
          geom: unknown
          insee_code: string
          name: string
        }
        ComputedFields: never
        Insert: {
          cog_year: number
          epci_name?: string | null
          epci_siren?: string | null
          geom: unknown
          insee_code: string
          name: string
        }
        Update: {
          cog_year?: number
          epci_name?: string | null
          epci_siren?: string | null
          geom?: unknown
          insee_code?: string
          name?: string
        }
        Relationships: []
      }
      confirmations: {
        Row: {
          created_at: string
          klash_id: string | null
          report_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          klash_id?: string | null
          report_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          klash_id?: string | null
          report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'confirmations_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'confirmations_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'confirmations_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'confirmations_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'confirmations_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      install_events: {
        Row: {
          first_campaign: string | null
          first_content: string | null
          first_medium: Database['public']['Enums']['campaign_medium'] | null
          first_source: string
          id: number
          installed_at: string
          last_campaign: string | null
          last_content: string | null
          last_medium: Database['public']['Enums']['campaign_medium'] | null
          last_source: string
          platform: string
        }
        ComputedFields: never
        Insert: {
          first_campaign?: string | null
          first_content?: string | null
          first_medium?: Database['public']['Enums']['campaign_medium'] | null
          first_source?: string
          id?: never
          installed_at?: string
          last_campaign?: string | null
          last_content?: string | null
          last_medium?: Database['public']['Enums']['campaign_medium'] | null
          last_source?: string
          platform: string
        }
        Update: {
          first_campaign?: string | null
          first_content?: string | null
          first_medium?: Database['public']['Enums']['campaign_medium'] | null
          first_source?: string
          id?: never
          installed_at?: string
          last_campaign?: string | null
          last_content?: string | null
          last_medium?: Database['public']['Enums']['campaign_medium'] | null
          last_source?: string
          platform?: string
        }
        Relationships: []
      }
      profile_attributions: {
        Row: {
          first_campaign: string | null
          first_content: string | null
          first_medium: Database['public']['Enums']['campaign_medium'] | null
          first_referrer_host: string | null
          first_seen_at: string
          first_source: string
          last_campaign: string | null
          last_content: string | null
          last_medium: Database['public']['Enums']['campaign_medium'] | null
          last_referrer_host: string | null
          last_source: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          first_campaign?: string | null
          first_content?: string | null
          first_medium?: Database['public']['Enums']['campaign_medium'] | null
          first_referrer_host?: string | null
          first_seen_at: string
          first_source?: string
          last_campaign?: string | null
          last_content?: string | null
          last_medium?: Database['public']['Enums']['campaign_medium'] | null
          last_referrer_host?: string | null
          last_source?: string
          profile_id: string
        }
        Update: {
          first_campaign?: string | null
          first_content?: string | null
          first_medium?: Database['public']['Enums']['campaign_medium'] | null
          first_referrer_host?: string | null
          first_seen_at?: string
          first_source?: string
          last_campaign?: string | null
          last_content?: string | null
          last_medium?: Database['public']['Enums']['campaign_medium'] | null
          last_referrer_host?: string | null
          last_source?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_attributions_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          can_manage_campaigns: boolean
          created_at: string
          display_name: string | null
          id: string
          organization: string | null
          role: Database['public']['Enums']['user_role']
        }
        ComputedFields: never
        Insert: {
          can_manage_campaigns?: boolean
          created_at?: string
          display_name?: string | null
          id: string
          organization?: string | null
          role?: Database['public']['Enums']['user_role']
        }
        Update: {
          can_manage_campaigns?: boolean
          created_at?: string
          display_name?: string | null
          id?: string
          organization?: string | null
          role?: Database['public']['Enums']['user_role']
        }
        Relationships: []
      }
      report_photos: {
        Row: {
          author_id: string
          created_at: string
          height: number | null
          id: string
          report_id: string
          storage_path: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          height?: number | null
          id?: string
          report_id: string
          storage_path: string
          width?: number | null
        }
        Update: {
          author_id?: string
          created_at?: string
          height?: number | null
          id?: string
          report_id?: string
          storage_path?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'report_photos_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_photos_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_photos_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_photos_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_photos_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
      reports: {
        Row: {
          author_id: string
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          location: unknown
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          category: Database['public']['Enums']['report_category']
          category_other?: string | null
          comments_count?: number
          commune_name?: string | null
          confirmations_count?: number
          created_at?: string
          description?: string | null
          duplicate_of?: string | null
          epci_name?: string | null
          epci_siren?: string | null
          id?: string
          importance?: Database['public']['Enums']['report_importance']
          insee_code?: string | null
          location: unknown
          proposed_solution?: string | null
          resolved_at?: string | null
          status?: Database['public']['Enums']['report_status']
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          category?: Database['public']['Enums']['report_category']
          category_other?: string | null
          comments_count?: number
          commune_name?: string | null
          confirmations_count?: number
          created_at?: string
          description?: string | null
          duplicate_of?: string | null
          epci_name?: string | null
          epci_siren?: string | null
          id?: string
          importance?: Database['public']['Enums']['report_importance']
          insee_code?: string | null
          location?: unknown
          proposed_solution?: string | null
          resolved_at?: string | null
          status?: Database['public']['Enums']['report_status']
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'reports_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
      settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      status_changes: {
        Row: {
          changed_by: string
          created_at: string
          from_status: Database['public']['Enums']['report_status']
          id: string
          klash_id: string | null
          note: string | null
          report_id: string
          to_status: Database['public']['Enums']['report_status']
        }
        ComputedFields: never
        Insert: {
          changed_by: string
          created_at?: string
          from_status: Database['public']['Enums']['report_status']
          id?: string
          klash_id?: string | null
          note?: string | null
          report_id: string
          to_status: Database['public']['Enums']['report_status']
        }
        Update: {
          changed_by?: string
          created_at?: string
          from_status?: Database['public']['Enums']['report_status']
          id?: string
          klash_id?: string | null
          note?: string | null
          report_id?: string
          to_status?: Database['public']['Enums']['report_status']
        }
        Relationships: [
          {
            foreignKeyName: 'status_changes_changed_by_fkey'
            columns: ['changed_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'status_changes_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'status_changes_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'status_changes_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'status_changes_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      klash_photos: {
        Row: {
          author_id: string
          created_at: string
          height: number | null
          id: string
          klash_id: string
          storage_path: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          created_at?: string | null
          height?: number | null
          id?: string | null
          klash_id?: string | null
          storage_path?: string | null
          width?: number | null
        }
        Update: {
          author_id?: string | null
          created_at?: string | null
          height?: number | null
          id?: string | null
          klash_id?: string | null
          storage_path?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'report_photos_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_photos_report_id_fkey'
            columns: ['klash_id']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_photos_report_id_fkey'
            columns: ['klash_id']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_photos_report_id_fkey'
            columns: ['klash_id']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_photos_report_id_fkey'
            columns: ['klash_id']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
      klashes: {
        Row: {
          author_id: string
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          location: unknown
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          category?: Database['public']['Enums']['report_category'] | null
          category_other?: string | null
          comments_count?: number | null
          commune_name?: string | null
          confirmations_count?: number | null
          created_at?: string | null
          description?: string | null
          duplicate_of?: string | null
          epci_name?: string | null
          epci_siren?: string | null
          id?: string | null
          importance?: Database['public']['Enums']['report_importance'] | null
          insee_code?: string | null
          location?: unknown
          proposed_solution?: string | null
          resolved_at?: string | null
          status?: Database['public']['Enums']['report_status'] | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          author_id?: string | null
          category?: Database['public']['Enums']['report_category'] | null
          category_other?: string | null
          comments_count?: number | null
          commune_name?: string | null
          confirmations_count?: number | null
          created_at?: string | null
          description?: string | null
          duplicate_of?: string | null
          epci_name?: string | null
          epci_siren?: string | null
          id?: string | null
          importance?: Database['public']['Enums']['report_importance'] | null
          insee_code?: string | null
          location?: unknown
          proposed_solution?: string | null
          resolved_at?: string | null
          status?: Database['public']['Enums']['report_status'] | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'reports_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
      klashes_public: {
        Row: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'reports_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
      reports_public: {
        Row: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'reports_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'klashes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'klashes_public'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_duplicate_of_fkey'
            columns: ['duplicate_of']
            isOneToOne: false
            referencedRelation: 'reports_public'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Functions: {
      campaign_stats: {
        Args: { p_touch?: string }
        Returns: {
          campaign: string
          content: string
          created_at: string
          destination: string
          installs: number
          is_active: boolean
          medium: string
          reports: number
          scans: number
          signups: number
          slug: string
          source: string
        }[]
      }
      can_change_report_status: {
        Args: {
          from_status: Database['public']['Enums']['report_status']
          role: Database['public']['Enums']['user_role']
          to_status: Database['public']['Enums']['report_status']
        }
        Returns: boolean
      }
      change_klash_status: {
        Args: {
          klash_id: string
          note?: string
          to_status: Database['public']['Enums']['report_status']
        }
        Returns: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: '*'
          to: 'reports_public'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      change_report_status: {
        Args: {
          note?: string
          report_id: string
          to_status: Database['public']['Enums']['report_status']
        }
        Returns: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: '*'
          to: 'reports_public'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_campaign_link: {
        Args: {
          p_campaign: string
          p_content?: string
          p_destination?: string
          p_medium: Database['public']['Enums']['campaign_medium']
          p_source: string
        }
        Returns: {
          campaign: string
          content: string
          created_at: string
          created_by: string | null
          destination: string
          is_active: boolean
          medium: Database['public']['Enums']['campaign_medium']
          slug: string
          source: string
        }
        SetofOptions: {
          from: '*'
          to: 'campaign_links'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_campaign_source: {
        Args: { p_label: string }
        Returns: {
          label: string | null
          source: string
        }
        SetofOptions: {
          from: '*'
          to: 'campaign_sources'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_klash: {
        Args: {
          category: Database['public']['Enums']['report_category']
          category_other?: string
          description: string
          importance: Database['public']['Enums']['report_importance']
          lat: number
          lng: number
          proposed_solution?: string
          title: string
        }
        Returns: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: '*'
          to: 'reports_public'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_report: {
        Args: {
          category: Database['public']['Enums']['report_category']
          category_other?: string
          description: string
          importance: Database['public']['Enums']['report_importance']
          lat: number
          lng: number
          proposed_solution?: string
          title: string
        }
        Returns: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: '*'
          to: 'reports_public'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_user_can_manage_campaigns: { Args: Record<PropertyKey, never>; Returns: boolean }
      current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database['public']['Enums']['user_role']
      }
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      find_commune: {
        Args: { point: unknown }
        Returns: {
          epci_name: string
          epci_siren: string
          insee_code: string
          name: string
        }[]
      }
      find_profile_by_email: {
        Args: { email: string }
        Returns: {
          can_manage_campaigns: boolean
          display_name: string
          id: string
          organization: string
          role: Database['public']['Enums']['user_role']
        }[]
      }
      get_klash_author_contact: { Args: { klash_id: string }; Returns: string }
      get_report_author_contact: { Args: { report_id: string }; Returns: string }
      is_campaign_token: { Args: { value: string }; Returns: boolean }
      klashes_in_bbox: {
        Args: { max_lat: number; max_lng: number; min_lat: number; min_lng: number }
        Returns: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'reports_public'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      klashes_nearby: {
        Args: { origin_lat: number; origin_lng: number; radius_m: number }
        Returns: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'reports_public'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      normalize_campaign_token: { Args: { value: string }; Returns: string }
      purge_author_contact_lookups: { Args: Record<PropertyKey, never>; Returns: undefined }
      record_install: {
        Args: { p_first_touch?: Json; p_last_touch?: Json; p_platform: string }
        Returns: undefined
      }
      refresh_report_admin_areas: { Args: Record<PropertyKey, never>; Returns: undefined }
      reports_in_bbox: {
        Args: { max_lat: number; max_lng: number; min_lat: number; min_lng: number }
        Returns: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'reports_public'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reports_nearby: {
        Args: { origin_lat: number; origin_lng: number; radius_m: number }
        Returns: {
          author_display_name: string | null
          author_id: string
          author_organization: string | null
          author_role: Database['public']['Enums']['user_role']
          category: Database['public']['Enums']['report_category']
          category_other: string | null
          comments_count: number
          commune_name: string | null
          confirmations_count: number
          created_at: string
          description: string | null
          duplicate_of: string | null
          epci_name: string | null
          epci_siren: string | null
          id: string
          importance: Database['public']['Enums']['report_importance']
          insee_code: string | null
          lat: number | null
          lng: number | null
          proposed_solution: string | null
          resolved_at: string | null
          status: Database['public']['Enums']['report_status']
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'reports_public'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      resolve_campaign_link: {
        Args: { p_count?: boolean; p_slug: string }
        Returns: {
          campaign: string
          content: string
          destination: string
          medium: Database['public']['Enums']['campaign_medium']
          source: string
        }[]
      }
      sanitize_attribution_token: { Args: { value: Json }; Returns: string }
      sanitize_attribution_touch: {
        Args: { touch: Json }
        Returns: {
          campaign: string
          content: string
          medium: Database['public']['Enums']['campaign_medium']
          referrer_host: string
          source: string
        }[]
      }
    }
    Enums: {
      campaign_medium: 'unspecified' | 'social' | 'email' | 'print' | 'press'
      report_category:
        | 'category_1'
        | 'category_2'
        | 'category_3'
        | 'category_4'
        | 'category_5'
        | 'category_6'
        | 'category_7'
        | 'category_8'
      report_importance: 'low' | 'medium' | 'high'
      report_status: 'new' | 'acknowledged' | 'in_progress' | 'resolved' | 'rejected' | 'duplicate'
      user_role: 'user' | 'moderator' | 'authority' | 'admin'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      campaign_medium: ['unspecified', 'social', 'email', 'print', 'press'],
      report_category: [
        'category_1',
        'category_2',
        'category_3',
        'category_4',
        'category_5',
        'category_6',
        'category_7',
        'category_8',
      ],
      report_importance: ['low', 'medium', 'high'],
      report_status: ['new', 'acknowledged', 'in_progress', 'resolved', 'rejected', 'duplicate'],
      user_role: ['user', 'moderator', 'authority', 'admin'],
    },
  },
} as const
