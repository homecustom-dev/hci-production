<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Factory,
  Package,
  Palette,
  RefreshCw,
  ShoppingCart,
} from 'lucide-vue-next'
import api from '@/services/api'

interface OrderItem {
  id?: number | string
  product_name?: string | null
  product_sku?: string | null
  qty?: number | string | null
  design_status?: string | null
  production_status?: string | null
  updated_at?: string | null
  product?: {
    name?: string | null
    product_name?: string | null
    sku?: string | null
  } | null
}

interface Order {
  id: number | string
  order_number?: string | null
  marketplace?: string | null
  store_name?: string | null
  customer_name?: string | null
  order_status?: string | null
  design_status?: string | null
  production_status?: string | null
  ordered_at?: string | null
  imported_at?: string | null
  created_at?: string | null
  updated_at?: string | null
  items?: OrderItem[] | { data?: OrderItem[] } | null
  order_items?: OrderItem[] | { data?: OrderItem[] } | null
  ecommerce_order_items?: OrderItem[] | { data?: OrderItem[] } | null
}

type ActivityType = 'Desain' | 'Produksi'

interface ActivityRow {
  key: string
  orderId: number
  orderNumber: string
  product: string
  qty: number
  store: string
  marketplace: string
  type: ActivityType
  status: string
  updatedAt: string
}

const loading = ref(false)
const errorMessage = ref('')
const orders = ref<Order[]>([])

const quickMenus = [
  {
    title: 'Semua Pesanan',
    description: 'Lihat dan kelola order masuk',
    icon: ShoppingCart,
    path: '/orders',
  },
  {
    title: 'Antrian Desain',
    description: 'Order yang menunggu desain',
    icon: Palette,
    path: '/design/queue',
  },
  {
    title: 'Proses Desain',
    description: 'Lanjutkan pengerjaan desain',
    icon: Activity,
    path: '/design/process',
  },
  {
    title: 'Antrian Produksi',
    description: 'Order siap masuk produksi',
    icon: Package,
    path: '/production/queue',
  },
  {
    title: 'Proses Produksi',
    description: 'Pantau pengerjaan produksi',
    icon: Factory,
    path: '/production/process',
  },
  {
    title: 'Selesai Produksi',
    description: 'Lihat produksi yang selesai',
    icon: CheckCircle2,
    path: '/production/completed',
  },
]

const designStatuses = {
  waiting: ['menunggu_desain', 'waiting_design', 'pending_design', 'belum_desain'],
  process: ['proses_desain', 'design_process', 'in_design', 'processing'],
  completed: ['selesai', 'completed', 'done', 'design_completed'],
}

const productionStatuses = {
  waiting: ['menunggu_produksi', 'waiting_production', 'pending_production', 'siap_produksi'],
  process: ['proses_produksi', 'production_process', 'in_production'],
  completed: ['selesai', 'completed', 'done', 'production_completed'],
}

function normalize(value?: string | null): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
}

function getOrderItems(order: Order): OrderItem[] {
  const sources = [order.items, order.order_items, order.ecommerce_order_items]

  for (const source of sources) {
    if (Array.isArray(source)) return source
    if (source && Array.isArray(source.data)) return source.data
  }

  return []
}

function extractOrders(responseData: any): Order[] {
  if (Array.isArray(responseData?.data?.data)) return responseData.data.data
  if (Array.isArray(responseData?.data)) return responseData.data
  if (Array.isArray(responseData?.orders)) return responseData.orders
  if (Array.isArray(responseData)) return responseData
  return []
}

function dateIsToday(value?: string | null): boolean {
  if (!value) return false

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return false

  const now = new Date()

  return date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate()
}

function formatTime(value?: string | null): string {
  if (!value) return '-'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatDateToday(): string {
  return new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function getProductName(item: OrderItem): string {
  return item.product_name
    || item.product?.product_name
    || item.product?.name
    || 'Produk tidak diketahui'
}

function getDesignStatus(item: OrderItem, order: Order): string {
  return normalize(item.design_status || order.design_status)
}

function getProductionStatus(item: OrderItem, order: Order): string {
  return normalize(item.production_status || order.production_status)
}

function isOneOf(status: string, values: string[]): boolean {
  return values.includes(status)
}

function getActivityDetails(item: OrderItem, order: Order): {
  type: ActivityType
  status: string
} {
  const productionStatus = getProductionStatus(item, order)
  const designStatus = getDesignStatus(item, order)

  // Status produksi aktif/selesai diprioritaskan. Status produksi "menunggu"
  // tidak boleh menutupi desain yang masih berjalan.
  if (isOneOf(productionStatus, productionStatuses.completed)) {
    return { type: 'Produksi', status: 'Produksi selesai' }
  }

  if (isOneOf(productionStatus, productionStatuses.process)) {
    return { type: 'Produksi', status: 'Sedang diproduksi' }
  }

  if (isOneOf(designStatus, designStatuses.process)) {
    return { type: 'Desain', status: 'Proses desain' }
  }

  if (isOneOf(designStatus, designStatuses.waiting)) {
    return { type: 'Desain', status: 'Menunggu desain' }
  }

  if (isOneOf(designStatus, designStatuses.completed)) {
    if (isOneOf(productionStatus, productionStatuses.waiting)) {
      return { type: 'Produksi', status: 'Siap produksi' }
    }
    return { type: 'Desain', status: 'Desain selesai' }
  }

  if (isOneOf(productionStatus, productionStatuses.waiting)) {
    return { type: 'Produksi', status: 'Siap produksi' }
  }

  return { type: 'Desain', status: 'Status desain diperbarui' }
}

const todayOrders = computed(() =>
  orders.value.filter((order) =>
    dateIsToday(order.ordered_at || order.imported_at || order.created_at),
  ),
)

const waitingDesignCount = computed(() =>
  orders.value.reduce((total, order) => {
    return total + getOrderItems(order).filter((item) =>
      isOneOf(getDesignStatus(item, order), designStatuses.waiting),
    ).length
  }, 0),
)

const designProcessCount = computed(() =>
  orders.value.reduce((total, order) => {
    return total + getOrderItems(order).filter((item) =>
      isOneOf(getDesignStatus(item, order), designStatuses.process),
    ).length
  }, 0),
)

const productionProcessCount = computed(() =>
  orders.value.reduce((total, order) => {
    return total + getOrderItems(order).filter((item) =>
      isOneOf(getProductionStatus(item, order), productionStatuses.process),
    ).length
  }, 0),
)

const productionCompletedCount = computed(() =>
  orders.value.reduce((total, order) => {
    return total + getOrderItems(order).filter((item) =>
      isOneOf(getProductionStatus(item, order), productionStatuses.completed),
    ).length
  }, 0),
)

// Aktivitas hari ini disaring berdasarkan updated_at item/order.
// Jika API tidak mengirim updated_at per item, updated_at order digunakan sebagai fallback.
const todayActivities = computed<ActivityRow[]>(() => {
  const rows: ActivityRow[] = []

  for (const order of orders.value) {
    const orderItems = getOrderItems(order)
    const orderId = Number(order.id)
    const orderNumber = order.order_number || `ORDER-${order.id}`
    const store = order.store_name || order.customer_name || '-'
    const marketplace = order.marketplace || '-'

    for (const item of orderItems) {
      const updatedAt = item.updated_at || order.updated_at
      if (!dateIsToday(updatedAt)) continue

      const activity = getActivityDetails(item, order)

      rows.push({
        key: `${order.id}-${item.id ?? getProductName(item)}`,
        orderId,
        orderNumber,
        product: getProductName(item),
        qty: Number(item.qty ?? 0),
        store,
        marketplace,
        type: activity.type,
        status: activity.status,
        updatedAt: updatedAt || '',
      })
    }

    if (orderItems.length === 0 && dateIsToday(order.updated_at)) {
      const activity = getActivityDetails({}, order)

      rows.push({
        key: String(order.id),
        orderId,
        orderNumber,
        product: 'Detail produk tidak tersedia dari API',
        qty: 0,
        store,
        marketplace,
        type: activity.type,
        status: activity.status,
        updatedAt: order.updated_at || '',
      })
    }
  }

  return rows
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 10)
})

const designActivities = computed(() =>
  todayActivities.value.filter((activity) => activity.type === 'Desain'),
)

const productionActivities = computed(() =>
  todayActivities.value.filter((activity) => activity.type === 'Produksi'),
)

async function loadDashboard() {
  loading.value = true
  errorMessage.value = ''

  try {
    const allOrders: Order[] = []
    let page = 1
    let lastPage = 1

    do {
      const response = await api.get('/ecommerce/orders', {
        params: { per_page: 100, page },
      })

      const pageOrders = extractOrders(response.data)
      allOrders.push(...pageOrders)

      // Laravel paginator: response.data.data berisi metadata + array data.
      const paginator = response.data?.data
      const reportedLastPage = Number(paginator?.last_page ?? 1)
      lastPage = Number.isFinite(reportedLastPage) && reportedLastPage >= 1
        ? reportedLastPage
        : 1

      if (pageOrders.length === 0) break
      page += 1
    } while (page <= lastPage)

    orders.value = allOrders
  } catch (error: any) {
    console.error('[DASHBOARD] Gagal memuat data:', error)
    errorMessage.value = error?.response?.data?.message
      || 'Data dashboard gagal dimuat. Silakan coba refresh.'
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)
</script>

<template>
  <div class="space-y-6">
    <!-- HEADER -->
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Dashboard Produksi HCI
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Ringkasan pekerjaan desain dan produksi.
        </p>
        <p class="mt-1 text-xs font-medium text-slate-400">
          {{ formatDateToday() }}
        </p>
      </div>

      <button
        type="button"
        :disabled="loading"
        @click="loadDashboard"
        class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw :size="16" :class="{ 'animate-spin': loading }" />
        {{ loading ? 'Memuat...' : 'Refresh' }}
      </button>
    </header>

    <!-- ERROR -->
    <div
      v-if="errorMessage"
      class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <AlertCircle :size="18" class="shrink-0" />
      <span class="flex-1">{{ errorMessage }}</span>
      <button type="button" class="font-semibold underline" @click="loadDashboard">
        Coba lagi
      </button>
    </div>

    <!-- SUMMARY -->
    <section class="grid grid-cols-2 gap-3 xl:grid-cols-5">
      <div class="rounded-xl border border-slate-200 bg-white p-4">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-medium text-slate-500">Order masuk hari ini</p>
          <ShoppingCart :size="17" class="text-blue-500" />
        </div>
        <p class="mt-3 text-2xl font-bold text-slate-900">{{ todayOrders.length }}</p>
        <p class="mt-1 text-xs text-slate-400">Berdasarkan tanggal order</p>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-medium text-slate-500">Menunggu desain</p>
          <Clock3 :size="17" class="text-amber-500" />
        </div>
        <p class="mt-3 text-2xl font-bold text-amber-600">{{ waitingDesignCount }}</p>
        <p class="mt-1 text-xs text-slate-400">Item belum mulai didesain</p>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-medium text-slate-500">Proses desain</p>
          <Palette :size="17" class="text-violet-500" />
        </div>
        <p class="mt-3 text-2xl font-bold text-violet-600">{{ designProcessCount }}</p>
        <p class="mt-1 text-xs text-slate-400">Item sedang didesain</p>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-medium text-slate-500">Proses produksi</p>
          <Factory :size="17" class="text-blue-500" />
        </div>
        <p class="mt-3 text-2xl font-bold text-blue-600">{{ productionProcessCount }}</p>
        <p class="mt-1 text-xs text-slate-400">Item sedang diproduksi</p>
      </div>

      <div class="col-span-2 rounded-xl border border-slate-200 bg-white p-4 xl:col-span-1">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-medium text-slate-500">Produksi selesai</p>
          <CheckCircle2 :size="17" class="text-emerald-500" />
        </div>
        <p class="mt-3 text-2xl font-bold text-emerald-600">{{ productionCompletedCount }}</p>
        <p class="mt-1 text-xs text-slate-400">Item selesai diproduksi</p>
      </div>
    </section>

    <!-- TODAY'S ACTIVITIES -->
    <section class="rounded-xl border border-slate-200 bg-white">
      <div class="flex flex-col gap-1 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="font-bold text-slate-900">Aktivitas Dikerjakan Hari Ini</h2>
          <p class="mt-1 text-xs text-slate-500">
            Aktivitas desain dan produksi yang datanya diperbarui hari ini.
          </p>
        </div>
        <span class="text-xs text-slate-400">
          {{ todayActivities.length }} aktivitas
        </span>
      </div>

      <div
        v-if="loading && orders.length === 0"
        class="flex items-center justify-center gap-2 px-4 py-12 text-sm text-slate-500"
      >
        <RefreshCw :size="17" class="animate-spin" />
        Memuat aktivitas...
      </div>

      <div
        v-else-if="todayActivities.length === 0"
        class="px-4 py-12 text-center"
      >
        <Clock3 :size="28" class="mx-auto text-slate-300" />
        <p class="mt-2 text-sm font-semibold text-slate-700">
          Belum ada aktivitas hari ini
        </p>
        <p class="mt-1 text-xs text-slate-400">
          Aktivitas akan muncul saat data order atau item diperbarui hari ini.
        </p>
      </div>

      <div v-else class="divide-y divide-slate-100">
        <RouterLink
          v-for="activity in todayActivities"
          :key="activity.key"
          :to="`/orders/${activity.orderId}`"
          class="flex flex-col gap-2 px-4 py-3 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-sm font-semibold text-slate-800">
                {{ activity.orderNumber }}
              </span>
              <span
                class="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                :class="activity.type === 'Desain'
                  ? 'bg-violet-50 text-violet-700'
                  : 'bg-blue-50 text-blue-700'"
              >
                {{ activity.type }}
              </span>
              <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {{ activity.status }}
              </span>
            </div>

            <p class="mt-1 truncate text-sm text-slate-700">
              {{ activity.product }}
            </p>
            <p class="mt-1 text-xs text-slate-400">
              {{ activity.store }} · {{ activity.marketplace }} · {{ activity.qty }} pcs
            </p>
          </div>

          <div class="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
            <span class="text-xs text-slate-400">
              {{ formatTime(activity.updatedAt) }}
            </span>
            <ArrowRight :size="16" class="text-slate-300" />
          </div>
        </RouterLink>
      </div>
    </section>

    <!-- QUICK ACCESS -->
    <section>
      <div class="mb-3">
        <h2 class="text-sm font-bold text-slate-800">Akses Cepat</h2>
        <p class="mt-1 text-xs text-slate-400">
          Buka bagian pekerjaan sesuai alur HCI.
        </p>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <RouterLink
          v-for="item in quickMenus"
          :key="item.title"
          :to="item.path"
          class="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm"
        >
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <component :is="item.icon" class="h-5 w-5" />
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-bold text-slate-800">
                  {{ item.title }}
                </p>
                <ArrowRight
                  :size="16"
                  class="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-600"
                />
              </div>
              <p class="mt-1 text-[11px] text-slate-400">
                {{ item.description }}
              </p>
            </div>
          </div>
        </RouterLink>
      </div>
    </section>
  </div>
</template>
