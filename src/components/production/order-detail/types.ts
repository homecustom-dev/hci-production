export interface ProductCategory {
  id: number
  name?: string
  code?: string
}

export interface Product {
  id: number
  category_id: number | null
  store_id: number | null
  marketplace: string | null
  name?: string
  product_name?: string
  sku?: string | null
  description?: string | null
  status?: boolean
  category?: ProductCategory | null
}

export interface ProductItem {
  id: number
  ecommerce_order_id: number
  product_id: number | null
  product_category_id: number | null
  product_name: string
  product_sku: string | null
  qty: number
  price: string | number
  total_price: string | number
  design_status: string
  production_status: string
  notes: string | null
  product?: Product | null
  category?: ProductCategory | null
}

export interface EcommerceOrder {
  id: number
  order_number: string
  marketplace: string
  store_name: string | null
  customer_name: string | null
  customer_phone: string | null
  customer_address: string | null
  courier: string | null
  resi: string | null
  resi_pdf_path?: string | null
  resi_pdf_page?: number | null
  resi_pdf_url?: string | null
  order_status: string
  production_status: string
  notes: string | null
  ordered_at: string | null
  imported_at: string | null
  items: ProductItem[]
}

export interface OrderHistoryUser {
  id: number
  name: string
}

export interface OrderHistoryItem {
  id: number
  ecommerce_order_id: number
  product_name: string
}

export interface OrderHistory {
  id: number
  ecommerce_order_id: number
  ecommerce_order_item_id: number | null
  user_id: number | null
  previous_status: string | null
  new_status: string
  activity: string
  description: string | null
  cancel_reason: string | null
  cancel_note: string | null
  created_at: string
  user?: OrderHistoryUser | null
  item?: OrderHistoryItem | null
}

export interface ApiResponse {
  success: boolean
  message?: string
  data: EcommerceOrder
}
