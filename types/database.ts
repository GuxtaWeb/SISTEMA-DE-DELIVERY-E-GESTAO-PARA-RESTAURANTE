
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "business_hours": {
                  Row: {
                    "closes_at": string,"created_at": string,"id": string,"opens_at": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "closes_at": string,"created_at"?: string,"id"?: string,"opens_at": string,"weekday": number
                  }
                  Update: {
                    "closes_at"?: string,"created_at"?: string,"id"?: string,"opens_at"?: string,"weekday"?: number
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"is_active": boolean,"name": string,"scene": Database["public"]['Enums']["scene_id"],"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"id"?: string,"is_active"?: boolean,"name": string,"scene": Database["public"]['Enums']["scene_id"],"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"scene"?: Database["public"]['Enums']["scene_id"],"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"combo_items": {
                  Row: {
                    "combo_id": string,"created_at": string,"product_id": string,"quantity": number,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "combo_id": string,"created_at"?: string,"product_id": string,"quantity": number,"sort_order"?: number
                  }
                  Update: {
                    "combo_id"?: string,"created_at"?: string,"product_id"?: string,"quantity"?: number,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "combo_items_combo_id_fkey"
      columns: ["combo_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "combo_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"delivery_zones": {
                  Row: {
                    "cep_ranges": NonNullable<Json>,"created_at": string,"eta_minutes": number | null,"fee_cents": number | null,"id": string,"is_active": boolean,"min_order_cents": number | null,"name": string,"neighborhoods": (string)[],"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cep_ranges"?: NonNullable<Json>,"created_at"?: string,"eta_minutes"?: number | null,"fee_cents"?: number | null,"id"?: string,"is_active"?: boolean,"min_order_cents"?: number | null,"name": string,"neighborhoods"?: (string)[],"sort_order"?: number
                  }
                  Update: {
                    "cep_ranges"?: NonNullable<Json>,"created_at"?: string,"eta_minutes"?: number | null,"fee_cents"?: number | null,"id"?: string,"is_active"?: boolean,"min_order_cents"?: number | null,"name"?: string,"neighborhoods"?: (string)[],"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"featured_slides": {
                  Row: {
                    "category_id": string | null,"created_at": string,"description": string,"eyebrow": string,"id": string,"image_height": number | null,"image_path": string | null,"image_width": number | null,"ingredients": NonNullable<Json>,"is_active": boolean,"particles": NonNullable<Json>,"primary_label": string,"product_id": string | null,"scene": Database["public"]['Enums']["scene_id"],"secondary_label": string | null,"sort_order": number,"title": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"description": string,"eyebrow": string,"id"?: string,"image_height"?: number | null,"image_path"?: string | null,"image_width"?: number | null,"ingredients"?: NonNullable<Json>,"is_active"?: boolean,"particles"?: NonNullable<Json>,"primary_label": string,"product_id"?: string | null,"scene": Database["public"]['Enums']["scene_id"],"secondary_label"?: string | null,"sort_order"?: number,"title": (string)[]
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"description"?: string,"eyebrow"?: string,"id"?: string,"image_height"?: number | null,"image_path"?: string | null,"image_width"?: number | null,"ingredients"?: NonNullable<Json>,"is_active"?: boolean,"particles"?: NonNullable<Json>,"primary_label"?: string,"product_id"?: string | null,"scene"?: Database["public"]['Enums']["scene_id"],"secondary_label"?: string | null,"sort_order"?: number,"title"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "featured_slides_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "featured_slides_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_option_group_links": {
                  Row: {
                    "created_at": string,"group_id": string,"product_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"product_id": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"product_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_option_group_links_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "product_option_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_option_group_links_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_option_groups": {
                  Row: {
                    "created_at": string,"id": string,"kind": Database["public"]['Enums']["option_group_kind"],"max_select": number,"min_select": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["option_group_kind"],"max_select": number,"min_select": number,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["option_group_kind"],"max_select"?: number,"min_select"?: number,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_options": {
                  Row: {
                    "created_at": string,"group_id": string,"id": string,"image_height": number | null,"image_path": string | null,"image_width": number | null,"is_available": boolean,"max_quantity": number,"name": string,"price_cents": number,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"id"?: string,"image_height"?: number | null,"image_path"?: string | null,"image_width"?: number | null,"is_available"?: boolean,"max_quantity"?: number,"name": string,"price_cents": number,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"id"?: string,"image_height"?: number | null,"image_path"?: string | null,"image_width"?: number | null,"is_available"?: boolean,"max_quantity"?: number,"name"?: string,"price_cents"?: number,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_options_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "product_option_groups"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "badge": string | null,"category_id": string,"created_at": string,"description": string,"id": string,"image_height": number | null,"image_path": string | null,"image_width": number | null,"is_active": boolean,"is_available": boolean,"is_best_seller": boolean,"is_featured": boolean,"kind": Database["public"]['Enums']["product_kind"],"name": string,"price_cents": number,"promo_ends_at": string | null,"promo_price_cents": number | null,"promo_starts_at": string | null,"scene": Database["public"]['Enums']["scene_id"] | null,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "badge"?: string | null,"category_id": string,"created_at"?: string,"description": string,"id"?: string,"image_height"?: number | null,"image_path"?: string | null,"image_width"?: number | null,"is_active"?: boolean,"is_available"?: boolean,"is_best_seller"?: boolean,"is_featured"?: boolean,"kind"?: Database["public"]['Enums']["product_kind"],"name": string,"price_cents": number,"promo_ends_at"?: string | null,"promo_price_cents"?: number | null,"promo_starts_at"?: string | null,"scene"?: Database["public"]['Enums']["scene_id"] | null,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "badge"?: string | null,"category_id"?: string,"created_at"?: string,"description"?: string,"id"?: string,"image_height"?: number | null,"image_path"?: string | null,"image_width"?: number | null,"is_active"?: boolean,"is_available"?: boolean,"is_best_seller"?: boolean,"is_featured"?: boolean,"kind"?: Database["public"]['Enums']["product_kind"],"name"?: string,"price_cents"?: number,"promo_ends_at"?: string | null,"promo_price_cents"?: number | null,"promo_starts_at"?: string | null,"scene"?: Database["public"]['Enums']["scene_id"] | null,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"id": string,"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    
                  ]
                },"restaurant_settings": {
                  Row: {
                    "accepts_pickup": boolean,"address": string | null,"city_cep_ranges": NonNullable<Json>,"created_at": string,"default_fee_cents": number,"default_min_order_cents": number,"id": boolean,"is_demo": boolean,"operation_mode": Database["public"]['Enums']["operation_mode"],"payments": (Database["public"]['Enums']["payment_method"])[],"phone": string | null,"pickup_minutes": number | null,"pix_city": string | null,"pix_key": string | null,"pix_name": string | null,"scheduling_enabled": boolean,"scheduling_max_days": number,"time_zone": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepts_pickup"?: boolean,"address"?: string | null,"city_cep_ranges"?: NonNullable<Json>,"created_at"?: string,"default_fee_cents"?: number,"default_min_order_cents"?: number,"id"?: boolean,"is_demo"?: boolean,"operation_mode"?: Database["public"]['Enums']["operation_mode"],"payments"?: (Database["public"]['Enums']["payment_method"])[],"phone"?: string | null,"pickup_minutes"?: number | null,"pix_city"?: string | null,"pix_key"?: string | null,"pix_name"?: string | null,"scheduling_enabled"?: boolean,"scheduling_max_days"?: number,"time_zone"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "accepts_pickup"?: boolean,"address"?: string | null,"city_cep_ranges"?: NonNullable<Json>,"created_at"?: string,"default_fee_cents"?: number,"default_min_order_cents"?: number,"id"?: boolean,"is_demo"?: boolean,"operation_mode"?: Database["public"]['Enums']["operation_mode"],"payments"?: (Database["public"]['Enums']["payment_method"])[],"phone"?: string | null,"pickup_minutes"?: number | null,"pix_city"?: string | null,"pix_key"?: string | null,"pix_name"?: string | null,"scheduling_enabled"?: boolean,"scheduling_max_days"?: number,"time_zone"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            "operation_mode": "schedule"|"open"|"closed","option_group_kind": "size"|"extra"|"removal","payment_method": "pix"|"cash"|"card","product_kind": "simple"|"combo","scene_id": "brasa"|"milho"|"couve"|"goiaba"|"acai"|"mare","user_role": "none"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "operation_mode": ["schedule", "open", "closed"],"option_group_kind": ["size", "extra", "removal"],"payment_method": ["pix", "cash", "card"],"product_kind": ["simple", "combo"],"scene_id": ["brasa", "milho", "couve", "goiaba", "acai", "mare"],"user_role": ["none", "admin"]
          }
        }
} as const
