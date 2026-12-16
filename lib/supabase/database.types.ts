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
      artworks: {
        Row: {
          created_at: string;
          for_sale: boolean;
          height_cm: number | null;
          id: string;
          image_height: number | null;
          image_path: string;
          image_url: string;
          image_width: number | null;
          medium: string | null;
          owner_id: string;
          palette: string[];
          price: number | null;
          story: string | null;
          tags: string[];
          thumb_path: string | null;
          thumb_url: string | null;
          title: string | null;
          updated_at: string;
          width_cm: number | null;
          year: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          for_sale?: boolean;
          height_cm?: number | null;
          id?: string;
          image_height?: number | null;
          image_path: string;
          image_url: string;
          image_width?: number | null;
          medium?: string | null;
          owner_id?: string;
          palette?: string[];
          price?: number | null;
          story?: string | null;
          tags?: string[];
          thumb_path?: string | null;
          thumb_url?: string | null;
          title?: string | null;
          updated_at?: string;
          width_cm?: number | null;
          year?: number | null;
        };
        Update: {
          created_at?: string;
          for_sale?: boolean;
          height_cm?: number | null;
          id?: string;
          image_height?: number | null;
          image_path?: string;
          image_url?: string;
          image_width?: number | null;
          medium?: string | null;
          owner_id?: string;
          palette?: string[];
          price?: number | null;
          story?: string | null;
          tags?: string[];
          thumb_path?: string | null;
          thumb_url?: string | null;
          title?: string | null;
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
      museums: {
        Row: {
          created_at: string;
          id: string;
          is_published: boolean;
          name: string;
          onboarding_step: number;
          owner_id: string;
          room_style: Database["public"]["Enums"]["room_style"];
          slug: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_published?: boolean;
          name: string;
          onboarding_step?: number;
          owner_id?: string;
          room_style?: Database["public"]["Enums"]["room_style"];
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_published?: boolean;
          name?: string;
          onboarding_step?: number;
          owner_id?: string;
          room_style?: Database["public"]["Enums"]["room_style"];
          slug?: string;
          updated_at?: string;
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
      placements: {
        Row: {
          artwork_id: string;
          id: string;
          order_index: number;
          room_id: string;
          wall_slot: number;
        };
        ComputedFields: never;
        Insert: {
          artwork_id: string;
          id?: string;
          order_index?: number;
          room_id: string;
          wall_slot: number;
        };
        Update: {
          artwork_id?: string;
          id?: string;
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
          plan: Database["public"]["Enums"]["plan_tier"];
          requested_plan: Database["public"]["Enums"]["plan_tier"] | null;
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
          plan?: Database["public"]["Enums"]["plan_tier"];
          requested_plan?: Database["public"]["Enums"]["plan_tier"] | null;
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
          plan?: Database["public"]["Enums"]["plan_tier"];
          requested_plan?: Database["public"]["Enums"]["plan_tier"] | null;
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [];
      };
      rooms: {
        Row: {
          created_at: string;
          id: string;
          museum_id: string;
          name: string;
          order_index: number;
          style: Database["public"]["Enums"]["room_style"] | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          museum_id: string;
          name: string;
          order_index?: number;
          style?: Database["public"]["Enums"]["room_style"] | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          museum_id?: string;
          name?: string;
          order_index?: number;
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
      is_hex_palette: { Args: { colors: string[] }; Returns: boolean };
      is_reserved_slug: { Args: { candidate: string }; Returns: boolean };
      museum_is_public: { Args: { museum: string }; Returns: boolean };
      owns_museum: { Args: { museum: string }; Returns: boolean };
      plan_limit: { Args: { kind: string; tier: Database["public"]["Enums"]["plan_tier"] }; Returns: number };
      profile_is_public: { Args: { profile: string }; Returns: boolean };
      reorder_rooms: { Args: { p_rooms: string[] }; Returns: undefined };
      room_museum: { Args: { room: string }; Returns: string };
      save_room_layout: {
        Args: { p_layout: Json; p_room: string };
        Returns: {
          artwork_id: string;
          id: string;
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
      slug_available: { Args: { candidate: string }; Returns: boolean };
    };
    Enums: {
      plan_tier: "resident" | "curator" | "patron";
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
      plan_tier: ["resident", "curator", "patron"],
      room_style: ["classic_wood", "white_cube", "stone_hall", "dark_gallery"],
    },
  },
} as const;
