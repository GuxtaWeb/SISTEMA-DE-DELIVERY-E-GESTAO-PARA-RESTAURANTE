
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
                },"customer_addresses": {
                  Row: {
                    "cep": string,"complement": string | null,"created_at": string,"customer_id": string,"id": string,"neighborhood": string,"number": string,"reference": string | null,"street": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cep": string,"complement"?: string | null,"created_at"?: string,"customer_id": string,"id"?: string,"neighborhood": string,"number": string,"reference"?: string | null,"street": string
                  }
                  Update: {
                    "cep"?: string,"complement"?: string | null,"created_at"?: string,"customer_id"?: string,"id"?: string,"neighborhood"?: string,"number"?: string,"reference"?: string | null,"street"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_addresses_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"phone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"phone": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"phone"?: string
                  }
                  Relationships: [
                    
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
                },"expenses": {
                  Row: {
                    "amount_cents": number,"category": Database["public"]['Enums']["expense_category"],"created_at": string,"description": string | null,"id": string,"name": string,"spent_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"category": Database["public"]['Enums']["expense_category"],"created_at"?: string,"description"?: string | null,"id"?: string,"name": string,"spent_on": string
                  }
                  Update: {
                    "amount_cents"?: number,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"description"?: string | null,"id"?: string,"name"?: string,"spent_on"?: string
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
                },"order_item_options": {
                  Row: {
                    "created_at": string,"group_name": string,"id": string,"kind": Database["public"]['Enums']["option_group_kind"],"name": string,"option_id": string | null,"order_item_id": string,"price_cents": number,"quantity": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_name": string,"id"?: string,"kind": Database["public"]['Enums']["option_group_kind"],"name": string,"option_id"?: string | null,"order_item_id": string,"price_cents": number,"quantity": number
                  }
                  Update: {
                    "created_at"?: string,"group_name"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["option_group_kind"],"name"?: string,"option_id"?: string | null,"order_item_id"?: string,"price_cents"?: number,"quantity"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_item_options_option_id_fkey"
      columns: ["option_id"]
isOneToOne: false
      referencedRelation: "product_options"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_item_options_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"note": string | null,"order_id": string,"product_id": string | null,"quantity": number,"unit_discount_cents": number,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"note"?: string | null,"order_id": string,"product_id"?: string | null,"quantity": number,"unit_discount_cents": number,"unit_price_cents": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"note"?: string | null,"order_id"?: string,"product_id"?: string | null,"quantity"?: number,"unit_discount_cents"?: number,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "address_cep": string | null,"address_complement": string | null,"address_neighborhood": string | null,"address_number": string | null,"address_reference": string | null,"address_street": string | null,"cancelled_at": string | null,"change_for_cents": number | null,"completed_at": string | null,"confirmed_at": string | null,"created_at": string,"customer_id": string | null,"customer_name": string | null,"customer_phone": string | null,"delivery_fee_cents": number,"delivery_zone_id": string | null,"delivery_zone_name": string | null,"discount_cents": number,"fulfillment": Database["public"]['Enums']["order_fulfillment"],"id": string,"idempotency_key": string,"number": number,"out_at": string | null,"payment_method": Database["public"]['Enums']["payment_method"],"payment_status": Database["public"]['Enums']["payment_status"],"personal_data_erased_at": string | null,"preparing_at": string | null,"public_token": string,"ready_at": string | null,"scheduled_for": string | null,"status": Database["public"]['Enums']["order_status"],"subtotal_cents": number,"total_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "address_cep"?: string | null,"address_complement"?: string | null,"address_neighborhood"?: string | null,"address_number"?: string | null,"address_reference"?: string | null,"address_street"?: string | null,"cancelled_at"?: string | null,"change_for_cents"?: number | null,"completed_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"customer_id"?: string | null,"customer_name"?: string | null,"customer_phone"?: string | null,"delivery_fee_cents": number,"delivery_zone_id"?: string | null,"delivery_zone_name"?: string | null,"discount_cents": number,"fulfillment": Database["public"]['Enums']["order_fulfillment"],"id"?: string,"idempotency_key": string,"number"?: never,"out_at"?: string | null,"payment_method": Database["public"]['Enums']["payment_method"],"payment_status"?: Database["public"]['Enums']["payment_status"],"personal_data_erased_at"?: string | null,"preparing_at"?: string | null,"public_token"?: string,"ready_at"?: string | null,"scheduled_for"?: string | null,"status"?: Database["public"]['Enums']["order_status"],"subtotal_cents": number,"total_cents": number
                  }
                  Update: {
                    "address_cep"?: string | null,"address_complement"?: string | null,"address_neighborhood"?: string | null,"address_number"?: string | null,"address_reference"?: string | null,"address_street"?: string | null,"cancelled_at"?: string | null,"change_for_cents"?: number | null,"completed_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"customer_id"?: string | null,"customer_name"?: string | null,"customer_phone"?: string | null,"delivery_fee_cents"?: number,"delivery_zone_id"?: string | null,"delivery_zone_name"?: string | null,"discount_cents"?: number,"fulfillment"?: Database["public"]['Enums']["order_fulfillment"],"id"?: string,"idempotency_key"?: string,"number"?: never,"out_at"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"],"payment_status"?: Database["public"]['Enums']["payment_status"],"personal_data_erased_at"?: string | null,"preparing_at"?: string | null,"public_token"?: string,"ready_at"?: string | null,"scheduled_for"?: string | null,"status"?: Database["public"]['Enums']["order_status"],"subtotal_cents"?: number,"total_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_delivery_zone_id_fkey"
      columns: ["delivery_zone_id"]
isOneToOne: false
      referencedRelation: "delivery_zones"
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
                },"rate_limits": {
                  Row: {
                    "created_at": string,"hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "created_at"?: string,"hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"restaurant_settings": {
                  Row: {
                    "accepts_pickup": boolean,"address": string | null,"city_cep_ranges": NonNullable<Json>,"created_at": string,"default_fee_cents": number,"default_min_order_cents": number,"description": string | null,"id": boolean,"is_demo": boolean,"logo_height": number | null,"logo_path": string | null,"logo_width": number | null,"name": string | null,"operation_mode": Database["public"]['Enums']["operation_mode"],"payments": (Database["public"]['Enums']["payment_method"])[],"phone": string | null,"pickup_minutes": number | null,"pix_city": string | null,"pix_key": string | null,"pix_key_type": Database["public"]['Enums']["pix_key_type"] | null,"pix_name": string | null,"scheduling_enabled": boolean,"scheduling_max_days": number,"time_zone": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepts_pickup"?: boolean,"address"?: string | null,"city_cep_ranges"?: NonNullable<Json>,"created_at"?: string,"default_fee_cents"?: number,"default_min_order_cents"?: number,"description"?: string | null,"id"?: boolean,"is_demo"?: boolean,"logo_height"?: number | null,"logo_path"?: string | null,"logo_width"?: number | null,"name"?: string | null,"operation_mode"?: Database["public"]['Enums']["operation_mode"],"payments"?: (Database["public"]['Enums']["payment_method"])[],"phone"?: string | null,"pickup_minutes"?: number | null,"pix_city"?: string | null,"pix_key"?: string | null,"pix_key_type"?: Database["public"]['Enums']["pix_key_type"] | null,"pix_name"?: string | null,"scheduling_enabled"?: boolean,"scheduling_max_days"?: number,"time_zone"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "accepts_pickup"?: boolean,"address"?: string | null,"city_cep_ranges"?: NonNullable<Json>,"created_at"?: string,"default_fee_cents"?: number,"default_min_order_cents"?: number,"description"?: string | null,"id"?: boolean,"is_demo"?: boolean,"logo_height"?: number | null,"logo_path"?: string | null,"logo_width"?: number | null,"name"?: string | null,"operation_mode"?: Database["public"]['Enums']["operation_mode"],"payments"?: (Database["public"]['Enums']["payment_method"])[],"phone"?: string | null,"pickup_minutes"?: number | null,"pix_city"?: string | null,"pix_key"?: string | null,"pix_key_type"?: Database["public"]['Enums']["pix_key_type"] | null,"pix_name"?: string | null,"scheduling_enabled"?: boolean,"scheduling_max_days"?: number,"time_zone"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "create_order":
{ Args: { "request": Json }; Returns: Json
                           },
"erase_customer":
{ Args: { "customer_id": string }; Returns: Json
                           },
"financial_summary":
{ Args: { "from_day": string,"step": string,"to_day": string }; Returns: Json
                           },
"get_customer":
{ Args: { "customer_id": string,"page_number": number,"page_size": number }; Returns: Json
                           },
"get_public_order":
{ Args: { "token": string }; Returns: Json
                           },
"hit_rate_limit":
{ Args: { "max_hits": number,"rate_key": string,"window_seconds": number }; Returns: boolean
                           },
"sales_summary":
{ Args: { "from_day": string,"to_day": string }; Returns: Json
                           },
"save_business_hours":
{ Args: { "shifts": Json }; Returns: undefined
                           },
"save_combo":
{ Args: { "combo": Json }; Returns: string
                           },
"save_option_group":
{ Args: { "option_group": Json }; Returns: string
                           },
"save_product":
{ Args: { "product": Json }; Returns: string
                           },
"save_sort_order":
{ Args: { "ids": (string)[],"target": string }; Returns: undefined
                           },
"search_customers":
{ Args: { "page_number": number,"page_size": number,"search": string }; Returns: Json
                           },
"set_order_status":
{ Args: { "from_status": Database["public"]['Enums']["order_status"],"order_id": string,"to_status": Database["public"]['Enums']["order_status"] }; Returns: Json
                           },
"set_payment_status":
{ Args: { "order_id": string,"to_status": Database["public"]['Enums']["payment_status"] }; Returns: Json
                           }
          }
          Enums: {
            "expense_category": "ingredients"|"packaging"|"staff"|"rent"|"energy"|"water"|"marketing"|"other","operation_mode": "schedule"|"open"|"closed","option_group_kind": "size"|"extra"|"removal","order_fulfillment": "delivery"|"pickup","order_status": "pending"|"confirmed"|"preparing"|"ready"|"out"|"completed"|"cancelled","payment_method": "pix"|"cash"|"card","payment_status": "pending"|"paid","pix_key_type": "cpf"|"cnpj"|"phone"|"email"|"random","product_kind": "simple"|"combo","scene_id": "brasa"|"milho"|"couve"|"goiaba"|"acai"|"mare","user_role": "none"|"admin"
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
            "expense_category": ["ingredients", "packaging", "staff", "rent", "energy", "water", "marketing", "other"],"operation_mode": ["schedule", "open", "closed"],"option_group_kind": ["size", "extra", "removal"],"order_fulfillment": ["delivery", "pickup"],"order_status": ["pending", "confirmed", "preparing", "ready", "out", "completed", "cancelled"],"payment_method": ["pix", "cash", "card"],"payment_status": ["pending", "paid"],"pix_key_type": ["cpf", "cnpj", "phone", "email", "random"],"product_kind": ["simple", "combo"],"scene_id": ["brasa", "milho", "couve", "goiaba", "acai", "mare"],"user_role": ["none", "admin"]
          }
        }
} as const
