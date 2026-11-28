<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Search,
  Filter,
  Eye,
  Package,
  Clock3,
  Palette,
  Factory,
  CheckCircle2,
  RefreshCw,
  Store,
  User,
  ShoppingBag,
  Layers3,
  XCircle,
} from 'lucide-vue-next'
import api from '@/services/api'

const route = useRoute()
const router = useRouter()

/* -------------------------------------------------------------------------- */
/* TYPES                                                                      */
/* -------------------------------------------------------------------------- */

interface BackendProduct {
  name?: string | null
  product_name?: string | null
  sku?: string | null
  product_sku?: string | null
}

interface BackendCategory {
  name?: string | null
  category_name?: string | null
}

interface BackendOrderItem {
  id?: number | string | null
  order_id?: number | string | null
  product_id?: number | string | null
  product_category_id?: number | string | null
  product_name?: string | null
  product_sku?: string | null
  qty?: number | string | null
  price?: number | string | null
  total_price?: number | string | null
  design_status?: string | null
  production_status?: string | null
  notes?: string | null
  product?: BackendProduct | null
  category?: BackendCategory | null
  product_category?: BackendCategory | null
}

interface BackendOrder {
  id: number | string
  order_number?: string | null
  marketplace?: string | null
  store_name?: string | null
  customer_name?: string | null
  customer_phone?: string | null
  customer_address?: string | null
  product_name?: string | null
  product_sku?: string | null
  qty?: number | string | null
  courier?: string | null
  resi?: string | null
  order_status?: string | null
  production_status?: string | null
  design_status?: string | null
  notes?: string | null
  ordered_at?: string | null
  imported_at?: string | null
  created_at?: string | null
  updated_at?: string | null
  items?: BackendOrderItem[] | { data?: BackendOrderItem[] } | null
  order_items?: BackendOrderItem[] | { data?: BackendOrderItem[] } | null
  ecommerce_order_items?: BackendOrderItem[] | { data?: BackendOrderItem[] } | null
}

interface ProductionRow {
  key: string
  orderId: number
  itemId: number | null
  itemNumber: number
  itemCount: number
  orderNumber: string
  marketplace: string
  storeName: string
  product: string
  productSku: string
  productCategory: string
  customer: string
  qty: number
  status: string
  orderDate: string
  productionStatus: string
  designStatus: string
  courier: string
  resi: string
}

/* -------------------------------------------------------------------------- */
/* STATE                                                                      */
/* -------------------------------------------------------------------------- */

const search = ref('')
const statusFilter = ref('Semua')
const orders = ref<BackendOrder[]>([])
const loading = ref(false)
const errorMessage = ref('')

/* -------------------------------------------------------------------------- */
/* PAGE TITLE AND ROUTE STATUS                                                */
/* -------------------------------------------------------------------------- */

const pageTitle = computed(() => {
  switch (route.path) {
    case '/orders/design-waiting':
      return 'Menunggu Desain'

    case '/orders/design-process':
      return 'Proses Desain'

    case '/orders/production-waiting':
      return 'Menunggu Produksi'

    case '/orders/production-process':
      return 'Proses Produksi'

    case '/orders/completed':
      return 'Selesai'

    default:
      return 'Semua Order'
  }
})

const routeStatus = computed<string | null>(() => {
  switch (route.path) {
    case '/orders/design-waiting':
      return 'Menunggu Desain'

    case '/orders/design-process':
      return 'Proses Desain'

    case '/orders/production-waiting':
      return 'Menunggu Produksi'

    case '/orders/production-process':
      return 'Proses Produksi'

    case '/orders/completed':
      return 'Selesai'

    default:
      return null
  }
})

/* -------------------------------------------------------------------------- */
/* STATUS                                                                     */
/* -------------------------------------------------------------------------- */

function normalizeStatus(value?: string | null): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
}

function mapOrderStatus(
  orderStatus?: string | null,
  designStatus?: string | null,
  productionStatus?: string | null,
): string {
  const order = normalizeStatus(orderStatus)
  const design = normalizeStatus(designStatus)
  const production = normalizeStatus(productionStatus)

  /*
  |--------------------------------------------------------------------------
  | DIBATALKAN
  |--------------------------------------------------------------------------
  |
  | Status dibatalkan harus memiliki prioritas paling tinggi.
  | Jangan sampai order yang sudah dibatalkan terbaca sebagai
  | proses desain / produksi / selesai.
  |
  */

  if (
    order === 'dibatalkan' ||
    production === 'dibatalkan'
  ) {
    return 'Dibatalkan'
  }

  /*
  |--------------------------------------------------------------------------
  | STATUS PRODUKSI
  |--------------------------------------------------------------------------
  */

  if (
    ['proses_produksi', 'production_process'].includes(production)
  ) {
    return 'Proses Produksi'
  }

  if (
    ['selesai', 'completed', 'done'].includes(production)
  ) {
    return 'Selesai'
  }

  if (
    ['menunggu_produksi', 'waiting_production'].includes(production)
  ) {
    return 'Menunggu Produksi'
  }

  /*
  |--------------------------------------------------------------------------
  | STATUS DESAIN
  |--------------------------------------------------------------------------
  */

  if (
    ['proses_desain', 'design_process', 'sedang_desain'].includes(design)
  ) {
    return 'Proses Desain'
  }

  if (
    ['menunggu_desain', 'waiting_design', 'belum_desain'].includes(design)
  ) {
    return 'Menunggu Desain'
  }

  if (
    ['selesai', 'completed', 'done'].includes(design)
  ) {
    return 'Menunggu Produksi'
  }

  /*
  |--------------------------------------------------------------------------
  | FALLBACK
  |--------------------------------------------------------------------------
  |
  | Untuk data lama yang masih menyimpan status pada tabel order.
  |
  */

  const fallback = production || order

  switch (fallback) {
    case 'menunggu_desain':
    case 'waiting_design':
      return 'Menunggu Desain'

    case 'proses_desain':
    case 'design_process':
      return 'Proses Desain'

    case 'menunggu_produksi':
    case 'waiting_production':
      return 'Menunggu Produksi'

    case 'proses_produksi':
    case 'production_process':
      return 'Proses Produksi'

    case 'selesai':
    case 'completed':
    case 'done':
      return 'Selesai'

    case 'dibatalkan':
    case 'cancelled':
    case 'canceled':
      return 'Dibatalkan'

    default:
      return 'Belum Diproses'
  }
}

function getStatusClass(status: string): string {
  switch (status) {
    case 'Belum Diproses':
      return 'bg-slate-50 text-slate-700 border-slate-200'

    case 'Menunggu Desain':
      return 'bg-amber-50 text-amber-700 border-amber-200'

    case 'Proses Desain':
      return 'bg-blue-50 text-blue-700 border-blue-200'

    case 'Menunggu Produksi':
      return 'bg-purple-50 text-purple-700 border-purple-200'

    case 'Proses Produksi':
      return 'bg-orange-50 text-orange-700 border-orange-200'

    case 'Selesai':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'

    case 'Dibatalkan':
      return 'bg-red-50 text-red-700 border-red-200'

    default:
      return 'bg-slate-50 text-slate-700 border-slate-200'
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case 'Menunggu Desain':
      return Clock3

    case 'Proses Desain':
      return Palette

    case 'Menunggu Produksi':
      return Package

    case 'Proses Produksi':
      return Factory

    case 'Selesai':
      return CheckCircle2

    case 'Dibatalkan':
      return XCircle

    default:
      return Layers3
  }
}

/* -------------------------------------------------------------------------- */
/* FORMATTERS                                                                 */
/* -------------------------------------------------------------------------- */

function formatMarketplace(marketplace?: string | null): string {
  if (!marketplace) return '-'

  switch (marketplace.toLowerCase()) {
    case 'shopee':
      return 'Shopee'

    case 'tiktok':
    case 'tiktok_shop':
    case 'tiktok shop':
      return 'TikTok Shop'

    case 'tokopedia':
      return 'Tokopedia'

    case 'lazada':
      return 'Lazada'

    default:
      return marketplace
  }
}

function formatDate(date?: string | null): string {
  if (!date) return '-'

  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) {
    return '-'
  }

  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function toNumber(
  value: number | string | null | undefined,
): number {
  const parsed = Number(value ?? 0)

  return Number.isFinite(parsed) ? parsed : 0
}

/* -------------------------------------------------------------------------- */
/* NORMALIZE ORDER ITEMS                                                      */
/* -------------------------------------------------------------------------- */

function getOrderItems(order: BackendOrder): BackendOrderItem[] {
  const possibleItems = [
    order.items,
    order.order_items,
    order.ecommerce_order_items,
  ]

  for (const value of possibleItems) {
    if (Array.isArray(value)) {
      return value
    }

    if (value && Array.isArray(value.data)) {
      return value.data
    }
  }

  return []
}

function getProductName(item: BackendOrderItem): string {
  return (
    item.product_name ||
    item.product?.product_name ||
    item.product?.name ||
    item.category?.name ||
    item.product_category?.name ||
    'Produk tidak diketahui'
  )
}

function getProductSku(item: BackendOrderItem): string {
  return (
    item.product_sku ||
    item.product?.product_sku ||
    item.product?.sku ||
    '-'
  )
}

function getProductCategory(item: BackendOrderItem): string {
  return (
    item.category?.name ||
    item.category?.category_name ||
    item.product_category?.name ||
    item.product_category?.category_name ||
    '-'
  )
}

/* -------------------------------------------------------------------------- */
/* MAP ORDERS TO ITEM ROWS                                                    */
/* -------------------------------------------------------------------------- */

const productionRows = computed<ProductionRow[]>(() => {
  const result: ProductionRow[] = []

  for (const order of orders.value) {
    const orderId = toNumber(order.id)
    const items = getOrderItems(order)

    const orderDate = formatDate(
      order.ordered_at ||
      order.imported_at ||
      order.created_at,
    )

    /*
    |--------------------------------------------------------------------------
    | DATA LAMA / ORDER TANPA ITEMS
    |--------------------------------------------------------------------------
    */

    if (items.length === 0) {
      result.push({
        key: `${orderId}-legacy`,
        orderId,
        itemId: null,
        itemNumber: 1,
        itemCount: 1,
        orderNumber: order.order_number || '-',
        marketplace: formatMarketplace(order.marketplace),
        storeName: order.store_name || '-',
        product:
          order.product_name ||
          'Item order belum tersedia',
        productSku: order.product_sku || '-',
        productCategory: '-',
        customer: order.customer_name || '-',
        qty: toNumber(order.qty),

        status: mapOrderStatus(
          order.order_status,
          order.design_status,
          order.production_status,
        ),

        orderDate,

        productionStatus:
          order.production_status || '',

        designStatus:
          order.design_status || '',

        courier: order.courier || '',
        resi: order.resi || '',
      })

      continue
    }

    /*
    |--------------------------------------------------------------------------
    | ORDER DENGAN ITEMS
    |--------------------------------------------------------------------------
    */

    items.forEach((item, index) => {
      result.push({
        key: `${orderId}-${item.id ?? index}`,
        orderId,
        itemId:
          item.id == null
            ? null
            : toNumber(item.id),

        itemNumber: index + 1,
        itemCount: items.length,

        orderNumber:
          order.order_number || '-',

        marketplace:
          formatMarketplace(order.marketplace),

        storeName:
          order.store_name || '-',

        product:
          getProductName(item),

        productSku:
          getProductSku(item),

        productCategory:
          getProductCategory(item),

        customer:
          order.customer_name || '-',

        qty:
          toNumber(item.qty),

        /*
        |--------------------------------------------------------------------------
        | STATUS ORDER
        |--------------------------------------------------------------------------
        |
        | order.order_status dikirim sebagai parameter pertama.
        | Jadi jika order = dibatalkan, seluruh item akan tampil
        | sebagai Dibatalkan.
        |
        */

        status: mapOrderStatus(
          order.order_status,
          item.design_status,
          item.production_status,
        ),

        orderDate,

        productionStatus:
          item.production_status || '',

        designStatus:
          item.design_status || '',

        courier:
          order.courier || '',

        resi:
          order.resi || '',
      })
    })
  }

  return result
})

/* -------------------------------------------------------------------------- */
/* LOAD ORDERS                                                                */
/* -------------------------------------------------------------------------- */

function extractOrders(
  responseData: any,
): BackendOrder[] | null {
  if (Array.isArray(responseData?.data?.data)) {
    return responseData.data.data
  }

  if (Array.isArray(responseData?.data)) {
    return responseData.data
  }

  if (Array.isArray(responseData?.orders)) {
    return responseData.orders
  }

  if (Array.isArray(responseData)) {
    return responseData
  }

  return null
}

async function loadOrders() {
  loading.value = true
  errorMessage.value = ''

  try {
    const response = await api.get(
      '/ecommerce/orders',
      {
        params: {
          per_page: 100,
        },
      },
    )

    const data = extractOrders(response.data)

    if (!data) {
      console.error(
        '[PRODUCTION] Format response API tidak dikenali:',
        response.data,
      )

      throw new Error(
        'Format response API order tidak dikenali.',
      )
    }

    orders.value = data
  } catch (error: any) {
    console.error(
      '[PRODUCTION] Gagal memuat order:',
      error,
    )

    if (error?.response?.status === 401) {
      errorMessage.value =
        'Sesi login tidak valid atau sudah berakhir. Silakan login kembali.'

    } else if (error?.response?.status === 403) {
      errorMessage.value =
        'Akses ke data order ditolak oleh server Laravel.'

    } else if (error?.response?.status === 404) {
      errorMessage.value =
        'Endpoint /api/ecommerce/orders tidak ditemukan.'

    } else if (error?.response?.status === 422) {
      errorMessage.value =
        error?.response?.data?.message ||
        'Request data order tidak valid.'

    } else if (error?.response?.status >= 500) {
      errorMessage.value =
        error?.response?.data?.message ||
        'Laravel mengalami kesalahan saat mengambil data order.'

    } else if (
      error?.message === 'Network Error'
    ) {
      errorMessage.value =
        'Tidak dapat terhubung ke server Laravel. Pastikan server API sedang berjalan.'

    } else {
      errorMessage.value =
        error?.response?.data?.message ||
        error?.message ||
        'Gagal memuat data order.'
    }
  } finally {
    loading.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* SEARCH AND FILTER                                                          */
/* -------------------------------------------------------------------------- */

const filteredRows = computed(() => {
  const keyword = search.value
    .trim()
    .toLowerCase()

  return productionRows.value.filter((row) => {
    const matchesSearch =
      keyword === '' ||
      row.orderNumber
        .toLowerCase()
        .includes(keyword) ||
      row.product
        .toLowerCase()
        .includes(keyword) ||
      row.productSku
        .toLowerCase()
        .includes(keyword) ||
      row.productCategory
        .toLowerCase()
        .includes(keyword) ||
      row.customer
        .toLowerCase()
        .includes(keyword) ||
      row.storeName
        .toLowerCase()
        .includes(keyword) ||
      row.marketplace
        .toLowerCase()
        .includes(keyword)

    /*
    |--------------------------------------------------------------------------
    | FILTER STATUS
    |--------------------------------------------------------------------------
    */

    const matchesStatus =
      statusFilter.value === 'Semua'
        ? !routeStatus.value ||
          row.status === routeStatus.value
        : row.status === statusFilter.value

    return matchesSearch && matchesStatus
  })
})

const filteredOrderCount = computed(() => {
  return new Set(
    filteredRows.value.map(
      (row) => row.orderId,
    ),
  ).size
})

/* -------------------------------------------------------------------------- */
/* SUMMARY                                                                    */
/* -------------------------------------------------------------------------- */

function countOrdersByStatus(
  status: string,
): number {
  const ids = productionRows.value
    .filter(
      (row) => row.status === status,
    )
    .map(
      (row) => row.orderId,
    )

  return new Set(ids).size
}

const totalOrders = computed(() => {
  return new Set(
    productionRows.value.map(
      (row) => row.orderId,
    ),
  ).size
})

const waitingDesignCount = computed(() =>
  countOrdersByStatus('Menunggu Desain'),
)

const productionProcessCount = computed(() =>
  countOrdersByStatus('Proses Produksi'),
)

const completedCount = computed(() =>
  countOrdersByStatus('Selesai'),
)

const cancelledCount = computed(() =>
  countOrdersByStatus('Dibatalkan'),
)

/* -------------------------------------------------------------------------- */
/* ACTIONS                                                                    */
/* -------------------------------------------------------------------------- */

function openDetail(row: ProductionRow) {
  router.push(`/orders/${row.orderId}`)
}

async function refreshOrders() {
  await loadOrders()
}

onMounted(() => {
  loadOrders()
})
</script>

<template>
  <div class="space-y-6">

    <!-- HEADER -->
    <div
      class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
    >
      <div class="flex items-center gap-3">

        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white"
        >
          <Package :size="21" />
        </div>

        <div>
          <h1
            class="text-2xl font-bold text-slate-900"
          >
            {{ pageTitle }}
          </h1>

          <p class="mt-1 text-sm text-slate-500">
            Daftar item order marketplace berdasarkan tahapan desain dan produksi.
          </p>
        </div>

      </div>

      <button
        type="button"
        :disabled="loading"
        @click="refreshOrders"
        class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700  transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw
          :size="16"
          :class="{ 'animate-spin': loading }"
        />

        {{ loading ? 'Memuat...' : 'Refresh' }}
      </button>
    </div>

    <!-- ERROR -->
    <div
      v-if="errorMessage"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <div class="flex items-start gap-3">

        <div
          class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold text-red-600"
        >
          !
        </div>

        <div>
          <p class="font-semibold">
            Gagal memuat order
          </p>

          <p class="mt-1">
            {{ errorMessage }}
          </p>
        </div>

      </div>
    </div>

    <!-- SUMMARY -->
    <div
      class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5"
    >

      <!-- TOTAL -->
      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <div class="flex items-center justify-between">

          <div>
            <p class="text-sm text-slate-500">
              Total Order
            </p>

            <p
              class="mt-2 text-2xl font-bold text-slate-900"
            >
              {{ totalOrders }}
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100"
          >
            <Package
              :size="20"
              class="text-slate-600"
            />
          </div>

        </div>
      </div>

      <!-- WAITING DESIGN -->
      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <div class="flex items-center justify-between">

          <div>
            <p class="text-sm text-slate-500">
              Order Menunggu Desain
            </p>

            <p
              class="mt-2 text-2xl font-bold text-amber-600"
            >
              {{ waitingDesignCount }}
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50"
          >
            <Clock3
              :size="20"
              class="text-amber-600"
            />
          </div>

        </div>
      </div>

      <!-- PRODUCTION -->
      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <div class="flex items-center justify-between">

          <div>
            <p class="text-sm text-slate-500">
              Order Proses Produksi
            </p>

            <p
              class="mt-2 text-2xl font-bold text-orange-600"
            >
              {{ productionProcessCount }}
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50"
          >
            <Factory
              :size="20"
              class="text-orange-600"
            />
          </div>

        </div>
      </div>

      <!-- COMPLETED -->
      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <div class="flex items-center justify-between">

          <div>
            <p class="text-sm text-slate-500">
              Order Selesai
            </p>

            <p
              class="mt-2 text-2xl font-bold text-emerald-600"
            >
              {{ completedCount }}
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50"
          >
            <CheckCircle2
              :size="20"
              class="text-emerald-600"
            />
          </div>

        </div>
      </div>

      <!-- CANCELLED -->
      <div
        class="rounded-2xl border border-red-200 bg-white p-5 "
      >
        <div class="flex items-center justify-between">

          <div>
            <p class="text-sm text-slate-500">
              Order Dibatalkan
            </p>

            <p
              class="mt-2 text-2xl font-bold text-red-600"
            >
              {{ cancelledCount }}
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50"
          >
            <XCircle
              :size="20"
              class="text-red-600"
            />
          </div>

        </div>
      </div>

    </div>

    <!-- FILTER -->
    <div
      class="rounded-2xl border border-slate-200 bg-white p-5 "
    >
      <div
        class="flex flex-col gap-4 lg:flex-row lg:items-center"
      >

        <!-- SEARCH -->
        <div class="relative flex-1">

          <Search
            :size="19"
            class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            v-model="search"
            type="text"
            placeholder="Cari nomor order, toko, produk, SKU, atau customer..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
          />

        </div>

        <!-- STATUS FILTER -->
        <div class="flex items-center gap-3">

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100"
          >
            <Filter
              :size="18"
              class="text-slate-600"
            />
          </div>

          <select
            v-model="statusFilter"
            class="min-w-48 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-slate-400"
          >
            <option value="Semua">
              {{
                routeStatus
                  ? `Semua ${pageTitle}`
                  : 'Semua Status'
              }}
            </option>

            <option value="Belum Diproses">
              Belum Diproses
            </option>

            <option value="Menunggu Desain">
              Menunggu Desain
            </option>

            <option value="Proses Desain">
              Proses Desain
            </option>

            <option value="Menunggu Produksi">
              Menunggu Produksi
            </option>

            <option value="Proses Produksi">
              Proses Produksi
            </option>

            <option value="Selesai">
              Selesai
            </option>

            <option value="Dibatalkan">
              Dibatalkan
            </option>
          </select>

        </div>
      </div>
    </div>

    <!-- TABLE -->
    <div
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white "
    >

      <!-- TABLE HEADER -->
      <div
        class="border-b border-slate-200 px-6 py-5"
      >
        <div
          class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >

          <div>
            <h2
              class="text-base font-bold text-slate-900"
            >
              Daftar Item Order
            </h2>

            <p class="mt-1 text-sm text-slate-500">
              {{ filteredRows.length }} item dari
              {{ filteredOrderCount }} order ditemukan
            </p>
          </div>

          <div
            v-if="loading"
            class="flex items-center gap-2 text-sm text-slate-500"
          >
            <RefreshCw
              :size="15"
              class="animate-spin"
            />

            Memuat data...
          </div>

        </div>
      </div>

      <!-- LOADING -->
      <div
        v-if="loading && orders.length === 0"
        class="px-6 py-16 text-center"
      >
        <RefreshCw
          :size="35"
          class="mx-auto animate-spin text-slate-300"
        />

        <p
          class="mt-4 font-semibold text-slate-700"
        >
          Memuat order
        </p>

        <p class="mt-1 text-sm text-slate-400">
          Mengambil data dari server Laravel...
        </p>
      </div>

      <!-- TABLE CONTENT -->
      <div
        v-else
        class="overflow-x-auto"
      >

        <table class="w-full min-w-[1350px]">

          <!-- HEADER -->
          <thead>
            <tr
              class="border-b border-slate-200 bg-slate-50"
            >

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Order
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Produk
              </th>

              <th
                class="px-5 py-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Qty
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Toko
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Marketplace
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Customer
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Status
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Tanggal Order
              </th>

              <th
                class="px-5 py-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Aksi
              </th>

            </tr>
          </thead>

          <!-- BODY -->
          <tbody>

            <tr
              v-for="row in filteredRows"
              :key="row.key"
              class="border-b border-slate-100 transition hover:bg-slate-50"
            >

              <!-- ORDER -->
              <td class="px-5 py-5">

                <div
                  class="font-semibold text-slate-900"
                >
                  {{ row.orderNumber }}
                </div>

                <div
                  class="mt-1 text-xs text-slate-400"
                >
                  ID #{{ row.orderId }}

                  <span
                    v-if="row.itemCount > 1"
                  >
                    · Item {{ row.itemNumber }}/{{ row.itemCount }}
                  </span>
                </div>

              </td>

              <!-- PRODUCT -->
              <td class="px-5 py-5">

                <div class="max-w-[280px]">

                  <div
                    class="font-semibold text-slate-800"
                  >
                    {{ row.product }}
                  </div>

                  <div
                    class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400"
                  >

                    <span
                      v-if="row.productSku !== '-'"
                    >
                      SKU: {{ row.productSku }}
                    </span>

                    <span
                      v-if="row.productCategory !== '-'"
                    >
                      {{ row.productCategory }}
                    </span>

                  </div>

                </div>

              </td>

              <!-- QTY -->
              <td class="px-5 py-5 text-center">

                <span
                  class="inline-flex min-w-10 justify-center rounded-lg bg-slate-100 px-2.5 py-1.5 text-sm font-bold text-slate-800"
                >
                  {{ row.qty }}
                </span>

              </td>

              <!-- STORE -->
              <td class="px-5 py-5">

                <div
                  class="flex items-center gap-2"
                >

                  <div
                    class="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100"
                  >
                    <Store
                      :size="15"
                      class="text-slate-500"
                    />
                  </div>

                  <span
                    class="text-sm font-medium text-slate-700"
                  >
                    {{ row.storeName }}
                  </span>

                </div>

              </td>

              <!-- MARKETPLACE -->
              <td class="px-5 py-5">

                <div
                  class="flex items-center gap-2"
                >

                  <ShoppingBag
                    :size="16"
                    class="text-slate-400"
                  />

                  <span
                    class="text-sm text-slate-700"
                  >
                    {{ row.marketplace }}
                  </span>

                </div>

              </td>

              <!-- CUSTOMER -->
              <td class="px-5 py-5">

                <div
                  class="flex items-center gap-2"
                >

                  <div
                    class="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100"
                  >
                    <User
                      :size="15"
                      class="text-slate-500"
                    />
                  </div>

                  <span
                    class="max-w-[180px] truncate text-sm text-slate-700"
                  >
                    {{ row.customer }}
                  </span>

                </div>

              </td>

              <!-- STATUS -->
              <td class="px-5 py-5">

                <span
                  :class="[
                    'inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold',
                    getStatusClass(row.status),
                  ]"
                >

                  <component
                    :is="getStatusIcon(row.status)"
                    :size="14"
                  />

                  {{ row.status }}

                </span>

              </td>

              <!-- DATE -->
              <td class="px-5 py-5">

                <span
                  class="text-sm text-slate-600"
                >
                  {{ row.orderDate }}
                </span>

              </td>

              <!-- ACTION -->
              <td class="px-5 py-5 text-center">

                <button
                  type="button"
                  @click="openDetail(row)"
                  class="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <Eye :size="15" />
                  Detail
                </button>

              </td>

            </tr>

            <!-- EMPTY -->
            <tr
              v-if="
                !loading &&
                filteredRows.length === 0
              "
            >

              <td
                colspan="9"
                class="px-6 py-16 text-center"
              >

                <Package
                  :size="40"
                  class="mx-auto text-slate-300"
                />

                <p
                  class="mt-3 font-semibold text-slate-700"
                >
                  Tidak ada item order
                </p>

                <p
                  class="mt-1 text-sm text-slate-400"
                >
                  Belum ada item yang sesuai dengan pencarian atau filter status.
                </p>

              </td>

            </tr>

          </tbody>

        </table>

      </div>

    </div>

  </div>
</template>