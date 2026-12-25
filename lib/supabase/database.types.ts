export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: { Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }; Returns: Json };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      admires: {
        Row: {
          artwork_id: string;
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          artwork_id: string;
          created_at?: string;
          user_id?: string;
        };
        Update: {
          artwork_id?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admires_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admires_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      artworks: {
        Row: {
          admire_count: number;
          audio_path: string | null;
          audio_seconds: number | null;
          audio_url: string | null;
          created_at: string;
          for_sale: boolean;
          height_cm: number | null;
          id: string;
          image_height: number | null;
          image_path: string;
          image_url: string;
          image_width: number | null;
          is_hidden: boolean;
          medium: string | null;
          owner_id: string;
          palette: string[];
          price: number | null;
          sold_at: string | null;
          story: string | null;
          tags: string[];
          thumb_path: string | null;
          thumb_url: string | null;
          title: string | null;
          transcript: string | null;
          updated_at: string;
          width_cm: number | null;
          year: number | null;
        };
        ComputedFields: never;
        Insert: {
          admire_count?: number;
          audio_path?: string | null;
          audio_seconds?: number | null;
          audio_url?: string | null;
          created_at?: string;
          for_sale?: boolean;
          height_cm?: number | null;
          id?: string;
          image_height?: number | null;
          image_path: string;
          image_url: string;
          image_width?: number | null;
          is_hidden?: boolean;
          medium?: string | null;
          owner_id?: string;
          palette?: string[];
          price?: number | null;
          sold_at?: string | null;
          story?: string | null;
          tags?: string[];
          thumb_path?: string | null;
          thumb_url?: string | null;
          title?: string | null;
          transcript?: string | null;
          updated_at?: string;
          width_cm?: number | null;
          year?: number | null;
        };
        Update: {
          admire_count?: number;
          audio_path?: string | null;
          audio_seconds?: number | null;
          audio_url?: string | null;
          created_at?: string;
          for_sale?: boolean;
          height_cm?: number | null;
          id?: string;
          image_height?: number | null;
          image_path?: string;
          image_url?: string;
          image_width?: number | null;
          is_hidden?: boolean;
          medium?: string | null;
          owner_id?: string;
          palette?: string[];
          price?: number | null;
          sold_at?: string | null;
          story?: string | null;
          tags?: string[];
          thumb_path?: string | null;
          thumb_url?: string | null;
          title?: string | null;
          transcript?: string | null;
          updated_at?: string;
          width_cm?: number | null;
          year?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "artworks_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      contact_messages: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          message: string;
          name: string;
          status: Database["public"]["Enums"]["enquiry_status"];
          topic: Database["public"]["Enums"]["contact_topic"];
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          id?: string;
          message: string;
          name: string;
          status?: Database["public"]["Enums"]["enquiry_status"];
          topic?: Database["public"]["Enums"]["contact_topic"];
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          message?: string;
          name?: string;
          status?: Database["public"]["Enums"]["enquiry_status"];
          topic?: Database["public"]["Enums"]["contact_topic"];
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "contact_messages_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      enquiries: {
        Row: {
          artwork_id: string | null;
          artwork_title: string | null;
          created_at: string;
          email: string;
          id: string;
          message: string;
          museum_id: string;
          name: string;
          status: Database["public"]["Enums"]["enquiry_status"];
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          artwork_id?: string | null;
          artwork_title?: string | null;
          created_at?: string;
          email: string;
          id?: string;
          message: string;
          museum_id: string;
          name: string;
          status?: Database["public"]["Enums"]["enquiry_status"];
          user_id?: string | null;
        };
        Update: {
          artwork_id?: string | null;
          artwork_title?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          message?: string;
          museum_id?: string;
          name?: string;
          status?: Database["public"]["Enums"]["enquiry_status"];
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "enquiries_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enquiries_museum_id_fkey";
            columns: ["museum_id"];
            isOneToOne: false;
            referencedRelation: "museums";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enquiries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      follows: {
        Row: {
          artist_id: string;
          created_at: string;
          follower_id: string;
        };
        ComputedFields: never;
        Insert: {
          artist_id: string;
          created_at?: string;
          follower_id?: string;
        };
        Update: {
          artist_id?: string;
          created_at?: string;
          follower_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "follows_artist_id_fkey";
            columns: ["artist_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "follows_follower_id_fkey";
            columns: ["follower_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      guest_events: {
        Row: {
          action: string;
          created_at: string;
          who: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          who: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          who?: string;
        };
        Relationships: [];
      };
      guestbook_entries: {
        Row: {
          body: string;
          created_at: string;
          guest_name: string | null;
          id: string;
          is_hidden: boolean;
          is_pending: boolean;
          museum_id: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          guest_name?: string | null;
          id?: string;
          is_hidden?: boolean;
          is_pending?: boolean;
          museum_id: string;
          user_id?: string | null;
        };
        Update: {
          body?: string;
          created_at?: string;
          guest_name?: string | null;
          id?: string;
          is_hidden?: boolean;
          is_pending?: boolean;
          museum_id?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "guestbook_entries_museum_id_fkey";
            columns: ["museum_id"];
            isOneToOne: false;
            referencedRelation: "museums";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "guestbook_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      museum_addresses: {
        Row: {
          left_at: string;
          museum_id: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          left_at?: string;
          museum_id: string;
          slug: string;
        };
        Update: {
          left_at?: string;
          museum_id?: string;
          slug?: string;
        };
        Relationships: [
          {
            foreignKeyName: "museum_addresses_museum_id_fkey";
            columns: ["museum_id"];
            isOneToOne: false;
            referencedRelation: "museums";
            referencedColumns: ["id"];
          },
        ];
      };
      museum_stays: {
        Row: {
          artwork_id: string | null;
          museum_id: string;
          room_id: string | null;
          seconds: number;
          visit_day: string;
          visitor_hash: string;
        };
        ComputedFields: never;
        Insert: {
          artwork_id?: string | null;
          museum_id: string;
          room_id?: string | null;
          seconds: number;
          visit_day: string;
          visitor_hash: string;
        };
        Update: {
          artwork_id?: string | null;
          museum_id?: string;
          room_id?: string | null;
          seconds?: number;
          visit_day?: string;
          visitor_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "museum_stays_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "museum_stays_museum_id_fkey";
            columns: ["museum_id"];
            isOneToOne: false;
            referencedRelation: "museums";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "museum_stays_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      museum_visits: {
        Row: {
          id: number;
          last_room: string | null;
          museum_id: string;
          reached_end: boolean;
          seconds: number;
          visit_day: string;
          visited_at: string;
          visitor_hash: string;
          went_in: boolean;
        };
        ComputedFields: never;
        Insert: {
          id?: never;
          last_room?: string | null;
          museum_id: string;
          reached_end?: boolean;
          seconds?: number;
          visit_day?: string;
          visited_at?: string;
          visitor_hash: string;
          went_in?: boolean;
        };
        Update: {
          id?: never;
          last_room?: string | null;
          museum_id?: string;
          reached_end?: boolean;
          seconds?: number;
          visit_day?: string;
          visited_at?: string;
          visitor_hash?: string;
          went_in?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "museum_visits_last_room_fkey";
            columns: ["last_room"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "museum_visits_museum_id_fkey";
            columns: ["museum_id"];
            isOneToOne: false;
            referencedRelation: "museums";
            referencedColumns: ["id"];
          },
        ];
      };
      museums: {
        Row: {
          created_at: string;
          currency: string;
          follower_count: number;
          guest_signatures: boolean;
          id: string;
          is_hidden: boolean;
          is_listed: boolean;
          is_published: boolean;
          name: string;
          onboarding_step: number;
          owner_id: string;
          room_style: Database["public"]["Enums"]["room_style"];
          slug: string;
          units: string;
          updated_at: string;
          visit_count: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency?: string;
          follower_count?: number;
          guest_signatures?: boolean;
          id?: string;
          is_hidden?: boolean;
          is_listed?: boolean;
          is_published?: boolean;
          name: string;
          onboarding_step?: number;
          owner_id?: string;
          room_style?: Database["public"]["Enums"]["room_style"];
          slug: string;
          units?: string;
          updated_at?: string;
          visit_count?: number;
        };
        Update: {
          created_at?: string;
          currency?: string;
          follower_count?: number;
          guest_signatures?: boolean;
          id?: string;
          is_hidden?: boolean;
          is_listed?: boolean;
          is_published?: boolean;
          name?: string;
          onboarding_step?: number;
          owner_id?: string;
          room_style?: Database["public"]["Enums"]["room_style"];
          slug?: string;
          units?: string;
          updated_at?: string;
          visit_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "museums_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          actor_id: string | null;
          bucket: string | null;
          count: number;
          created_at: string;
          id: string;
          read_at: string | null;
          target_id: string | null;
          type: Database["public"]["Enums"]["notification_type"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          bucket?: string | null;
          count?: number;
          created_at?: string;
          id?: string;
          read_at?: string | null;
          target_id?: string | null;
          type: Database["public"]["Enums"]["notification_type"];
          user_id: string;
        };
        Update: {
          actor_id?: string | null;
          bucket?: string | null;
          count?: number;
          created_at?: string;
          id?: string;
          read_at?: string | null;
          target_id?: string | null;
          type?: Database["public"]["Enums"]["notification_type"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      placements: {
        Row: {
          artwork_id: string;
          id: string;
          note: string | null;
          order_index: number;
          room_id: string;
          wall_slot: number;
        };
        ComputedFields: never;
        Insert: {
          artwork_id: string;
          id?: string;
          note?: string | null;
          order_index?: number;
          room_id: string;
          wall_slot: number;
        };
        Update: {
          artwork_id?: string;
          id?: string;
          note?: string | null;
          order_index?: number;
          room_id?: string;
          wall_slot?: number;
        };
        Relationships: [
          {
            foreignKeyName: "placements_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "placements_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          bio: string | null;
          contact_email: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          is_admin: boolean;
          plan: Database["public"]["Enums"]["plan_tier"];
          requested_plan: Database["public"]["Enums"]["plan_tier"] | null;
          role: Database["public"]["Enums"]["member_role"];
          updated_at: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          bio?: string | null;
          contact_email?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          is_admin?: boolean;
          plan?: Database["public"]["Enums"]["plan_tier"];
          requested_plan?: Database["public"]["Enums"]["plan_tier"] | null;
          role?: Database["public"]["Enums"]["member_role"];
          updated_at?: string;
          website?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          bio?: string | null;
          contact_email?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          is_admin?: boolean;
          plan?: Database["public"]["Enums"]["plan_tier"];
          requested_plan?: Database["public"]["Enums"]["plan_tier"] | null;
          role?: Database["public"]["Enums"]["member_role"];
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [];
      };
      rate_limit_events: {
        Row: {
          action: string;
          created_at: string;
          scope: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          scope?: string | null;
          user_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          scope?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rate_limit_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          created_at: string;
          id: string;
          reason: string;
          reporter_id: string;
          resolution: Database["public"]["Enums"]["report_resolution"] | null;
          resolved_at: string | null;
          resolved_by: string | null;
          status: Database["public"]["Enums"]["report_status"];
          target_id: string;
          target_type: Database["public"]["Enums"]["report_target"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          reason: string;
          reporter_id?: string;
          resolution?: Database["public"]["Enums"]["report_resolution"] | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          target_id: string;
          target_type: Database["public"]["Enums"]["report_target"];
        };
        Update: {
          created_at?: string;
          id?: string;
          reason?: string;
          reporter_id?: string;
          resolution?: Database["public"]["Enums"]["report_resolution"] | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          target_id?: string;
          target_type?: Database["public"]["Enums"]["report_target"];
        };
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      rooms: {
        Row: {
          closes_on: string | null;
          created_at: string;
          first_hung_at: string | null;
          id: string;
          intro: string | null;
          keep_after: boolean;
          museum_id: string;
          name: string;
          opens_on: string | null;
          order_index: number;
          size: Database["public"]["Enums"]["room_size"];
          style: Database["public"]["Enums"]["room_style"] | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          closes_on?: string | null;
          created_at?: string;
          first_hung_at?: string | null;
          id?: string;
          intro?: string | null;
          keep_after?: boolean;
          museum_id: string;
          name: string;
          opens_on?: string | null;
          order_index?: number;
          size?: Database["public"]["Enums"]["room_size"];
          style?: Database["public"]["Enums"]["room_style"] | null;
          updated_at?: string;
        };
        Update: {
          closes_on?: string | null;
          created_at?: string;
          first_hung_at?: string | null;
          id?: string;
          intro?: string | null;
          keep_after?: boolean;
          museum_id?: string;
          name?: string;
          opens_on?: string | null;
          order_index?: number;
          size?: Database["public"]["Enums"]["room_size"];
          style?: Database["public"]["Enums"]["room_style"] | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_museum_id_fkey";
            columns: ["museum_id"];
            isOneToOne: false;
            referencedRelation: "museums";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      artwork_is_public: { Args: { artwork: string }; Returns: boolean };
      count_guest: { Args: { p_action: string; p_allowed: number; p_who: string[] }; Returns: undefined };
      current_address: { Args: { old_slug: string }; Returns: string };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_hex_palette: { Args: { colors: string[] }; Returns: boolean };
      is_reserved_slug: { Args: { candidate: string }; Returns: boolean };
      member_cards: {
        Args: { ids: string[] };
        Returns: {
          avatar_url: string;
          display_name: string;
          id: string;
        }[];
      };
      moderate: {
        Args: { p_action: string; p_target: Database["public"]["Enums"]["report_target"]; p_target_id: string };
        Returns: number;
      };
      museum_is_public: { Args: { museum: string }; Returns: boolean };
      now_showing: {
        Args: { p_limit?: number; p_offset?: number };
        Returns: {
          artist: string;
          closes_on: string;
          cover_url: string;
          exhibition: string;
          followers: number;
          hung_at: string;
          name: string;
          rooms: number;
          slug: string;
          total: number;
          works: number;
        }[];
      };
      owns_artwork: { Args: { artwork: string }; Returns: boolean };
      owns_museum: { Args: { museum: string }; Returns: boolean };
      plan_limit: { Args: { kind: string; tier: Database["public"]["Enums"]["plan_tier"] }; Returns: number };
      profile_is_public: { Args: { profile: string }; Returns: boolean };
      record_stay: {
        Args: {
          p_last_room: string;
          p_museum: string;
          p_pieces: Json;
          p_reached_end: boolean;
          p_rooms: Json;
          p_seconds: number;
          p_visitor: string;
        };
        Returns: undefined;
      };
      record_visit: { Args: { p_museum: string; p_visitor: string }; Returns: undefined };
      refund_ai_allowance: { Args: { p_action: string; p_user: string }; Returns: undefined };
      reorder_rooms: { Args: { p_rooms: string[] }; Returns: undefined };
      report_queue: {
        Args: { p_limit?: number; p_status: Database["public"]["Enums"]["report_status"] };
        Returns: {
          author_name: string;
          excerpt: string;
          exists_still: boolean;
          first_at: string;
          image_url: string;
          is_hidden: boolean;
          last_at: string;
          museum_name: string;
          museum_slug: string;
          owner_name: string;
          reasons: string[];
          reports: number;
          resolution: Database["public"]["Enums"]["report_resolution"];
          resolved_at: string;
          target_id: string;
          target_type: Database["public"]["Enums"]["report_target"];
          title: string;
        }[];
      };
      room_is_walkable: { Args: { room: string }; Returns: boolean };
      room_museum: { Args: { room: string }; Returns: string };
      room_places: { Args: { size: Database["public"]["Enums"]["room_size"] }; Returns: number };
      save_room_layout: {
        Args: { p_layout: Json; p_room: string; p_size?: Database["public"]["Enums"]["room_size"] };
        Returns: {
          artwork_id: string;
          id: string;
          note: string | null;
          order_index: number;
          room_id: string;
          wall_slot: number;
        }[];
        SetofOptions: {
          from: "*";
          to: "placements";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      send_contact: {
        Args: {
          p_email: string;
          p_message: string;
          p_name: string;
          p_topic: Database["public"]["Enums"]["contact_topic"];
          p_user: string;
          p_who: string[];
        };
        Returns: undefined;
      };
      send_enquiry: {
        Args: {
          p_artwork: string;
          p_email: string;
          p_message: string;
          p_museum: string;
          p_name: string;
          p_user: string;
          p_who: string[];
        };
        Returns: undefined;
      };
      sign_as_guest: {
        Args: { p_body: string; p_museum: string; p_name: string; p_who: string[] };
        Returns: undefined;
      };
      slug_available: { Args: { candidate: string }; Returns: boolean };
      studio_week_stats: { Args: Record<PropertyKey, never>; Returns: Json };
      take_ai_allowance: { Args: { p_action: string; p_scope?: string }; Returns: number };
      visitor_report: { Args: { p_days: number }; Returns: Json };
    };
    Enums: {
      contact_topic: "museum" | "plan" | "trouble" | "rights" | "press" | "other";
      enquiry_status: "new" | "read" | "answered" | "archived";
      member_role: "artist" | "collector";
      notification_type: "new_follower" | "new_admire" | "new_guestbook" | "new_room" | "new_enquiry";
      plan_tier: "resident" | "curator" | "patron";
      report_resolution: "hidden" | "dismissed";
      report_status: "open" | "resolved";
      report_target: "artwork" | "guestbook" | "museum";
      room_size: "cabinet" | "gallery" | "hall";
      room_style: "classic_wood" | "white_cube" | "stone_hall" | "dark_gallery";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      contact_topic: ["museum", "plan", "trouble", "rights", "press", "other"],
      enquiry_status: ["new", "read", "answered", "archived"],
      member_role: ["artist", "collector"],
      notification_type: ["new_follower", "new_admire", "new_guestbook", "new_room", "new_enquiry"],
      plan_tier: ["resident", "curator", "patron"],
      report_resolution: ["hidden", "dismissed"],
      report_status: ["open", "resolved"],
      report_target: ["artwork", "guestbook", "museum"],
      room_size: ["cabinet", "gallery", "hall"],
      room_style: ["classic_wood", "white_cube", "stone_hall", "dark_gallery"],
    },
  },
} as const;
