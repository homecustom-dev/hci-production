<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search,
  RefreshCw,
  Palette,
  CheckCircle2,
  Package,
  Store,
  UserRound,
  ExternalLink,
  Image as ImageIcon,
  X,
  Layers3,
  CalendarDays,
  AlertCircle,
  Ruler,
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

interface DesignGroupApi {
  id: number | string
  design_number?: number | string | null
  design_qty?: number | string | null
  pin_size_mm?: number | string | null
  design_data?: Record<string, any> | null
  status?: string | null
  saved_at?: string | null
  image_endpoint?: string | null
}

interface DesignGroupView extends DesignGroupApi {
  imageUrl: string
  imageError: boolean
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
  groups: DesignGroupView[]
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
const selectedImage = ref('')
const selectedImageTitle = ref('')
const imageUrls = new Set<string>()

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

function getImageEndpoint(group: DesignGroupApi, orderId: number, itemId: number): string {
  const endpoint =
    group.image_endpoint ||
    `/ecommerce/orders/${orderId}/items/${itemId}/designs/${group.id}/image`

  // Axios sudah memakai baseURL .../api. Hindari path /api/api jika API
  // mengirim image_endpoint dalam bentuk /api/ecommerce/... .
  if (/^https?:\/\//i.test(endpoint)) return endpoint
  if (endpoint.startsWith('/api/')) return endpoint.slice(4)
  return endpoint
}

function revokeImageUrls() {
  imageUrls.forEach((url) => URL.revokeObjectURL(url))
  imageUrls.clear()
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
  items.value.reduce((total, item) => total + item.groups.length, 0),
)
const totalPcs = computed(() => items.value.reduce((total, item) => total + item.qty, 0))
const readyProductionCount = computed(
  () => items.value.filter((item) => getProductionFilterValue(item.productionStatus) === 'siap').length,
)

/* -------------------------------------------------------------------------- */
/* DATA                                                                       */
/* -------------------------------------------------------------------------- */

async function loadItemDesigns(order: BackendOrder, item: BackendOrderItem): Promise<DesignItemView | null> {
  const orderId = toNumber(order.id)
  const itemId = toNumber(item.id)

  if (!orderId || !itemId) return null

  const response = await api.get(`/ecommerce/orders/${orderId}/items/${itemId}/designs`)
  const payload = extractDesignPayload(response.data)
  const rawGroups: DesignGroupApi[] = Array.isArray(payload?.groups) ? payload.groups : []

  // Hanya hasil desain final yang ditampilkan di halaman ini.
  const finalized = Boolean(payload?.is_finalized) || isDesignCompleted(payload?.design_status) || isDesignCompleted(item.design_status)
  if (!finalized || rawGroups.length === 0) return null

  const groups = await Promise.all(
    rawGroups.map(async (group): Promise<DesignGroupView> => {
      try {
        const imageResponse = await api.get(getImageEndpoint(group, orderId, itemId), {
          responseType: 'blob',
        })
        const imageUrl = URL.createObjectURL(imageResponse.data)
        imageUrls.add(imageUrl)

        return {
          ...group,
          imageUrl,
          imageError: false,
        }
      } catch (error) {
        console.warn('[DESIGN RESULT] Gagal memuat gambar desain:', error)
        return {
          ...group,
          imageUrl: '',
          imageError: true,
        }
      }
    }),
  )

  const assignedQty = toNumber(payload?.assigned_qty) || groups.reduce((sum, group) => sum + toNumber(group.design_qty), 0)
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
    groups,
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
  selectedImage.value = ''
  revokeImageUrls()

  try {
    const response = await api.get('/ecommerce/orders', {
      params: { per_page: 100 },
    })

    const orders = extractOrders(response.data)
    if (!orders) {
      console.error('[DESIGN RESULT] Format response tidak dikenali:', response.data)
      throw new Error('Format response API order tidak dikenali.')
    }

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

function previewImage(group: DesignGroupView, productName: string) {
  if (!group.imageUrl) return
  selectedImage.value = group.imageUrl
  selectedImageTitle.value = `${productName} - Desain ${group.design_number ?? '-'}`
}

function closePreview() {
  selectedImage.value = ''
  selectedImageTitle.value = ''
}

onMounted(loadResults)
onUnmounted(() => {
  revokeImageUrls()
})
</script>

<template>
  <div class="space-y-6">
    <!-- HEADER -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-3">
        <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
          <CheckCircle2 :size="21" />
        </div>
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Hasil Desain</h1>
          <p class="mt-1 text-sm text-slate-500">
            Lihat desain final yang sudah disimpan dan siap diteruskan ke bagian produksi.
          </p>
        </div>
      </div>

      <button
        type="button"
        :disabled="loading"
        @click="loadResults"
        class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw :size="16" :class="{ 'animate-spin': loading }" />
        {{ loading ? 'Memuat...' : 'Refresh' }}
      </button>
    </div>

    <!-- ERROR -->
    <div
      v-if="errorMessage"
      class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <AlertCircle :size="18" class="mt-0.5 shrink-0" />
      <div class="flex-1">{{ errorMessage }}</div>
      <button type="button" class="font-semibold underline" @click="errorMessage = ''">Tutup</button>
    </div>

    <!-- SUMMARY -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-medium text-slate-500">Item Desain Final</p>
            <p class="mt-2 text-2xl font-bold text-slate-900">{{ totalItems }}</p>
            <p class="mt-1 text-xs text-slate-500">Sudah difinalisasi</p>
          </div>
          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Package :size="20" />
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-medium text-slate-500">Total Kelompok Desain</p>
            <p class="mt-2 text-2xl font-bold text-slate-900">{{ totalDesignGroups }}</p>
            <p class="mt-1 text-xs text-slate-500">Gambar desain tersimpan</p>
          </div>
          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Layers3 :size="20" />
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-medium text-slate-500">Total Kuantitas</p>
            <p class="mt-2 text-2xl font-bold text-slate-900">{{ totalPcs.toLocaleString('id-ID') }}</p>
            <p class="mt-1 text-xs text-slate-500">Pcs desain final</p>
          </div>
          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Palette :size="20" />
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-medium text-slate-500">Siap Produksi</p>
            <p class="mt-2 text-2xl font-bold text-blue-600">{{ readyProductionCount }}</p>
            <p class="mt-1 text-xs text-slate-500">Menunggu proses produksi</p>
          </div>
          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <CheckCircle2 :size="20" />
          </div>
        </div>
      </div>
    </div>

    <!-- FILTERS -->
    <div class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
      <div class="relative flex-1">
        <Search :size="18" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          v-model="search"
          type="text"
          placeholder="Cari nomor order, produk, SKU, toko, atau customer..."
          class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
        />
      </div>

      <div class="flex items-center gap-2">
        <label for="design-result-filter" class="whitespace-nowrap text-sm font-medium text-slate-500">Status produksi:</label>
        <select
          id="design-result-filter"
          v-model="statusFilter"
          class="min-w-48 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
        >
          <option value="Semua">Semua</option>
          <option value="siap">Siap Produksi</option>
          <option value="proses">Sedang Diproduksi</option>
          <option value="selesai">Produksi Selesai</option>
          <option value="lainnya">Status Lainnya</option>
        </select>
      </div>
    </div>

    <!-- RESULTS -->
    <div class="space-y-4">
      <div class="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="font-semibold text-slate-900">Daftar Hasil Desain</h2>
          <p class="mt-1 text-xs text-slate-500">{{ filteredItems.length }} item ditampilkan</p>
        </div>
        <span class="text-xs text-slate-400">Gambar desain diambil dari hasil final tiap item order</span>
      </div>

      <div v-if="loading && items.length === 0" class="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
        <RefreshCw :size="24" class="animate-spin text-slate-400" />
        <p class="mt-3 text-sm font-medium text-slate-600">Memuat hasil desain...</p>
      </div>

      <div v-else-if="filteredItems.length === 0" class="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <ImageIcon :size="25" />
        </div>
        <h3 class="mt-4 text-base font-semibold text-slate-800">Belum ada hasil desain</h3>
        <p class="mt-1 max-w-md text-sm text-slate-500">
          Item akan muncul di sini setelah desain disimpan dan difinalisasi dari Studio Pin, Ganci, atau Kipas.
        </p>
      </div>

      <article
        v-for="item in filteredItems"
        :key="item.key"
        class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <!-- ITEM HEADER -->
        <div class="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                class="font-semibold text-slate-900 transition hover:text-blue-700"
                @click="openOrder(item)"
              >
                {{ item.orderNumber }}
              </button>
              <span class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                Desain Final
              </span>
              <span
                class="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                :class="item.productionLabel === 'Siap Produksi'
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : item.productionLabel === 'Sedang Diproduksi'
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : item.productionLabel === 'Produksi Selesai'
                      ? 'border-slate-200 bg-slate-100 text-slate-700'
                      : 'border-slate-200 bg-white text-slate-500'"
              >
                {{ item.productionLabel }}
              </span>
            </div>

            <h3 class="mt-2 text-base font-bold text-slate-900">{{ item.product }}</h3>
            <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>SKU: {{ item.sku }}</span>
              <span>Kategori: {{ item.category }}</span>
              <span class="inline-flex items-center gap-1"><CalendarDays :size="13" /> {{ item.orderDate }}</span>
              <span>{{ item.marketplace }}</span>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-3 lg:justify-end">
            <div class="rounded-xl bg-slate-50 px-4 py-2.5 text-center">
              <p class="text-[11px] font-medium text-slate-500">Qty Order</p>
              <p class="mt-0.5 text-lg font-bold text-slate-900">{{ item.qty }} <span class="text-xs font-medium text-slate-500">pcs</span></p>
            </div>
            <div class="rounded-xl bg-slate-50 px-4 py-2.5 text-center">
              <p class="text-[11px] font-medium text-slate-500">Kelompok Desain</p>
              <p class="mt-0.5 text-lg font-bold text-slate-900">{{ item.groups.length }}</p>
            </div>
            <button
              type="button"
              @click="openOrder(item)"
              class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Detail Order
              <ExternalLink :size="13" />
            </button>
          </div>
        </div>

        <!-- CUSTOMER / ALLOCATION INFO -->
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
          <span class="inline-flex items-center gap-2"><Store :size="14" class="text-slate-400" /> {{ item.storeName }}</span>
          <span class="inline-flex items-center gap-2"><UserRound :size="14" class="text-slate-400" /> {{ item.customer }}</span>
          <span class="inline-flex items-center gap-2"><CheckCircle2 :size="14" class="text-emerald-600" /> Qty desain: {{ item.assignedQty }} / {{ item.qty }} pcs</span>
          <span v-if="item.notes" class="max-w-xl truncate">Catatan: {{ item.notes }}</span>
        </div>

        <!-- DESIGN GROUP GALLERY -->
        <div class="p-5">
          <div class="mb-3 flex items-center justify-between">
            <h4 class="text-sm font-semibold text-slate-800">File Hasil Desain</h4>
            <span class="text-xs text-slate-400">Klik gambar untuk memperbesar</span>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            <div
              v-for="group in item.groups"
              :key="String(group.id)"
              class="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <button
                type="button"
                class="group relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-slate-50"
                :disabled="!group.imageUrl"
                @click="previewImage(group, item.product)"
              >
                <img
                  v-if="group.imageUrl"
                  :src="group.imageUrl"
                  :alt="`Desain ${group.design_number ?? ''} ${item.product}`"
                  class="h-full w-full object-contain p-3 transition duration-200 group-hover:scale-[1.03]"
                />
                <div v-else class="flex flex-col items-center gap-2 px-4 text-center text-slate-400">
                  <ImageIcon :size="28" />
                  <span class="text-xs">{{ group.imageError ? 'Gambar tidak dapat dimuat' : 'Preview tidak tersedia' }}</span>
                </div>
                <span class="absolute right-2 top-2 rounded-lg bg-slate-900/75 px-2 py-1 text-[10px] font-semibold text-white">
                  Desain {{ group.design_number ?? '-' }}
                </span>
              </button>

              <div class="space-y-2 p-3">
                <div class="flex items-center justify-between gap-2">
                  <p class="text-sm font-semibold text-slate-800">Desain {{ group.design_number ?? '-' }}</p>
                  <span class="rounded-lg bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">
                    {{ toNumber(group.design_qty) }} pcs
                  </span>
                </div>
                <div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span v-if="group.pin_size_mm" class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1">
                    <Ruler :size="12" /> {{ group.pin_size_mm }} mm
                  </span>
                  <span
                    v-if="group.design_data?.shape"
                    class="rounded-md bg-slate-100 px-2 py-1 capitalize"
                  >
                    {{ group.design_data.shape }}
                  </span>
                  <span
                    v-if="group.design_data?.width_mm || group.design_data?.height_mm"
                    class="rounded-md bg-slate-100 px-2 py-1"
                  >
                    {{ group.design_data.width_mm ?? '-' }} × {{ group.design_data.height_mm ?? '-' }} mm
                  </span>
                </div>
                <p class="text-[11px] text-slate-400">
                  Disimpan: {{ formatDateTime(group.saved_at) }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>

    <!-- IMAGE PREVIEW MODAL -->
    <div
      v-if="selectedImage"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
      @click.self="closePreview"
      @keydown.esc="closePreview"
    >
      <div class="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div class="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3">
          <p class="truncate text-sm font-semibold text-slate-800">{{ selectedImageTitle }}</p>
          <button
            type="button"
            aria-label="Tutup preview"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            @click="closePreview"
          >
            <X :size="19" />
          </button>
        </div>
        <div class="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          <img :src="selectedImage" :alt="selectedImageTitle" class="max-h-[78vh] max-w-full object-contain" />
        </div>
      </div>
    </div>
  </div>
</template>