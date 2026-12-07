<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search,
  RefreshCw,
  AlertCircle,
} from 'lucide-vue-next'
import api from '@/services/api'

/* -------------------------------------------------------------------------- */
/* TYPES                                                                      */
/* -------------------------------------------------------------------------- */

interface BackendCategory {
  id?: number | string | null
  name?: string | null
  category_name?: string | null
  code?: string | null
  slug?: string | null
}

interface BackendProduct {
  id?: number | string | null
  name?: string | null
  product_name?: string | null
  sku?: string | null
  product_sku?: string | null
  category?: BackendCategory | null
}

interface BackendOrderItem {
  id?: number | string | null
  order_id?: number | string | null
  product_id?: number | string | null
  product_category_id?: number | string | null
  product_name?: string | null
  product_sku?: string | null
  qty?: number | string | null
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
  order_status?: string | null
  design_status?: string | null
  production_status?: string | null
  ordered_at?: string | null
  imported_at?: string | null
  created_at?: string | null
  items?: BackendOrderItem[] | { data?: BackendOrderItem[] } | null
  order_items?: BackendOrderItem[] | { data?: BackendOrderItem[] } | null
  ecommerce_order_items?: BackendOrderItem[] | { data?: BackendOrderItem[] } | null
}

interface DesignItemView {
  key: string
  orderId: number
  itemId: number
  orderNumber: string
  marketplace: string
  storeName: string
  customer: string
  product: string
  sku: string
  category: string
  qty: number
  designStatus: string
  productionStatus: string
  productionLabel: string
  orderDate: string
  notes: string
  designGroupCount: number
  assignedQty: number
  isFinalized: boolean
}

/* -------------------------------------------------------------------------- */
/* STATE                                                                      */
/* -------------------------------------------------------------------------- */

const router = useRouter()
const search = ref('')
const statusFilter = ref('Semua')
const items = ref<DesignItemView[]>([])
const loading = ref(false)
const errorMessage = ref('')
const currentPage = ref(1)
const perPage = 10

/* -------------------------------------------------------------------------- */
/* HELPERS                                                                    */
/* -------------------------------------------------------------------------- */

function toNumber(value: number | string | null | undefined): number {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number : 0
}

function normalize(value?: string | null): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
}

function getOrderItems(order: BackendOrder): BackendOrderItem[] {
  const sources = [order.items, order.order_items, order.ecommerce_order_items]

  for (const source of sources) {
    if (Array.isArray(source)) return source
    if (source && Array.isArray(source.data)) return source.data
  }

  return []
}

function getCategory(item: BackendOrderItem): string {
  return (
    item.category?.name ||
    item.category?.category_name ||
    item.product_category?.name ||
    item.product_category?.category_name ||
    item.product?.category?.name ||
    item.product?.category?.category_name ||
    ''
  )
}

function getProductName(item: BackendOrderItem): string {
  return (
    item.product_name ||
    item.product?.product_name ||
    item.product?.name ||
    getCategory(item) ||
    'Produk tidak diketahui'
  )
}

function getProductSku(item: BackendOrderItem): string {
  return item.product_sku || item.product?.product_sku || item.product?.sku || '-'
}

function isDesignCompleted(status?: string | null): boolean {
  return ['selesai', 'completed', 'done', 'design_completed'].includes(normalize(status))
}

function getProductionLabel(status?: string | null): string {
  const value = normalize(status)

  if (['menunggu_produksi', 'waiting_production', 'pending_production'].includes(value)) {
    return 'Siap Produksi'
  }
  if (['proses_produksi', 'production_process', 'in_production'].includes(value)) {
    return 'Sedang Diproduksi'
  }
  if (['selesai', 'completed', 'done', 'production_completed'].includes(value)) {
    return 'Produksi Selesai'
  }
  return 'Belum Diproses'
}

function getProductionFilterValue(label: string): string {
  if (label === 'Siap Produksi') return 'siap'
  if (label === 'Sedang Diproduksi') return 'proses'
  if (label === 'Produksi Selesai') return 'selesai'
  return 'lainnya'
}

function formatMarketplace(value?: string | null): string {
  if (!value) return '-'

  switch (normalize(value)) {
    case 'shopee':
      return 'Shopee'
    case 'tiktok':
    case 'tiktok_shop':
      return 'TikTok Shop'
    case 'tokopedia':
      return 'Tokopedia'
    case 'lazada':
      return 'Lazada'
    default:
      return value
  }
}

function formatDate(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatDateTime(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function extractOrders(responseData: any): BackendOrder[] | null {
  if (Array.isArray(responseData?.data?.data)) return responseData.data.data
  if (Array.isArray(responseData?.data)) return responseData.data
  if (Array.isArray(responseData?.orders)) return responseData.orders
  if (Array.isArray(responseData)) return responseData
  return null
}

function extractDesignPayload(responseData: any): any {
  return responseData?.data?.data ?? responseData?.data ?? responseData
}

/* -------------------------------------------------------------------------- */
/* COMPUTED                                                                   */
/* -------------------------------------------------------------------------- */

const filteredItems = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  return items.value.filter((item) => {
    const matchSearch =
      !keyword ||
      item.orderNumber.toLowerCase().includes(keyword) ||
      item.product.toLowerCase().includes(keyword) ||
      item.sku.toLowerCase().includes(keyword) ||
      item.category.toLowerCase().includes(keyword) ||
      item.customer.toLowerCase().includes(keyword) ||
      item.storeName.toLowerCase().includes(keyword) ||
      item.marketplace.toLowerCase().includes(keyword)

    const filterValue = getProductionFilterValue(item.productionStatus)
    const matchStatus = statusFilter.value === 'Semua' || filterValue === statusFilter.value
    return matchSearch && matchStatus
  })
})

const totalItems = computed(() => items.value.length)
const totalDesignGroups = computed(() =>
  items.value.reduce((total, item) => total + item.designGroupCount, 0),
)
const totalPcs = computed(() => items.value.reduce((total, item) => total + item.qty, 0))
const readyProductionCount = computed(
  () => items.value.filter((item) => getProductionFilterValue(item.productionStatus) === 'siap').length,
)

const totalPages = computed(() => Math.max(1, Math.ceil(filteredItems.value.length / perPage)))
const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage
  return filteredItems.value.slice(start, start + perPage)
})

watch([search, statusFilter], () => {
  currentPage.value = 1
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})

/* -------------------------------------------------------------------------- */
/* DATA                                                                       */
/* -------------------------------------------------------------------------- */

async function loadItemDesigns(order: BackendOrder, item: BackendOrderItem): Promise<DesignItemView | null> {
  const orderId = toNumber(order.id)
  const itemId = toNumber(item.id)

  if (!orderId || !itemId) return null

  const response = await api.get(`/ecommerce/orders/${orderId}/items/${itemId}/designs`)
  const payload = extractDesignPayload(response.data)
  const groups = Array.isArray(payload?.groups) ? payload.groups : []

  const finalized =
    Boolean(payload?.is_finalized) ||
    isDesignCompleted(payload?.design_status) ||
    isDesignCompleted(item.design_status)

  if (!finalized) return null

  const assignedQty =
    toNumber(payload?.assigned_qty) ||
    groups.reduce((sum: number, group: any) => sum + toNumber(group.design_qty), 0)

  const productionStatus = item.production_status || order.production_status || 'menunggu_produksi'

  return {
    key: `${orderId}-${itemId}`,
    orderId,
    itemId,
    orderNumber: order.order_number || `ORDER-${orderId}`,
    marketplace: formatMarketplace(order.marketplace),
    storeName: order.store_name || '-',
    customer: order.customer_name || '-',
    product: getProductName(item),
    sku: getProductSku(item),
    category: getCategory(item) || '-',
    qty: toNumber(payload?.total_qty) || toNumber(item.qty),
    designStatus: payload?.design_status || item.design_status || 'selesai',
    productionStatus,
    productionLabel: getProductionLabel(productionStatus),
    orderDate: formatDate(order.ordered_at || order.imported_at || order.created_at),
    notes: item.notes || '',
    designGroupCount: groups.length,
    assignedQty,
    isFinalized: finalized,
  }
}

/* -------------------------------------------------------------------------- */
/* API                                                                        */
/* -------------------------------------------------------------------------- */

async function loadResults() {
  loading.value = true
  errorMessage.value = ''

  try {
    const orders: BackendOrder[] = []
    let page = 1
    let lastPage = 1

    do {
      const response = await api.get('/ecommerce/orders', {
        params: { per_page: 100, page },
      })

      const pageOrders = extractOrders(response.data)
      if (!pageOrders) {
        console.error('[DESIGN RESULT] Format response tidak dikenali:', response.data)
        throw new Error('Format response API order tidak dikenali.')
      }

      orders.push(...pageOrders)

      // Laravel paginator: response.data.data berisi metadata pagination.
      const paginator = response.data?.data
      const reportedLastPage = Number(paginator?.last_page ?? 1)
      lastPage = Number.isFinite(reportedLastPage) && reportedLastPage > 0
        ? reportedLastPage
        : 1

      page += 1
      if (!pageOrders.length) break
      // Jika API mengembalikan array biasa (tanpa metadata paginator), cukup satu request.
      if (!paginator || !Array.isArray(paginator?.data)) break
    } while (page <= lastPage)

    const candidates: Array<{ order: BackendOrder; item: BackendOrderItem }> = []

    for (const order of orders) {
      for (const item of getOrderItems(order)) {
        if (isDesignCompleted(item.design_status)) {
          candidates.push({ order, item })
        }
      }
    }

    const results = await Promise.allSettled(
      candidates.map(({ order, item }) => loadItemDesigns(order, item)),
    )

    const loadedItems: DesignItemView[] = []
    let failedCount = 0

    results.forEach((result) => {
      if (result.status === 'fulfilled') {
        if (result.value) loadedItems.push(result.value)
      } else {
        failedCount += 1
        console.error('[DESIGN RESULT] Gagal memuat detail desain:', result.reason)
      }
    })

    items.value = loadedItems.sort((a, b) => b.orderId - a.orderId)

    if (failedCount > 0 && loadedItems.length === 0) {
      errorMessage.value = 'Data order berhasil dibaca, tetapi detail hasil desain gagal dimuat. Periksa endpoint desain pada Laravel.'
    }
  } catch (error: any) {
    console.error('[DESIGN RESULT] Gagal memuat hasil desain:', error)

    if (error?.response?.status === 401) {
      errorMessage.value = 'Sesi login tidak valid atau sudah berakhir. Silakan login kembali.'
    } else if (error?.response?.status === 403) {
      errorMessage.value = 'Akses ke data hasil desain ditolak oleh server Laravel.'
    } else if (error?.response?.status === 404) {
      errorMessage.value = 'Endpoint order atau desain tidak ditemukan. Periksa route API Laravel.'
    } else if (error?.response?.status >= 500) {
      errorMessage.value = error?.response?.data?.message || 'Terjadi kesalahan pada server Laravel.'
    } else if (error?.message === 'Network Error') {
      errorMessage.value = 'Tidak dapat terhubung ke server Laravel. Pastikan API sedang berjalan.'
    } else {
      errorMessage.value = error?.response?.data?.message || error?.message || 'Gagal memuat hasil desain.'
    }
  } finally {
    loading.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* ACTIONS                                                                    */
/* -------------------------------------------------------------------------- */

function openOrder(item: DesignItemView) {
  router.push(`/orders/${item.orderId}`)
}

onMounted(loadResults)
</script>

<template>
  <div class="space-y-5">
    <!-- HEADER -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-xl font-bold text-slate-900">Hasil Desain</h1>
        <p class="mt-1 text-sm text-slate-500">Daftar desain final yang siap atau sedang diproses produksi.</p>
      </div>

      <button
        type="button"
        :disabled="loading"
        @click="loadResults"
        class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        <RefreshCw :size="15" :class="{ 'animate-spin': loading }" />
        {{ loading ? 'Memuat...' : 'Refresh' }}
      </button>
    </div>

    <!-- ERROR -->
    <div v-if="errorMessage" class="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <AlertCircle :size="17" class="mt-0.5 shrink-0" />
      <p class="flex-1">{{ errorMessage }}</p>
      <button type="button" class="font-semibold" @click="errorMessage = ''">Tutup</button>
    </div>

    <!-- SUMMARY -->
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-lg border border-slate-200 bg-white p-3">
        <p class="text-xs text-slate-500">Item Desain</p>
        <p class="mt-1 text-xl font-bold text-slate-900">{{ totalItems }}</p>
      </div>
      <div class="rounded-lg border border-slate-200 bg-white p-3">
        <p class="text-xs text-slate-500">Kelompok Desain</p>
        <p class="mt-1 text-xl font-bold text-slate-900">{{ totalDesignGroups }}</p>
      </div>
      <div class="rounded-lg border border-slate-200 bg-white p-3">
        <p class="text-xs text-slate-500">Total Qty</p>
        <p class="mt-1 text-xl font-bold text-slate-900">{{ totalPcs.toLocaleString('id-ID') }} <span class="text-xs font-medium">pcs</span></p>
      </div>
      <div class="rounded-lg border border-slate-200 bg-white p-3">
        <p class="text-xs text-slate-500">Siap Produksi</p>
        <p class="mt-1 text-xl font-bold text-blue-600">{{ readyProductionCount }}</p>
      </div>
    </div>

    <!-- FILTER -->
    <div class="flex flex-col gap-2 sm:flex-row">
      <div class="relative flex-1">
        <Search :size="17" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          v-model="search"
          type="text"
          placeholder="Cari order, produk, SKU, toko, atau customer..."
          class="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-400"
        />
      </div>
      <select
        v-model="statusFilter"
        class="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400"
      >
        <option value="Semua">Semua Status</option>
        <option value="siap">Siap Produksi</option>
        <option value="proses">Sedang Diproduksi</option>
        <option value="selesai">Produksi Selesai</option>
        <option value="lainnya">Status Lainnya</option>
      </select>
    </div>

    <!-- LIST -->
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-semibold text-slate-800">Daftar Hasil Desain</h2>
      <span class="text-xs text-slate-500">{{ filteredItems.length }} item</span>
    </div>

    <div v-if="loading && items.length === 0" class="rounded-lg border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
      <RefreshCw :size="20" class="mx-auto mb-2 animate-spin" />
      Memuat hasil desain...
    </div>

    <div v-else-if="filteredItems.length === 0" class="rounded-lg border border-slate-200 bg-white px-4 py-12 text-center">
      <p class="mt-2 text-sm font-medium text-slate-700">Belum ada hasil desain</p>
      <p class="mt-1 text-xs text-slate-500">Item akan muncul setelah desain difinalisasi.</p>
    </div>

    <div v-else class="space-y-3">
      <article
        v-for="item in paginatedItems"
        :key="item.key"
        class="overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        <!-- ORDER INFO -->
        <div class="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" class="text-sm font-bold text-blue-700 hover:underline" @click="openOrder(item)">
                {{ item.orderNumber }}
              </button>
              <span class="rounded bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700">Desain Final</span>
              <span
                class="rounded px-2 py-1 text-[11px] font-medium"
                :class="item.productionLabel === 'Siap Produksi'
                  ? 'bg-blue-50 text-blue-700'
                  : item.productionLabel === 'Sedang Diproduksi'
                    ? 'bg-amber-50 text-amber-700'
                    : item.productionLabel === 'Produksi Selesai'
                      ? 'bg-slate-100 text-slate-600'
                      : 'bg-slate-50 text-slate-500'"
              >{{ item.productionLabel }}</span>
            </div>
            <h3 class="mt-1 truncate text-sm font-semibold text-slate-900" :title="item.product">{{ item.product }}</h3>
            <p class="mt-1 text-xs text-slate-500">
              {{ item.marketplace }} · {{ item.storeName }} · {{ item.customer }} · {{ item.orderDate }}
            </p>
            <p class="mt-1 text-xs text-slate-500">SKU: {{ item.sku }} <span class="mx-1">·</span> Kategori: {{ item.category }}</p>
          </div>

          <div class="flex shrink-0 items-center gap-4">
            <div>
              <p class="text-[11px] text-slate-500">Qty Order</p>
              <p class="text-sm font-bold text-slate-900">{{ item.qty }} pcs</p>
            </div>
            <div>
              <p class="text-[11px] text-slate-500">Kelompok</p>
              <p class="text-sm font-bold text-slate-900">{{ item.designGroupCount }}</p>
            </div>
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              @click="openOrder(item)"
            >Detail</button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-x-5 gap-y-1 bg-slate-50 px-4 py-2 text-xs text-slate-600">
          <span>Kelompok desain: <strong>{{ item.designGroupCount }}</strong></span>
          <span>Qty desain: <strong>{{ item.assignedQty }} / {{ item.qty }} pcs</strong></span>
          <span v-if="item.notes">Catatan: {{ item.notes }}</span>
        </div>
      </article>
    </div>

    <!-- PAGINATION -->
    <div
      v-if="filteredItems.length > 0"
      class="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p class="text-xs text-slate-500">
        Menampilkan
        {{ (currentPage - 1) * perPage + 1 }}–{{ Math.min(currentPage * perPage, filteredItems.length) }}
        dari {{ filteredItems.length }} item
      </p>
      <div class="flex items-center gap-2">
        <button
          type="button"
          :disabled="currentPage <= 1"
          @click="currentPage--"
          class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >Sebelumnya</button>
        <span class="text-xs font-medium text-slate-600">Halaman {{ currentPage }} / {{ totalPages }}</span>
        <button
          type="button"
          :disabled="currentPage >= totalPages"
          @click="currentPage++"
          class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >Selanjutnya</button>
      </div>
    </div>
  </div>
</template>
