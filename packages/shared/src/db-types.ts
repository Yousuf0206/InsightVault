export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      account_merge_tokens: {
        Row: {
          anon_user_id: string
          created_at: string
          expires_at: string
          token_hash: string
          used_at: string | null
        }
        Insert: {
          anon_user_id: string
          created_at?: string
          expires_at: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          anon_user_id?: string
          created_at?: string
          expires_at?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: []
      }
      audio_assets: {
        Row: {
          created_at: string
          duration_sec: number
          id: string
          narrator_type: string
          piece_id: string
          storage_path: string
        }
        Insert: {
          created_at?: string
          duration_sec: number
          id?: string
          narrator_type: string
          piece_id: string
          storage_path: string
        }
        Update: {
          created_at?: string
          duration_sec?: number
          id?: string
          narrator_type?: string
          piece_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_assets_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          piece_id: string | null
          read_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          piece_id?: string | null
          read_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          piece_id?: string | null
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cms_notifications_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_items: {
        Row: {
          added_at: string
          collection_id: string
          saved_item_id: string
        }
        Insert: {
          added_at?: string
          collection_id: string
          saved_item_id: string
        }
        Update: {
          added_at?: string
          collection_id?: string
          saved_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_saved_item_id_fkey"
            columns: ["saved_item_id"]
            isOneToOne: false
            referencedRelation: "saved_items"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      content_pieces: {
        Row: {
          ai_assisted: boolean
          application_section: string
          author_id: string | null
          content_updated_at: string
          created_at: string
          current_review_id: string | null
          difficulty: string | null
          est_minutes: number | null
          formats: string[]
          hook: string
          id: string
          one_liner: string
          publish_at: string | null
          published_at: string | null
          search_vector: unknown
          slug: string
          source_author: string | null
          source_title: string | null
          source_type: string
          status: string
          tier: string
          title: string
          updated_at: string
        }
        Insert: {
          ai_assisted?: boolean
          application_section?: string
          author_id?: string | null
          content_updated_at?: string
          created_at?: string
          current_review_id?: string | null
          difficulty?: string | null
          est_minutes?: number | null
          formats?: string[]
          hook?: string
          id?: string
          one_liner?: string
          publish_at?: string | null
          published_at?: string | null
          search_vector?: unknown
          slug: string
          source_author?: string | null
          source_title?: string | null
          source_type?: string
          status?: string
          tier?: string
          title: string
          updated_at?: string
        }
        Update: {
          ai_assisted?: boolean
          application_section?: string
          author_id?: string | null
          content_updated_at?: string
          created_at?: string
          current_review_id?: string | null
          difficulty?: string | null
          est_minutes?: number | null
          formats?: string[]
          hook?: string
          id?: string
          one_liner?: string
          publish_at?: string | null
          published_at?: string | null
          search_vector?: unknown
          slug?: string
          source_author?: string | null
          source_title?: string | null
          source_type?: string
          status?: string
          tier?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_pieces_current_review_fk"
            columns: ["current_review_id"]
            isOneToOne: false
            referencedRelation: "content_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reviews: {
        Row: {
          approved_at: string | null
          checklist: Json
          created_at: string
          id: string
          notes: string | null
          piece_id: string
          piece_updated_at: string
          reviewer_id: string
        }
        Insert: {
          approved_at?: string | null
          checklist?: Json
          created_at?: string
          id?: string
          notes?: string | null
          piece_id: string
          piece_updated_at: string
          reviewer_id: string
        }
        Update: {
          approved_at?: string | null
          checklist?: Json
          created_at?: string
          id?: string
          notes?: string | null
          piece_id?: string
          piece_updated_at?: string
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_reviews_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_sessions: {
        Row: {
          client_completed_at: string | null
          completed_at: string | null
          counted_local_date: string | null
          counts_for_streak: boolean | null
          created_at: string
          fallback_reason: string | null
          id: string
          local_date: string
          minutes_credited: number | null
          piece_id: string
          progress: Json
          session_type: string
          started_at: string | null
          synced_at: string | null
          user_id: string
        }
        Insert: {
          client_completed_at?: string | null
          completed_at?: string | null
          counted_local_date?: string | null
          counts_for_streak?: boolean | null
          created_at?: string
          fallback_reason?: string | null
          id?: string
          local_date: string
          minutes_credited?: number | null
          piece_id: string
          progress?: Json
          session_type: string
          started_at?: string | null
          synced_at?: string | null
          user_id: string
        }
        Update: {
          client_completed_at?: string | null
          completed_at?: string | null
          counted_local_date?: string | null
          counts_for_streak?: boolean | null
          created_at?: string
          fallback_reason?: string | null
          id?: string
          local_date?: string
          minutes_credited?: number | null
          piece_id?: string
          progress?: Json
          session_type?: string
          started_at?: string | null
          synced_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_sessions_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      editors: {
        Row: {
          created_at: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      entitlements: {
        Row: {
          auto_renew: boolean
          billing_issue_at: string | null
          expires_at: string | null
          is_premium: boolean
          last_event_at: string | null
          plan: string | null
          product_id: string | null
          store: string | null
          trial_ends_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          auto_renew?: boolean
          billing_issue_at?: string | null
          expires_at?: string | null
          is_premium?: boolean
          last_event_at?: string | null
          plan?: string | null
          product_id?: string | null
          store?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_renew?: boolean
          billing_issue_at?: string | null
          expires_at?: string | null
          is_premium?: boolean
          last_event_at?: string | null
          plan?: string | null
          product_id?: string | null
          store?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      flashcard_points: {
        Row: {
          back: string
          front: string
          id: string
          piece_id: string
          position: number
        }
        Insert: {
          back: string
          front: string
          id?: string
          piece_id: string
          position: number
        }
        Update: {
          back?: string
          front?: string
          id?: string
          piece_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "flashcard_points_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          id: number
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          id: number
          name: string
          slug: string
          sort_order: number
        }
        Update: {
          id?: number
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      idea_cards: {
        Row: {
          body: string
          id: string
          piece_id: string
          position: number
          title: string
          word_count: number | null
        }
        Insert: {
          body: string
          id?: string
          piece_id: string
          position: number
          title: string
          word_count?: number | null
        }
        Update: {
          body?: string
          id?: string
          piece_id?: string
          position?: number
          title?: string
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "idea_cards_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      key_insights: {
        Row: {
          body: string
          heading: string
          id: string
          piece_id: string
          position: number
        }
        Insert: {
          body: string
          heading: string
          id?: string
          piece_id: string
          position: number
        }
        Update: {
          body?: string
          heading?: string
          id?: string
          piece_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "key_insights_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_log: {
        Row: {
          dedupe_key: string | null
          device_ids: string[]
          id: string
          local_date: string
          sent_at: string
          type: string
          user_id: string
        }
        Insert: {
          dedupe_key?: string | null
          device_ids?: string[]
          id?: string
          local_date: string
          sent_at?: string
          type: string
          user_id: string
        }
        Update: {
          dedupe_key?: string | null
          device_ids?: string[]
          id?: string
          local_date?: string
          sent_at?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notification_prefs: {
        Row: {
          daily_enabled: boolean
          streak_enabled: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          daily_enabled?: boolean
          streak_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          daily_enabled?: boolean
          streak_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      piece_goals: {
        Row: {
          goal_id: number
          is_primary: boolean
          piece_id: string
        }
        Insert: {
          goal_id: number
          is_primary?: boolean
          piece_id: string
        }
        Update: {
          goal_id?: number
          is_primary?: boolean
          piece_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_goals_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piece_goals_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      piece_topics: {
        Row: {
          piece_id: string
          topic: string
        }
        Insert: {
          piece_id: string
          topic: string
        }
        Update: {
          piece_id?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_topics_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      piece_views: {
        Row: {
          audio_position_sec: number | null
          completed_at: string | null
          first_seen_at: string
          piece_id: string
          user_id: string
        }
        Insert: {
          audio_position_sec?: number | null
          completed_at?: string | null
          first_seen_at?: string
          piece_id: string
          user_id: string
        }
        Update: {
          audio_position_sec?: number | null
          completed_at?: string | null
          first_seen_at?: string
          piece_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_views_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piece_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profile_goals: {
        Row: {
          goal_id: number
          user_id: string
        }
        Insert: {
          goal_id: number
          user_id: string
        }
        Update: {
          goal_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_goals_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_goals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          analytics_opt_out: boolean
          created_at: string
          daily_minutes: number | null
          first_session_completed_at: string | null
          format: string | null
          onboarding_completed_at: string | null
          reminder_time: string | null
          timezone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          analytics_opt_out?: boolean
          created_at?: string
          daily_minutes?: number | null
          first_session_completed_at?: string | null
          format?: string | null
          onboarding_completed_at?: string | null
          reminder_time?: string | null
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          analytics_opt_out?: boolean
          created_at?: string
          daily_minutes?: number | null
          first_session_completed_at?: string | null
          format?: string | null
          onboarding_completed_at?: string | null
          reminder_time?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          disabled_at: string | null
          expo_push_token: string
          id: string
          last_seen_at: string
          platform: string
          user_id: string
        }
        Insert: {
          disabled_at?: string | null
          expo_push_token: string
          id?: string
          last_seen_at?: string
          platform: string
          user_id: string
        }
        Update: {
          disabled_at?: string | null
          expo_push_token?: string
          id?: string
          last_seen_at?: string
          platform?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      quiz_answers: {
        Row: {
          answered_at: string
          chosen_index: number
          id: string
          is_correct: boolean
          question_id: string
          user_id: string
        }
        Insert: {
          answered_at?: string
          chosen_index: number
          id?: string
          is_correct: boolean
          question_id: string
          user_id: string
        }
        Update: {
          answered_at?: string
          chosen_index?: number
          id?: string
          is_correct?: boolean
          question_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          correct_index: number
          explanation: string
          id: string
          options: Json
          piece_id: string
          position: number
          prompt: string
        }
        Insert: {
          correct_index: number
          explanation: string
          id?: string
          options: Json
          piece_id: string
          position: number
          prompt: string
        }
        Update: {
          correct_index?: number
          explanation?: string
          id?: string
          options?: Json
          piece_id?: string
          position?: number
          prompt?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      revenuecat_events: {
        Row: {
          event_at: string | null
          id: string
          outcome: string
          payload: Json
          received_at: string
          type: string
          user_id: string | null
        }
        Insert: {
          event_at?: string | null
          id: string
          outcome: string
          payload: Json
          received_at?: string
          type: string
          user_id?: string | null
        }
        Update: {
          event_at?: string | null
          id?: string
          outcome?: string
          payload?: Json
          received_at?: string
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      saved_items: {
        Row: {
          created_at: string
          id: string
          item_id: string
          item_type: string
          piece_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          item_type: string
          piece_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          item_type?: string
          piece_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_items_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      streak_excused_days: {
        Row: {
          local_date: string
          user_id: string
        }
        Insert: {
          local_date: string
          user_id: string
        }
        Update: {
          local_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "streak_excused_days_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      streak_freeze_log: {
        Row: {
          created_at: string
          freezes_remaining: number
          local_date: string
          sent_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          freezes_remaining: number
          local_date: string
          sent_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          freezes_remaining?: number
          local_date?: string
          sent_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "streak_freeze_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      streaks: {
        Row: {
          current: number
          days_since_last_freeze_earned: number
          freezes_available: number
          last_counted_local_date: string | null
          longest: number
          updated_at: string
          user_id: string
        }
        Insert: {
          current?: number
          days_since_last_freeze_earned?: number
          freezes_available?: number
          last_counted_local_date?: string | null
          longest?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          current?: number
          days_since_last_freeze_earned?: number
          freezes_available?: number
          last_counted_local_date?: string | null
          longest?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "streaks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ack_freeze_events: { Args: { p_events: Json }; Returns: number }
      analytics_opted_out: { Args: { p_user_ids: string[] }; Returns: string[] }
      apply_revenuecat_event: { Args: { p_event: Json }; Returns: Json }
      audio_object_piece: { Args: { p_name: string }; Returns: string }
      can_play_audio: {
        Args: { p_piece_id: string; p_user_id: string }
        Returns: boolean
      }
      can_play_audio_object: { Args: { p_name: string }; Returns: boolean }
      can_publish: { Args: { p_piece_id: string }; Returns: boolean }
      can_read_piece: {
        Args: { p_piece_id: string; p_user_id: string }
        Returns: boolean
      }
      claim_merge: { Args: { p_token: string }; Returns: Json }
      complete_session: {
        Args: { p_client_completed_at?: string; p_session_id: string }
        Returns: Json
      }
      compute_streak: {
        Args: { p_today: string; p_user_id: string }
        Returns: {
          current_streak: number
          freeze_days: string[]
          freezes: number
          last_counted: string
          longest_streak: number
        }[]
      }
      content_search_vector: { Args: { p_piece_id: string }; Returns: unknown }
      create_collection: { Args: { p_name: string }; Returns: Json }
      create_merge_token: { Args: never; Returns: string }
      disable_push_tokens: { Args: { p_tokens: string[] }; Returns: number }
      discover_pieces: { Args: never; Returns: Json }
      editor_role: { Args: never; Returns: string }
      get_audio: { Args: { p_piece_id: string }; Returns: Json }
      get_notification_settings: { Args: never; Returns: Json }
      get_piece_payload: { Args: { p_piece_id: string }; Returns: Json }
      get_progress: { Args: never; Returns: Json }
      get_reader_piece: { Args: { p_piece_id: string }; Returns: Json }
      get_stash: { Args: never; Returns: Json }
      get_today_session: { Args: never; Returns: Json }
      has_editor_role: { Args: { roles: string[] }; Returns: boolean }
      has_premium: { Args: { p_user_id: string }; Returns: boolean }
      is_editor: { Args: never; Returns: boolean }
      log_notification: {
        Args: {
          p_device_ids: string[]
          p_key: string
          p_local_date: string
          p_type: string
          p_user: string
        }
        Returns: boolean
      }
      merge_users: { Args: { p_from: string; p_to: string }; Returns: Json }
      notification_candidates: { Args: { p_now: string }; Returns: Json }
      pending_freeze_events: { Args: { p_limit?: number }; Returns: Json }
      piece_card: {
        Args: { p_piece_id: string; p_user_id: string }
        Returns: Json
      }
      piece_sections: { Args: { p_piece_id: string }; Returns: Json }
      publish_due_pieces: { Args: never; Returns: number }
      publish_errors: {
        Args: { p_include_review?: boolean; p_piece_id: string }
        Returns: {
          message: string
          path: string
        }[]
      }
      rc_plan: { Args: { p_product: string }; Returns: string }
      rc_resolve_user: { Args: { p_ids: string[] }; Returns: string }
      rc_store: { Args: { p_store: string }; Returns: string }
      reader_piece: { Args: { p_piece_id: string }; Returns: Json }
      recommend_piece: {
        Args: { p_user_id: string }
        Returns: {
          fallback_reason: string
          piece_id: string
          session_type: string
        }[]
      }
      record_first_session: {
        Args: {
          p_completed_at: string
          p_piece_slug: string
          p_session_type: string
        }
        Returns: Json
      }
      refresh_streak: {
        Args: { p_user_id: string }
        Returns: {
          current: number
          days_since_last_freeze_earned: number
          freezes_available: number
          last_counted_local_date: string | null
          longest: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "streaks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_push_device: {
        Args: { p_platform: string; p_token: string }
        Returns: string
      }
      review_checklist_complete: {
        Args: { ai_assisted: boolean; checklist: Json }
        Returns: boolean
      }
      run_streak_rollover: { Args: never; Returns: number }
      purge_inactive_anonymous_users: {
        Args: { p_limit?: number; p_months?: number }
        Returns: number
      }
      save_audio_position: {
        Args: { p_piece_id: string; p_position_sec: number }
        Returns: Json
      }
      save_piece: { Args: { p: Json; p_piece_id: string }; Returns: string }
      schedule_send_notifications: { Args: never; Returns: undefined }
      schedule_streak_rollover: { Args: never; Returns: undefined }
      search_content: {
        Args: { p_goal?: string; p_limit?: number; p_query: string }
        Returns: Json
      }
      set_analytics_enabled: { Args: { p_enabled: boolean }; Returns: boolean }
      set_notification_settings: {
        Args: {
          p_daily_enabled: boolean
          p_reminder_time: string
          p_streak_enabled: boolean
        }
        Returns: Json
      }
      stash_limits: { Args: { p_user_id: string }; Returns: Json }
      submit_review: {
        Args: {
          p_approve: boolean
          p_checklist: Json
          p_expected_version: string
          p_notes?: string
          p_piece_id: string
        }
        Returns: string
      }
      suggested_reminder_time: { Args: { p_user: string }; Returns: string }
      toggle_save: {
        Args: { p_item_id: string; p_item_type: string }
        Returns: Json
      }
      unregister_push_device: { Args: { p_token: string }; Returns: undefined }
      update_session_progress: {
        Args: { p_position: Json; p_session_id: string }
        Returns: Json
      }
      update_timezone: { Args: { p_timezone: string }; Returns: Json }
      user_has_editor_role: {
        Args: { p_user_id: string; roles: string[] }
        Returns: boolean
      }
      write_idea_cards: {
        Args: { p_cards: Json; p_piece_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const

