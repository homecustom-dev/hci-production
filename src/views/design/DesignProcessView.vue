<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search,
  RefreshCw,
  Palette,
  CheckCircle2,
  Package,
  Store,
  UserRound,
  ArrowRight,
  Layers3,
  AlertCircle,
  ExternalLink,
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

interface ProcessRow {
  key: string
  orderId: number
  itemId: number | null
  orderNumber: string
  marketplace: string
  storeName: string
  customer: string
  product: string
  sku: string
  category: string
  qty: number
  status: 'Proses Desain'
  orderDate: string
  notes: string
  studio: 'pin' | 'ganci' | 'kipas' | null
}

/* -------------------------------------------------------------------------- */
/* STATE                                                                      */
/* -------------------------------------------------------------------------- */

const router = useRouter()

const search = ref('')
const currentPage = ref(1)
const itemsPerPage = 10
const orders = ref<BackendOrder[]>([])
const loading = ref(false)
const errorMessage = ref('')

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
  const sources = [
    order.items,
    order.order_items,
    order.ecommerce_order_items,
  ]

  for (const source of sources) {
    if (Array.isArray(source)) {
      return source
    }

    if (source && Array.isArray(source.data)) {
      return source.data
    }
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
  return (
    item.product_sku ||
    item.product?.product_sku ||
    item.product?.sku ||
    '-'
  )
}

function isDesignProcessStatus(value?: string | null): boolean {
  const status = normalize(value)

  return [
    'proses_desain',
    'design_process',
    'sedang_desain',
    'in_design',
  ].includes(status)
}

function isProductionStatus(value?: string | null): boolean {
  const status = normalize(value)

  return [
    'menunggu_produksi',
    'waiting_production',
    'belum_produksi',
    'proses_produksi',
    'production_process',
    'in_production',
    'selesai',
    'completed',
    'done',
  ].includes(status)
}

function getStudio(
  item: BackendOrderItem,
): 'pin' | 'ganci' | 'kipas' | null {
  const categoryCode = normalize(
    item.category?.code ||
      item.category?.slug ||
      item.product_category?.code ||
      item.product_category?.slug ||
      item.product?.category?.code ||
      item.product?.category?.slug,
  )

  const category = normalize(getCategory(item))
  const product = normalize(getProductName(item))

  const identity = `${categoryCode} ${category} ${product}`

  if (
    /(^|_)(pin|button_pin)(_|$)/.test(identity) ||
    identity.includes('pin_custom')
  ) {
    return 'pin'
  }

  if (
    identity.includes('kipas') ||
    identity.includes('kerang')
  ) {
    return 'kipas'
  }

  if (
    identity.includes('ganci') ||
    identity.includes('gantungan_kunci') ||
    identity.includes('keychain') ||
    identity.includes('key_ring')
  ) {
    return 'ganci'
  }

  return null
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

  if (Number.isNaN(date.getTime())) {
    return '-'
  }

  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/*
 * Mengikuti struktur response API yang digunakan oleh halaman Queue.
 */
function extractOrders(responseData: any): BackendOrder[] | null {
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

/* -------------------------------------------------------------------------- */
/* DATA                                                                       */
/* -------------------------------------------------------------------------- */

const processRows = computed<ProcessRow[]>(() => {
  const rows: ProcessRow[] = []

  for (const order of orders.value) {
    const orderId = toNumber(order.id)

    const items = getOrderItems(order)

    const orderDate = formatDate(
      order.ordered_at ||
        order.imported_at ||
        order.created_at,
    )

    items.forEach((item, index) => {
      /*
       * HANYA ambil item yang sedang proses desain.
       *
       * Jangan menggunakan order.design_status sebagai pengganti
       * item.design_status, karena satu order bisa memiliki banyak item
       * dengan status desain berbeda.
       */
if (
  !isDesignProcessStatus(
    item.design_status || order.design_status
  )
) {
  return
}

      /*
       * Status desain menjadi acuan halaman ini.
       * Jangan menyembunyikan item hanya karena production_status sudah terisi;
       * pada sebagian data, status produksi dapat terisi lebih awal.
       */

      rows.push({
        key: `${orderId}-${item.id ?? index}`,

        orderId,

        itemId:
          item.id == null
            ? null
            : toNumber(item.id),

        orderNumber:
          order.order_number ||
          `ORDER-${orderId}`,

        marketplace:
          formatMarketplace(order.marketplace),

        storeName:
          order.store_name || '-',

        customer:
          order.customer_name || '-',

        product:
          getProductName(item),

        sku:
          getProductSku(item),

        category:
          getCategory(item) || '-',

        qty:
          toNumber(item.qty),

        status:
          'Proses Desain',

        orderDate,

        notes:
          item.notes || '',

        studio:
          getStudio(item),
      })
    })
  }

  return rows
})

const filteredRows = computed(() => {
  const keyword = search.value
    .trim()
    .toLowerCase()

  return processRows.value.filter((row) => {
    if (!keyword) {
      return true
    }

    return (
      row.orderNumber.toLowerCase().includes(keyword) ||
      row.product.toLowerCase().includes(keyword) ||
      row.sku.toLowerCase().includes(keyword) ||
      row.category.toLowerCase().includes(keyword) ||
      row.customer.toLowerCase().includes(keyword) ||
      row.storeName.toLowerCase().includes(keyword) ||
      row.marketplace.toLowerCase().includes(keyword)
    )
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / itemsPerPage)))
const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage
  return filteredRows.value.slice(start, start + itemsPerPage)
})
const paginationStart = computed(() =>
  filteredRows.value.length === 0 ? 0 : (currentPage.value - 1) * itemsPerPage + 1,
)
const paginationEnd = computed(() =>
  Math.min(currentPage.value * itemsPerPage, filteredRows.value.length),
)

watch(search, () => {
  currentPage.value = 1
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})

function goToPage(page: number) {
  currentPage.value = Math.min(Math.max(1, page), totalPages.value)
}

const totalQty = computed(() => {
  return processRows.value.reduce(
    (total, row) => total + row.qty,
    0,
  )
})

/* -------------------------------------------------------------------------- */
/* API                                                                        */
/* -------------------------------------------------------------------------- */

async function loadProcess() {
  loading.value = true
  currentPage.value = 1
  errorMessage.value = ''

  try {
    // Ambil seluruh order dari Laravel (maksimal 100 order per request).
    // Pagination 10 item hanya berlaku pada tampilan Proses Desain.
    const allOrders: BackendOrder[] = []
    let page = 1
    let lastPage = 1

    do {
      const response = await api.get('/ecommerce/orders', {
        params: {
          per_page: 100,
          page,
        },
      })

      const result = extractOrders(response.data)

      if (!result) {
        console.error(
          '[DESIGN PROCESS] Format response tidak dikenali:',
          response.data,
        )

        throw new Error(
          'Format response API order tidak dikenali.',
        )
      }

      allOrders.push(...result)

      const paginator = response.data?.data
      lastPage = Number(paginator?.last_page ?? 1)
      if (!Number.isFinite(lastPage) || lastPage < 1) lastPage = 1
      page += 1

      // Jika API mengembalikan array biasa (bukan paginator), cukup satu request.
      if (!Array.isArray(paginator?.data) || result.length === 0) break
    } while (page <= lastPage)

    orders.value = allOrders
  } catch (error: any) {
    console.error(
      '[DESIGN PROCESS] Gagal memuat proses desain:',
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
    } else if (error?.response?.status >= 500) {
      errorMessage.value =
        error?.response?.data?.message ||
        'Terjadi kesalahan pada server Laravel.'
    } else if (error?.message === 'Network Error') {
      errorMessage.value =
        'Tidak dapat terhubung ke server Laravel. Pastikan API sedang berjalan.'
    } else {
      errorMessage.value =
        error?.response?.data?.message ||
        error?.message ||
        'Gagal memuat proses desain.'
    }
  } finally {
    loading.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* ACTIONS                                                                    */
/* -------------------------------------------------------------------------- */

function openStudio(row: ProcessRow) {
  if (!row.itemId) {
    errorMessage.value =
      'ID item order tidak ditemukan. Pastikan API mengirimkan items.id.'

    return
  }

  if (!row.studio) {
    errorMessage.value =
      `Studio desain untuk produk "${row.product}" belum tersedia.`

    return
  }

  router.push({
    path: `/design/${row.studio}/${row.orderId}`,
    query: {
      item: String(row.itemId),
    },
  })
}

function openOrder(row: ProcessRow) {
  router.push(`/orders/${row.orderId}`)
}

onMounted(loadProcess)
</script>

<template>
  <div class="space-y-6">

    <!-- HEADER -->
    <div
      class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex items-center gap-3">

        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white"
        >
          <Palette :size="21" />
        </div>

        <div>
          <h1
            class="text-2xl font-bold tracking-tight text-slate-900"
          >
            Proses Desain
          </h1>

          <p class="mt-1 text-sm text-slate-500">
            Kelola item order yang sedang dikerjakan dalam proses desain.
          </p>
        </div>

      </div>

      <button
        type="button"
        :disabled="loading"
        @click="loadProcess"
        class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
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
      class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <AlertCircle
        :size="18"
        class="mt-0.5 shrink-0"
      />

      <div class="flex-1">
        {{ errorMessage }}
      </div>

      <button
        type="button"
        class="font-semibold underline"
        @click="errorMessage = ''"
      >
        Tutup
      </button>
    </div>

    <!-- SUMMARY -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">

      <!-- TOTAL ITEM -->
      <div
        class="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm"
      >
        <div class="flex items-center justify-between">

          <div>
            <p class="text-sm font-medium text-slate-500">
              Total Item Proses Desain
            </p>

            <p class="mt-2 text-2xl font-bold text-blue-600">
              {{ processRows.length }}
            </p>

            <p class="mt-1 text-xs text-slate-500">
              Berdasarkan item produk
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"
          >
            <Layers3 :size="20" />
          </div>

        </div>
      </div>

      <!-- TOTAL QTY -->
      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div class="flex items-center justify-between">

          <div>
            <p class="text-sm font-medium text-slate-500">
              Total Qty
            </p>

            <p class="mt-2 text-2xl font-bold text-slate-900">
              {{ totalQty }}
            </p>

            <p class="mt-1 text-xs text-slate-500">
              Total pcs yang sedang didesain
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
          >
            <Package :size="20" />
          </div>

        </div>
      </div>

    </div>

    <!-- FILTER -->
    <div
      class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center"
    >

      <div class="relative flex-1">

        <Search
          :size="18"
          class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />

        <input
          v-model="search"
          type="text"
          placeholder="Cari nomor order, produk, SKU, toko, atau customer..."
          class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
        />

      </div>

    </div>

    <!-- TABLE -->
    <div
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >

      <div
        class="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>

          <h2 class="font-semibold text-slate-900">
            Daftar Proses Desain
          </h2>

          <p class="mt-1 text-xs text-slate-500">
            {{ paginationStart }}–{{ paginationEnd }} dari {{ filteredRows.length }} item ·
            {{ totalQty }} pcs sedang diproses
          </p>

        </div>
      </div>

      <!-- LOADING -->
      <div
        v-if="loading && orders.length === 0"
        class="flex flex-col items-center justify-center px-6 py-16 text-center"
      >
        <RefreshCw
          :size="24"
          class="animate-spin text-slate-400"
        />

        <p class="mt-3 text-sm font-medium text-slate-600">
          Memuat proses desain...
        </p>
      </div>

      <!-- EMPTY -->
      <div
        v-else-if="filteredRows.length === 0"
        class="flex flex-col items-center justify-center px-6 py-16 text-center"
      >

        <div
          class="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"
        >
          <Package :size="25" />
        </div>

        <h3
          class="mt-4 text-base font-semibold text-slate-800"
        >
          Tidak ada proses desain
        </h3>

        <p
          class="mt-1 max-w-md text-sm text-slate-500"
        >
          Belum ada item dengan status Proses Desain,
          atau tidak ada hasil yang cocok dengan pencarian.
        </p>

      </div>

      <!-- TABLE DATA -->
      <div
        v-else
        class="overflow-x-auto"
      >

        <table class="w-full min-w-[1050px] text-left">

          <thead
            class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            <tr>

              <th class="px-5 py-3">
                Order / Tanggal
              </th>

              <th class="px-5 py-3">
                Produk
              </th>

              <th class="px-5 py-3">
                Toko / Customer
              </th>

              <th class="px-5 py-3 text-center">
                Qty
              </th>

              <th class="px-5 py-3">
                Status Desain
              </th>

              <th class="px-5 py-3">
                Studio
              </th>

              <th class="px-5 py-3 text-right">
                Aksi
              </th>

            </tr>
          </thead>

          <tbody
            class="divide-y divide-slate-100"
          >

            <tr
              v-for="row in paginatedRows"
              :key="row.key"
              class="transition hover:bg-slate-50/70"
            >

              <!-- ORDER -->
              <td class="px-5 py-4 align-top">

                <button
                  type="button"
                  class="font-semibold text-slate-900 transition hover:text-blue-700"
                  @click="openOrder(row)"
                >
                  {{ row.orderNumber }}
                </button>

                <div class="mt-1 text-xs text-slate-500">
                  {{ row.orderDate }}
                </div>

                <div class="mt-1 text-xs text-slate-400">
                  {{ row.marketplace }}
                </div>

              </td>

              <!-- PRODUCT -->
              <td class="px-5 py-4 align-top">

                <p
                  class="truncate max-w-xs font-semibold text-slate-800"
                >
                  {{ row.product }}
                </p>

                <p class="mt-1 text-xs text-slate-500">
                  SKU: {{ row.sku }}
                </p>

                <p class="mt-1 text-xs text-slate-400">
                  Kategori: {{ row.category }}
                </p>

              </td>

              <!-- STORE / CUSTOMER -->
              <td class="px-5 py-4 align-top">

                <div
                  class="flex items-center gap-2 text-sm text-slate-700"
                >
                  <Store
                    :size="14"
                    class="shrink-0 text-slate-400"
                  />

                  <span>
                    {{ row.storeName }}
                  </span>
                </div>

                <div
                  class="mt-2 flex items-center gap-2 text-xs text-slate-500"
                >
                  <UserRound
                    :size="13"
                    class="shrink-0 text-slate-400"
                  />

                  <span>
                    {{ row.customer }}
                  </span>
                </div>

              </td>

              <!-- QTY -->
              <td
                class="px-5 py-4 text-center align-top"
              >

                <span
                  class="inline-flex min-w-12 items-center justify-center rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-800"
                >
                  {{ row.qty }}
                </span>

                <p class="mt-1 text-[11px] text-slate-400">
                  pcs
                </p>

              </td>

              <!-- STATUS -->
              <td class="px-5 py-4 align-top">

                <span
                  class="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"
                >
                  <Palette :size="13" />

                  Proses Desain
                </span>

                <p
                  v-if="row.notes"
                  class="mt-2 max-w-xs text-xs text-slate-500"
                >
                  {{ row.notes }}
                </p>

              </td>

              <!-- STUDIO -->
              <td class="px-5 py-4 align-top">

                <span
                  v-if="row.studio === 'pin'"
                  class="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  Studio Pin
                </span>

                <span
                  v-else-if="row.studio === 'kipas'"
                  class="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  Studio Kipas
                </span>

                <span
                  v-else-if="row.studio === 'ganci'"
                  class="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  Studio Ganci
                </span>

                <span
                  v-else
                  class="text-xs text-amber-700"
                >
                  Studio belum tersedia
                </span>

              </td>

              <!-- ACTION -->
              <td
                class="px-5 py-4 text-right align-top"
              >

                <button
                  v-if="row.studio"
                  type="button"
                  @click="openStudio(row)"
                  class="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
                >
                  Lanjutkan Desain

                  <ArrowRight :size="14" />
                </button>

                <button
                  v-else
                  type="button"
                  @click="openOrder(row)"
                  class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Detail Order

                  <ExternalLink :size="13" />
                </button>

              </td>

            </tr>

          </tbody>

        </table>

      </div>

      <!-- FOOTER -->
      <div
        v-if="!loading && filteredRows.length > 0"
        class="flex flex-col gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="text-xs text-slate-500">
          Menampilkan {{ paginationStart }}–{{ paginationEnd }} dari {{ filteredRows.length }} item hasil pencarian
          ({{ processRows.length }} total item proses desain).
        </p>
        <div class="flex items-center justify-end gap-2">
          <button
            type="button"
            @click="goToPage(currentPage - 1)"
            :disabled="currentPage === 1"
            class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <span class="min-w-20 text-center text-xs font-medium text-slate-600">
            Halaman {{ currentPage }} / {{ totalPages }}
          </span>
          <button
            type="button"
            @click="goToPage(currentPage + 1)"
            :disabled="currentPage === totalPages"
            class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>
      </div>

    </div>

  </div>
</template>