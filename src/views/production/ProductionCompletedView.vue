<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search,
  Eye,
  Package,
  CheckCircle2,
  RefreshCw,
  Store,
  User,
  ShoppingBag,
} from 'lucide-vue-next'
import api from '@/services/api'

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
  ecommerce_order_id?: number | string | null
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

  design_image_path?: string | null
  pin_size_mm?: number | string | null
  design_data?: any
  designed_at?: string | null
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

  total_price?: number | string | null

  notes?: string | null

  ordered_at?: string | null
  imported_at?: string | null
  created_at?: string | null
  updated_at?: string | null

  items?:
    | BackendOrderItem[]
    | {
        data?: BackendOrderItem[]
      }
    | null

  order_items?:
    | BackendOrderItem[]
    | {
        data?: BackendOrderItem[]
      }
    | null

  ecommerce_order_items?:
    | BackendOrderItem[]
    | {
        data?: BackendOrderItem[]
      }
    | null
}

interface CompletedRow {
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
  price: number
  totalPrice: number

  status: string
  productionStatus: string

  orderDate: string
  orderDateRaw: string

  courier: string
  resi: string
}

/* -------------------------------------------------------------------------- */
/* STATE                                                                      */
/* -------------------------------------------------------------------------- */

const router = useRouter()

const search = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const currentPage = ref(1)
const itemsPerPage = 10
const orders = ref<BackendOrder[]>([])

const loading = ref(false)
const errorMessage = ref('')

/* -------------------------------------------------------------------------- */
/* STATUS                                                                     */
/* -------------------------------------------------------------------------- */

function normalizeStatus(
  value?: string | null,
): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
}

function isCompleted(
  value?: string | null,
): boolean {
  const status =
    normalizeStatus(value)

  return [
    'selesai',
    'completed',
    'done',
    'production_completed',
  ].includes(status)
}

/* -------------------------------------------------------------------------- */
/* FORMATTERS                                                                 */
/* -------------------------------------------------------------------------- */

function formatMarketplace(
  marketplace?: string | null,
): string {
  if (!marketplace) {
    return '-'
  }

  switch (
    marketplace.toLowerCase()
  ) {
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

function getDateInputValue(date?: string | null): string {
  if (!date) return ''

  // API ISO timestamps start with YYYY-MM-DD; preserve the server's calendar date.
  const value = String(date)
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10)
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''

  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const day = String(parsed.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDate(
  date?: string | null,
): string {
  if (!date) {
    return '-'
  }

  const parsed =
    new Date(date)

  if (
    Number.isNaN(
      parsed.getTime(),
    )
  ) {
    return '-'
  }

  return parsed.toLocaleDateString(
    'id-ID',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    },
  )
}

function formatRupiah(
  value:
    | number
    | string
    | null
    | undefined,
): string {
  const number =
    Number(value ?? 0)

  if (
    !Number.isFinite(number)
  ) {
    return 'Rp0'
  }

  return new Intl.NumberFormat(
    'id-ID',
    {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    },
  ).format(number)
}

function toNumber(
  value:
    | number
    | string
    | null
    | undefined,
): number {
  const parsed =
    Number(value ?? 0)

  return Number.isFinite(
    parsed,
  )
    ? parsed
    : 0
}

/* -------------------------------------------------------------------------- */
/* NORMALIZE ORDER ITEMS                                                      */
/* -------------------------------------------------------------------------- */

function getOrderItems(
  order: BackendOrder,
): BackendOrderItem[] {
  const possibleItems = [
    order.items,
    order.order_items,
    order.ecommerce_order_items,
  ]

  for (
    const value of possibleItems
  ) {
    if (
      Array.isArray(value)
    ) {
      return value
    }

    if (
      value &&
      Array.isArray(
        value.data,
      )
    ) {
      return value.data
    }
  }

  return []
}

/* -------------------------------------------------------------------------- */
/* PRODUCT HELPERS                                                            */
/* -------------------------------------------------------------------------- */

function getProductName(
  item: BackendOrderItem,
): string {
  return (
    item.product_name ||
    item.product?.product_name ||
    item.product?.name ||
    item.category?.name ||
    item.product_category?.name ||
    'Produk tidak diketahui'
  )
}

function getProductSku(
  item: BackendOrderItem,
): string {
  return (
    item.product_sku ||
    item.product?.product_sku ||
    item.product?.sku ||
    '-'
  )
}

function getProductCategory(
  item: BackendOrderItem,
): string {
  return (
    item.category?.name ||
    item.category?.category_name ||
    item.product_category?.name ||
    item.product_category?.category_name ||
    '-'
  )
}

/* -------------------------------------------------------------------------- */
/* MAP COMPLETED ITEMS                                                        */
/* -------------------------------------------------------------------------- */

const completedRows =
  computed<CompletedRow[]>(() => {
    const result: CompletedRow[] =
      []

    for (
      const order of orders.value
    ) {
      const orderId =
        toNumber(order.id)

      const items =
        getOrderItems(order)

      /*
       * PENTING:
       *
       * Yang dicek adalah:
       *
       * item.production_status
       *
       * bukan:
       *
       * order.production_status
       */
      const finishedItems =
        items.filter(
          (item) =>
            isCompleted(
              item.production_status,
            ),
        )

      /*
       * Kalau tidak ada item selesai,
       * order tidak masuk halaman ini.
       */
      if (
        finishedItems.length === 0
      ) {
        continue
      }

      const rawOrderDate =
        order.ordered_at ||
        order.imported_at ||
        order.created_at ||
        ''

      const orderDate = formatDate(rawOrderDate)
      const orderDateRaw = getDateInputValue(rawOrderDate)

      finishedItems.forEach(
        (
          item,
          index,
        ) => {
          result.push({
            key: `${orderId}-${item.id ?? index}`,

            orderId,

            itemId:
              item.id == null
                ? null
                : toNumber(
                    item.id,
                  ),

            itemNumber:
              index + 1,

            itemCount:
              finishedItems.length,

            orderNumber:
              order.order_number ||
              '-',

            marketplace:
              formatMarketplace(
                order.marketplace,
              ),

            storeName:
              order.store_name ||
              '-',

            product:
              getProductName(
                item,
              ),

            productSku:
              getProductSku(
                item,
              ),

            productCategory:
              getProductCategory(
                item,
              ),

            customer:
              order.customer_name ||
              '-',

            qty:
              toNumber(
                item.qty,
              ),

            price:
              toNumber(
                item.price,
              ),

            totalPrice:
              toNumber(
                item.total_price,
              ),

            status:
              'Selesai',

            productionStatus:
              item.production_status ||
              '',

            orderDate,
            orderDateRaw,

            courier:
              order.courier ||
              '',

            resi:
              order.resi ||
              '',
          })
        },
      )
    }

    return result
  })

/* -------------------------------------------------------------------------- */
/* SEARCH                                                                     */
/* -------------------------------------------------------------------------- */

const filteredRows =
  computed(() => {
    const keyword =
      search.value
        .trim()
        .toLowerCase()

    return completedRows.value.filter((row) => {
      const matchesKeyword =
        !keyword ||
        row.orderNumber.toLowerCase().includes(keyword) ||
        row.product.toLowerCase().includes(keyword) ||
        row.productSku.toLowerCase().includes(keyword) ||
        row.productCategory.toLowerCase().includes(keyword) ||
        row.customer.toLowerCase().includes(keyword) ||
        row.storeName.toLowerCase().includes(keyword) ||
        row.marketplace.toLowerCase().includes(keyword) ||
        row.resi.toLowerCase().includes(keyword)

      // YYYY-MM-DD dapat dibandingkan secara leksikografis untuk rentang tanggal.
      const matchesFrom =
        !dateFrom.value ||
        (!!row.orderDateRaw && row.orderDateRaw >= dateFrom.value)

      const matchesTo =
        !dateTo.value ||
        (!!row.orderDateRaw && row.orderDateRaw <= dateTo.value)

      return matchesKeyword && matchesFrom && matchesTo
    })
  })


const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredRows.value.length / itemsPerPage)),
)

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

watch([search, dateFrom, dateTo], () => {
  currentPage.value = 1
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})

function goToPage(page: number) {
  currentPage.value = Math.min(Math.max(1, page), totalPages.value)
}

/* -------------------------------------------------------------------------- */
/* SUMMARY                                                                    */
/* -------------------------------------------------------------------------- */

const completedItemCount =
  computed(() => {
    return completedRows.value.length
  })

const completedQty =
  computed(() => {
    return completedRows.value.reduce(
      (
        total,
        row,
      ) => {
        return (
          total +
          row.qty
        )
      },
      0,
    )
  })

const completedOrderCount =
  computed(() => {
    return new Set(
      completedRows.value.map(
        (row) =>
          row.orderId,
      ),
    ).size
  })

/* -------------------------------------------------------------------------- */
/* LOAD ORDERS                                                                */
/* -------------------------------------------------------------------------- */

function extractOrders(
  responseData: any,
): BackendOrder[] | null {
  /*
   * SAMA PERSIS DENGAN PAGE
   * YANG KAMU KIRIM.
   *
   * Laravel paginator:
   *
   * response.data.data
   *
   * berisi array order.
   */
  if (
    Array.isArray(
      responseData?.data?.data,
    )
  ) {
    return responseData.data.data
  }

  /*
   * Fallback
   */
  if (
    Array.isArray(
      responseData?.data,
    )
  ) {
    return responseData.data
  }

  if (
    Array.isArray(
      responseData?.orders,
    )
  ) {
    return responseData.orders
  }

  if (
    Array.isArray(
      responseData,
    )
  ) {
    return responseData
  }

  return null
}

async function loadOrders() {
  loading.value = true
  errorMessage.value = ''

  try {
    /*
     * PAKAI api DARI:
     *
     * @/services/api
     *
     * bukan axios langsung.
     */
    // Ambil seluruh halaman Laravel, maksimal 100 order per request.
    // Daftar selesai dan ringkasan tidak akan terpotong pada 100 order pertama.
    const allOrders: BackendOrder[] = []
    let page = 1
    let lastPage = 1

    do {
      const response = await api.get('/ecommerce/orders', {
        params: { per_page: 100, page },
      })

      if (page === 1) {
        console.log('[COMPLETED] API RESPONSE:', response.data)
      }

      const pageOrders = extractOrders(response.data)
      if (!pageOrders) {
        console.error('[COMPLETED] Format response API tidak dikenali:', response.data)
        throw new Error('Format response API order tidak dikenali.')
      }

      allOrders.push(...pageOrders)

      const paginator = response.data?.data
      lastPage = Number(paginator?.last_page ?? 1)
      if (!Number.isFinite(lastPage) || lastPage < 1) lastPage = 1
      page += 1

      // Untuk response array biasa, atau halaman kosong, tidak ada halaman lanjutan.
      if (!Array.isArray(paginator?.data) || pageOrders.length === 0) break
    } while (page <= lastPage)

    const data = allOrders

    /*
     * Simpan SEMUA order dulu.
     *
     * Filtering selesai dilakukan
     * di computed completedRows.
     */
    orders.value = data

    console.log(
      '[COMPLETED] TOTAL ORDER:',
      data.length,
    )

    console.log(
      '[COMPLETED] COMPLETED ROWS:',
      completedRows.value,
    )

  } catch (
    error: any
  ) {
    console.error(
      '[COMPLETED] Gagal memuat order:',
      error,
    )

    if (
      error?.response
        ?.status === 401
    ) {
      errorMessage.value =
        'Sesi login tidak valid atau sudah berakhir. Silakan login kembali.'

    } else if (
      error?.response
        ?.status === 403
    ) {
      errorMessage.value =
        'Akses ke data order ditolak oleh server Laravel.'

    } else if (
      error?.response
        ?.status === 404
    ) {
      errorMessage.value =
        'Endpoint /api/ecommerce/orders tidak ditemukan.'

    } else if (
      error?.response
        ?.status === 422
    ) {
      errorMessage.value =
        error?.response
          ?.data
          ?.message ||
        'Request data order tidak valid.'

    } else if (
      error?.response
        ?.status >= 500
    ) {
      errorMessage.value =
        error?.response
          ?.data
          ?.message ||
        'Laravel mengalami kesalahan saat mengambil data order.'

    } else if (
      error?.message ===
      'Network Error'
    ) {
      errorMessage.value =
        'Tidak dapat terhubung ke server Laravel. Pastikan server API sedang berjalan.'

    } else {
      errorMessage.value =
        error?.response
          ?.data
          ?.message ||
        error?.message ||
        'Gagal memuat data order.'
    }
  } finally {
    loading.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* ACTIONS                                                                    */
/* -------------------------------------------------------------------------- */

function openDetail(
  row: CompletedRow,
) {
  router.push(
    `/orders/${row.orderId}`,
  )
}

async function refreshOrders() {
  await loadOrders()
}

/* -------------------------------------------------------------------------- */
/* MOUNT                                                                      */
/* -------------------------------------------------------------------------- */

onMounted(() => {
  loadOrders()
})
</script>

<template>
  <div
    class="space-y-6"
  >
    <!-- ================================================================ -->
    <!-- HEADER                                                           -->
    <!-- ================================================================ -->

    <div
      class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
    >
      <div
        class="flex items-center gap-3"
      >
        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white"
        >
          <CheckCircle2
            :size="21"
          />
        </div>

        <div>
          <h1
            class="text-2xl font-bold text-slate-900"
          >
            Selesai Produksi
          </h1>

          <p
            class="mt-1 text-sm text-slate-500"
          >
            Daftar item order yang sudah selesai diproduksi.
          </p>
        </div>
      </div>

      <button
        type="button"
        :disabled="loading"
        @click="refreshOrders"
        class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw
          :size="16"
          :class="{
            'animate-spin':
              loading,
          }"
        />

        {{
          loading
            ? 'Memuat...'
            : 'Refresh'
        }}
      </button>
    </div>

    <!-- ================================================================ -->
    <!-- ERROR                                                            -->
    <!-- ================================================================ -->

    <div
      v-if="errorMessage"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <div
        class="flex items-start gap-3"
      >
        <div
          class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold text-red-600"
        >
          !
        </div>

        <div>
          <p
            class="font-semibold"
          >
            Gagal memuat order
          </p>

          <p
            class="mt-1"
          >
            {{
              errorMessage
            }}
          </p>
        </div>
      </div>
    </div>

    <!-- ================================================================ -->
    <!-- SUMMARY                                                          -->
    <!-- ================================================================ -->

    <div
      class="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      <!-- ORDER -->

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div
          class="flex items-center justify-between"
        >
          <div>
            <p
              class="text-sm text-slate-500"
            >
              Order Selesai
            </p>

            <p
              class="mt-2 text-2xl font-bold text-slate-900"
            >
              {{
                completedOrderCount
              }}
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50"
          >
            <Package
              :size="20"
              class="text-emerald-600"
            />
          </div>
        </div>
      </div>

      <!-- ITEM -->

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div
          class="flex items-center justify-between"
        >
          <div>
            <p
              class="text-sm text-slate-500"
            >
              Item Selesai
            </p>

            <p
              class="mt-2 text-2xl font-bold text-emerald-600"
            >
              {{
                completedItemCount
              }}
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

      <!-- QTY -->

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div
          class="flex items-center justify-between"
        >
          <div>
            <p
              class="text-sm text-slate-500"
            >
              Total Qty Selesai
            </p>

            <p
              class="mt-2 text-2xl font-bold text-slate-900"
            >
              {{
                completedQty
              }}
              <span
                class="text-sm font-semibold text-slate-400"
              >
                pcs
              </span>
            </p>
          </div>

          <div
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100"
          >
            <ShoppingBag
              :size="20"
              class="text-slate-600"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- ================================================================ -->
    <!-- SEARCH                                                           -->
    <!-- ================================================================ -->

    <div
      class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div class="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_190px_190px_auto] md:items-end">
        <div class="relative">
          <label class="mb-2 block text-xs font-semibold text-slate-600">
            Cari data
          </label>
          <Search
            :size="19"
            class="absolute left-4 top-[42px] -translate-y-1/2 text-slate-400"
          />
          <input
            v-model="search"
            type="text"
            placeholder="Nomor order, toko, produk, SKU, customer, atau resi..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
          />
        </div>

        <div>
          <label class="mb-2 block text-xs font-semibold text-slate-600">
            Dari tanggal
          </label>
          <input
            v-model="dateFrom"
            type="date"
            :max="dateTo || undefined"
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
          />
        </div>

        <div>
          <label class="mb-2 block text-xs font-semibold text-slate-600">
            Sampai tanggal
          </label>
          <input
            v-model="dateTo"
            type="date"
            :min="dateFrom || undefined"
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
          />
        </div>

        <button
          type="button"
          @click="() => { dateFrom = ''; dateTo = ''; search = '' }"
          class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          Reset Filter
        </button>
      </div>
    </div>

    <!-- ================================================================ -->
    <!-- TABLE                                                            -->
    <!-- ================================================================ -->

    <div
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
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
              Daftar Item Selesai
            </h2>

            <p
              class="mt-1 text-sm text-slate-500"
            >
              {{
                filteredRows.length
              }}
              item selesai dari
              {{
                completedOrderCount
              }}
              order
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
        v-if="
          loading &&
          orders.length === 0
        "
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

        <p
          class="mt-1 text-sm text-slate-400"
        >
          Mengambil data dari server Laravel...
        </p>
      </div>

      <!-- TABLE -->

      <div
        v-else
        class="overflow-x-auto"
      >
        <table
          class="w-full min-w-[1400px]"
        >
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
                Harga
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
                Tanggal
              </th>

              <th
                class="px-5 py-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Aksi
              </th>
            </tr>
          </thead>

          <tbody>
            <!-- ROW -->

            <tr
              v-for="row in paginatedRows"
              :key="row.key"
              class="border-b border-slate-100 transition hover:bg-slate-50"
            >
              <!-- ORDER -->

              <td
                class="px-5 py-5"
              >
                <div
                  class="font-semibold text-slate-900"
                >
                  {{
                    row.orderNumber
                  }}
                </div>

                <div
                  class="mt-1 text-xs text-slate-400"
                >
                  ID #{{ row.orderId }}

                  <span
                    v-if="
                      row.itemCount >
                      1
                    "
                  >
                    · Item
                    {{
                      row.itemNumber
                    }}/{{
                      row.itemCount
                    }}
                  </span>
                </div>
              </td>

              <!-- PRODUCT -->

              <td
                class="px-5 py-5"
              >
                <div
                  class="max-w-[300px]"
                >
                  <div
                    class="truncate font-semibold text-slate-800"
                  >
                    {{
                      row.product
                    }}
                  </div>

                  <div
                    class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400"
                  >
                    <span
                      v-if="
                        row.productSku !==
                        '-'
                      "
                    >
                      SKU:
                      {{
                        row.productSku
                      }}
                    </span>

                    <span
                      v-if="
                        row.productCategory !==
                        '-'
                      "
                    >
                      {{
                        row.productCategory
                      }}
                    </span>
                  </div>
                </div>
              </td>

              <!-- QTY -->

              <td
                class="px-5 py-5 text-center"
              >
                <span
                  class="inline-flex min-w-10 justify-center rounded-lg bg-slate-100 px-2.5 py-1.5 text-sm font-bold text-slate-800"
                >
                  {{
                    row.qty
                  }}
                </span>
              </td>

              <!-- PRICE -->

              <td
                class="px-5 py-5"
              >
                <div
                  class="text-sm font-semibold text-slate-700"
                >
                  {{
                    formatRupiah(
                      row.price,
                    )
                  }}
                </div>

                <div
                  class="mt-1 text-xs text-slate-400"
                >
                  Total:
                  {{
                    formatRupiah(
                      row.totalPrice,
                    )
                  }}
                </div>
              </td>

              <!-- STORE -->

              <td
                class="px-5 py-5"
              >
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
                    {{
                      row.storeName
                    }}
                  </span>
                </div>
              </td>

              <!-- MARKETPLACE -->

              <td
                class="px-5 py-5"
              >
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
                    {{
                      row.marketplace
                    }}
                  </span>
                </div>
              </td>

              <!-- CUSTOMER -->

              <td
                class="px-5 py-5"
              >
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
                    {{
                      row.customer
                    }}
                  </span>
                </div>
              </td>

              <!-- STATUS -->

              <td
                class="px-5 py-5"
              >
                <span
                  class="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                >
                  <CheckCircle2
                    :size="14"
                  />

                  Selesai
                </span>
              </td>

              <!-- DATE -->

              <td
                class="px-5 py-5"
              >
                <span
                  class="text-sm text-slate-600"
                >
                  {{
                    row.orderDate
                  }}
                </span>
              </td>

              <!-- ACTION -->

              <td
                class="px-5 py-5 text-center"
              >
                <button
                  type="button"
                  @click="
                    openDetail(
                      row,
                    )
                  "
                  class="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <Eye
                    :size="15"
                  />

                  Detail
                </button>
              </td>
            </tr>

            <!-- EMPTY -->

            <tr
              v-if="
                !loading &&
                filteredRows.length ===
                  0
              "
            >
              <td
                colspan="10"
                class="px-6 py-16 text-center"
              >
                <Package
                  :size="40"
                  class="mx-auto text-slate-300"
                />

                <p
                  class="mt-3 font-semibold text-slate-700"
                >
                  Tidak ada item selesai
                </p>

                <p
                  class="mt-1 text-sm text-slate-400"
                >
                  Belum ada item yang status produksinya selesai.
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="filteredRows.length > 0"
        class="flex flex-col gap-3 border-t border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="text-sm text-slate-500">
          Menampilkan {{ paginationStart }}–{{ paginationEnd }} dari {{ filteredRows.length }} item selesai
        </p>

        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="currentPage <= 1"
            @click="goToPage(currentPage - 1)"
            class="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Sebelumnya
          </button>

          <span class="min-w-24 text-center text-sm text-slate-600">
            Halaman {{ currentPage }} / {{ totalPages }}
          </span>

          <button
            type="button"
            :disabled="currentPage >= totalPages"
            @click="goToPage(currentPage + 1)"
            class="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  </div>
</template>