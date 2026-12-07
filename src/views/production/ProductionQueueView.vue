<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search,
  RefreshCw,
  Package,
  Printer,
  Play,
  Eye,
  Truck,
  CheckSquare,
  Square,
  Layers,
  AlertCircle,
  CheckCircle2,
} from 'lucide-vue-next'
import api from '@/services/api'

type AnyRecord = Record<string, any>

interface QueueItem {
  key: string
  orderId: number
  itemId: number
  orderNumber: string
  marketplace: string
  storeName: string
  customerName: string
  customerPhone: string
  productName: string
  sku: string
  category: string
  qty: number
  designStatus: string
  productionStatus: string
  courier: string
  resi: string
  orderDate: string
}

interface DesignGroup {
  id: number
  design_number: number
  design_qty: number
  pin_size_mm?: number | null
  design_data?: AnyRecord | string | null
  image_endpoint?: string | null
}

const router = useRouter()
const search = ref('')
const selectedKeys = ref<string[]>([])
const queueItems = ref<QueueItem[]>([])
const loading = ref(false)
const startingKeys = ref<string[]>([])
const printing = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const currentPage = ref(1)
const perPage = 10

function unwrapArray(payload: any): AnyRecord[] {
  const candidates = [
    payload?.data?.data,
    payload?.data?.orders,
    payload?.data,
    payload?.orders,
    payload,
  ]
  return candidates.find((value) => Array.isArray(value)) ?? []
}

function cleanText(value: unknown, fallback = '-') {
  if (value === null || value === undefined || String(value).trim() === '') return fallback
  return String(value)
}

function normalizeStatus(value: unknown) {
  return String(value ?? '').trim().toLowerCase()
}

function formatMarketplace(value: unknown) {
  const source = String(value ?? '').toLowerCase()
  if (source === 'shopee') return 'Shopee'
  if (['tiktok', 'tiktok_shop', 'tiktok shop'].includes(source)) return 'TikTok Shop'
  if (source === 'tokopedia') return 'Tokopedia'
  if (source === 'lazada') return 'Lazada'
  return cleanText(value)
}

function formatDate(value: unknown) {
  if (!value) return '-'
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function isWaitingForProduction(item: AnyRecord) {
  const designStatus = normalizeStatus(item.design_status)
  const productionStatus = normalizeStatus(item.production_status)

  // Item hanya boleh masuk antrean bila desainnya sudah difinalisasi.
  if (designStatus !== 'selesai') return false

  // Item yang sudah berjalan atau selesai tidak boleh muncul lagi di antrean.
  if (['proses_produksi', 'selesai', 'dibatalkan', 'cancelled'].includes(productionStatus)) return false

  // Status kosong tetap dianggap antrean bila desain sudah selesai.
  return ['', 'menunggu_produksi', 'belum_produksi', 'pending', 'waiting'].includes(productionStatus)
}

function mapQueueItems(orders: AnyRecord[]): QueueItem[] {
  const rows: QueueItem[] = []

  for (const order of orders) {
    const items = Array.isArray(order.items) ? order.items : []

    for (const item of items) {
      if (!isWaitingForProduction(item)) continue

      const orderId = Number(order.id)
      const itemId = Number(item.id)
      if (!orderId || !itemId) continue

      const product = item.product ?? {}
      const category = item.category ?? item.product_category ?? product.category ?? {}

      rows.push({
        key: `${orderId}-${itemId}`,
        orderId,
        itemId,
        orderNumber: cleanText(order.order_number),
        marketplace: formatMarketplace(order.marketplace),
        storeName: cleanText(order.store_name),
        customerName: cleanText(order.customer_name),
        customerPhone: cleanText(order.customer_phone, ''),
        productName: cleanText(item.product_name ?? product.product_name ?? product.name ?? item.name),
        sku: cleanText(item.product_sku ?? product.sku, ''),
        category: cleanText(category.name ?? item.category_name ?? item.product_category_name, ''),
        qty: Number(item.qty ?? item.quantity ?? 0),
        designStatus: normalizeStatus(item.design_status),
        productionStatus: normalizeStatus(item.production_status),
        courier: cleanText(order.courier, ''),
        resi: cleanText(order.resi ?? order.tracking_number ?? order.waybill_number, ''),
        orderDate: formatDate(order.ordered_at ?? order.created_at),
      })
    }
  }

  return rows
}

async function loadQueue() {
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    // Laravel membatasi maksimal 100 data per request. Ambil seluruh halaman
    // agar antrean, pencarian, pilihan, dan total PCS tetap mencakup semua order.
    const allOrders: AnyRecord[] = []
    let page = 1
    let lastPage = 1

    do {
      const response = await api.get('/ecommerce/orders', {
        params: { per_page: 100, page },
      })

      const orders = unwrapArray(response.data)
      allOrders.push(...orders)

      const paginator = response.data?.data
      lastPage = Number(paginator?.last_page ?? 1)
      if (!Number.isFinite(lastPage) || lastPage < 1) lastPage = 1
      page += 1

      // Respons non-paginated atau halaman kosong: hentikan loop.
      if (!Array.isArray(paginator?.data) || orders.length === 0) break
    } while (page <= lastPage)

    queueItems.value = mapQueueItems(allOrders)

    // Buang pilihan yang sudah tidak ada di antrean setelah refresh.
    const validKeys = new Set(queueItems.value.map((item) => item.key))
    selectedKeys.value = selectedKeys.value.filter((key) => validKeys.has(key))

    if (allOrders.length > 0 && !allOrders.some((order) => Array.isArray(order.items))) {
      errorMessage.value = 'API order belum mengirim relasi items. Pastikan endpoint ecommerce/orders memuat relasi items dan category.'
    }
  } catch (error: any) {
    console.error('[PRODUCTION QUEUE] Gagal memuat antrean:', error)
    errorMessage.value = error?.response?.data?.message
      || error?.message
      || 'Gagal mengambil antrean produksi dari server.'
  } finally {
    loading.value = false
  }
}

const filteredItems = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  if (!keyword) return queueItems.value

  return queueItems.value.filter((item) => [
    item.resi,
    item.courier,
    item.orderNumber,
    item.marketplace,
    item.storeName,
    item.customerName,
    item.productName,
    item.sku,
    item.category,
  ].some((value) => value.toLowerCase().includes(keyword)))
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredItems.value.length / perPage)))
const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage
  return filteredItems.value.slice(start, start + perPage)
})
const pageStart = computed(() => filteredItems.value.length === 0 ? 0 : (currentPage.value - 1) * perPage + 1)
const pageEnd = computed(() => Math.min(currentPage.value * perPage, filteredItems.value.length))

watch(search, () => {
  currentPage.value = 1
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})

const totalPcs = computed(() => filteredItems.value.reduce((total, item) => total + item.qty, 0))
const selectedItems = computed(() => queueItems.value.filter((item) => selectedKeys.value.includes(item.key)))
const allVisibleSelected = computed(() => paginatedItems.value.length > 0 && paginatedItems.value.every((item) => selectedKeys.value.includes(item.key)))

function toggleSelected(key: string) {
  selectedKeys.value = selectedKeys.value.includes(key)
    ? selectedKeys.value.filter((value) => value !== key)
    : [...selectedKeys.value, key]
}

function toggleAllVisible() {
  if (allVisibleSelected.value) {
    const visible = new Set(paginatedItems.value.map((item) => item.key))
    selectedKeys.value = selectedKeys.value.filter((key) => !visible.has(key))
  } else {
    const merged = new Set([...selectedKeys.value, ...paginatedItems.value.map((item) => item.key)])
    selectedKeys.value = [...merged]
  }
}

function openDetail(item: QueueItem) {
  router.push(`/orders/${item.orderId}`)
}

async function startOne(item: QueueItem) {
  await startProduction([item])
}

async function startSelected() {
  if (!selectedItems.value.length) return
  await startProduction(selectedItems.value)
}

async function startProduction(items: QueueItem[]) {
  const targets = items.filter((item) => !startingKeys.value.includes(item.key))
  if (!targets.length) return

  const confirmed = window.confirm(
    `Mulai produksi untuk ${targets.length} item pesanan? Item akan dipindahkan ke menu Proses Produksi.`,
  )
  if (!confirmed) return

  startingKeys.value = [...startingKeys.value, ...targets.map((item) => item.key)]
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const results = await Promise.allSettled(targets.map((item) =>
      api.patch(
        `/ecommerce/orders/${item.orderId}/items/${item.itemId}/production-status`,
        { production_status: 'proses_produksi' },
      ),
    ))

    const succeeded = results.filter((result) => result.status === 'fulfilled').length
    const failed = results.length - succeeded

    if (succeeded > 0) {
      await loadQueue()
      selectedKeys.value = []
      successMessage.value = `${succeeded} item berhasil dimulai dan dipindahkan ke Proses Produksi.`
    }

    if (failed > 0) {
      const firstError = results.find((result) => result.status === 'rejected') as PromiseRejectedResult | undefined
      errorMessage.value = firstError?.reason?.response?.data?.message
        || `${failed} item gagal dimulai. Periksa status desain dan endpoint production-status di Laravel.`
    }
  } catch (error: any) {
    errorMessage.value = error?.response?.data?.message || error?.message || 'Gagal memulai produksi.'
  } finally {
    startingKeys.value = startingKeys.value.filter((key) => !targets.some((item) => item.key === key))
  }
}

function parseDesignData(value: DesignGroup['design_data']): AnyRecord {
  if (!value) return {}
  if (typeof value === 'object') return value as AnyRecord
  try {
    return JSON.parse(value)
  } catch {
    return {}
  }
}

function escapeHtml(value: unknown) {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  }
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character] ?? character)
}

function getDesignImageEndpoint(group: DesignGroup, item: QueueItem) {
  if (group.image_endpoint) {
    // api.ts sudah memakai baseURL .../api, jadi hilangkan prefix /api bila endpoint dari backend menyertakannya.
    if (/^https?:\/\//i.test(group.image_endpoint)) return group.image_endpoint
    return group.image_endpoint.replace(/^\/api(?=\/)/, '')
  }
  return `/ecommerce/orders/${item.orderId}/items/${item.itemId}/designs/${group.id}/image`
}

async function loadDesignGroups(item: QueueItem): Promise<DesignGroup[]> {
  const response = await api.get(`/ecommerce/orders/${item.orderId}/items/${item.itemId}/designs`)
  const payload = response.data?.data ?? response.data
  const groups = payload?.groups ?? response.data?.groups
  return Array.isArray(groups) ? groups : []
}

async function buildPrintCards(items: QueueItem[]) {
  const cards: string[] = []

  for (const item of items) {
    const groups = await loadDesignGroups(item)
    if (!groups.length) {
      throw new Error(`Desain untuk order ${item.orderNumber} / ${item.productName} belum tersedia.`)
    }

    for (const group of groups) {
      const imageResponse = await api.get(getDesignImageEndpoint(group, item), { responseType: 'blob' })
      const imageUrl = URL.createObjectURL(imageResponse.data)
      const designData = parseDesignData(group.design_data)
      const isGanci = String(designData.design_type ?? '').toLowerCase() === 'ganci'
      const widthMm = isGanci ? Number(designData.width_mm ?? 50) : Number(group.pin_size_mm ?? 44)
      const heightMm = isGanci ? Number(designData.height_mm ?? widthMm) : Number(group.pin_size_mm ?? 44)
      const width = Number.isFinite(widthMm) && widthMm > 0 ? widthMm : 44
      const height = Number.isFinite(heightMm) && heightMm > 0 ? heightMm : width
      const copies = Math.max(1, Number(group.design_qty ?? 1))

      for (let copy = 1; copy <= copies; copy += 1) {
        cards.push(`
          <article class="print-card">
            <div class="print-meta">
              <strong>${escapeHtml(item.resi || 'RESI BELUM TERSEDIA')}</strong>
              <span>${escapeHtml(item.courier || 'Kurir -')}</span>
            </div>
            <div class="print-order">${escapeHtml(item.orderNumber)} · ${escapeHtml(item.marketplace)}</div>
            <div class="print-product">${escapeHtml(item.productName)} · ${escapeHtml(item.sku || '-')}</div>
            <div class="artwork" style="width:${width}mm;height:${height}mm">
              <img src="${imageUrl}" alt="Desain ${escapeHtml(group.design_number)}" />
            </div>
            <div class="print-footer">
              <span>Desain ${Number(group.design_number) || 1} · PCS ${copy}/${copies}</span>
              <span>${escapeHtml(item.customerName)}</span>
            </div>
          </article>
        `)
      }
    }
  }

  return cards.join('')
}

async function printItems(items: QueueItem[], title: string) {
  if (!items.length || printing.value) return

  // Buka jendela secara langsung dari klik agar tidak diblokir browser.
  const printWindow = window.open('', '_blank', 'width=1200,height=850')
  if (!printWindow) {
    errorMessage.value = 'Jendela cetak diblokir browser. Izinkan pop-up untuk aplikasi ini lalu coba lagi.'
    return
  }

  printing.value = true
  errorMessage.value = ''
  successMessage.value = ''
  printWindow.document.write('<!doctype html><html><head><title>Menyiapkan cetakan...</title></head><body><p style="font-family:Arial;padding:24px">Menyiapkan gambar desain untuk dicetak...</p></body></html>')
  printWindow.document.close()

  try {
    const cards = await buildPrintCards(items)
    const html = `<!doctype html>
      <html lang="id">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4 landscape; margin: 7mm; }
          * { box-sizing: border-box; }
          body { margin: 0; color: #111827; font-family: Arial, sans-serif; }
          .sheet-heading { margin: 0 0 5mm; padding-bottom: 3mm; border-bottom: 1px solid #cbd5e1; display: flex; justify-content: space-between; align-items: end; }
          .sheet-heading h1 { margin: 0; font-size: 15pt; }
          .sheet-heading p { margin: 1mm 0 0; color: #475569; font-size: 8pt; }
          .sheet-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4mm 3mm; align-items: start; }
          .print-card { min-width: 0; break-inside: avoid; page-break-inside: avoid; border: 0.25mm solid #94a3b8; padding: 2mm; display: flex; flex-direction: column; align-items: center; min-height: 58mm; }
          .print-meta { width: 100%; display: flex; justify-content: space-between; gap: 2mm; font-size: 7pt; line-height: 1.25; }
          .print-meta strong { overflow-wrap: anywhere; }
          .print-order, .print-product { width: 100%; margin-top: 1mm; font-size: 6.5pt; line-height: 1.25; text-align: left; overflow-wrap: anywhere; }
          .artwork { margin: 2mm auto; display: flex; align-items: center; justify-content: center; max-width: 100%; }
          .artwork img { display: block; width: 100%; height: 100%; object-fit: contain; }
          .print-footer { width: 100%; margin-top: auto; padding-top: 1mm; display: flex; justify-content: space-between; gap: 2mm; border-top: 0.2mm solid #cbd5e1; font-size: 6pt; line-height: 1.25; }
          @media screen { body { padding: 10mm; background: #e2e8f0; } .sheet { margin: 0 auto; max-width: 283mm; background: white; padding: 8mm; } }
        </style>
      </head>
      <body>
        <main class="sheet">
          <header class="sheet-heading">
            <div><h1>${escapeHtml(title)}</h1><p>Home Custom Indonesia · ${items.length} item pesanan · ${cards.split('class="print-card"').length - 1} lembar desain/PCS</p></div>
            <p>Dicetak: ${escapeHtml(new Date().toLocaleString('id-ID'))}</p>
          </header>
          <section class="sheet-grid">${cards}</section>
        </main>
        <script>
          window.addEventListener('load', function () {
            var images = Array.from(document.images);
            Promise.all(images.map(function (image) {
              if (image.complete) return Promise.resolve();
              return new Promise(function (resolve) {
                image.onload = resolve;
                image.onerror = resolve;
              });
            })).then(function () {
              setTimeout(function () { window.focus(); window.print(); }, 350);
            });
          });
        <\/script>
      </body>
      </html>`

    printWindow.document.open()
    printWindow.document.write(html)
    printWindow.document.close()
  } catch (error: any) {
    printWindow.document.body.innerHTML = `<p style="font-family:Arial;padding:24px;color:#b91c1c">${escapeHtml(error?.response?.data?.message || error?.message || 'Gagal menyiapkan desain untuk dicetak.')}</p>`
    errorMessage.value = error?.response?.data?.message || error?.message || 'Gagal menyiapkan desain untuk dicetak.'
  } finally {
    printing.value = false
  }
}

function printSelected() {
  return printItems(selectedItems.value, 'Cetak Gabungan / Cetak Massal')
}

onMounted(loadQueue)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <div class="flex items-center gap-3">
          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Layers :size="21" />
          </div>
          <div>
            <h1 class="text-2xl font-bold text-slate-900">Production Queue</h1>
            <p class="mt-1 text-sm text-slate-500">Antrean item dengan desain selesai yang menunggu dimulai proses produksinya.</p>
          </div>
        </div>
      </div>

      <button
        type="button"
        :disabled="loading"
        @click="loadQueue"
        class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
      >
        <RefreshCw :size="16" :class="{ 'animate-spin': loading }" />
        {{ loading ? 'Memuat...' : 'Refresh' }}
      </button>
    </div>

    <div v-if="successMessage" class="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
      <CheckCircle2 :size="18" class="mt-0.5 shrink-0" />
      <span>{{ successMessage }}</span>
    </div>

    <div v-if="errorMessage" class="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <AlertCircle :size="18" class="mt-0.5 shrink-0" />
      <span>{{ errorMessage }}</span>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-500">Item Menunggu Produksi</p>
        <p class="mt-2 text-2xl font-bold text-slate-900">{{ queueItems.length }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-500">Total PCS Antrean</p>
        <p class="mt-2 text-2xl font-bold text-slate-900">{{ queueItems.reduce((total, item) => total + item.qty, 0) }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-500">Item Dipilih</p>
        <p class="mt-2 text-2xl font-bold text-blue-700">{{ selectedKeys.length }}</p>
      </div>
    </div>

    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div class="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div class="relative flex-1">
          <Search :size="18" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            v-model="search"
            type="text"
            placeholder="Cari resi, nomor order, kurir, produk, SKU, toko, atau customer..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            :disabled="!filteredItems.length"
            @click="toggleAllVisible"
            class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <component :is="allVisibleSelected ? CheckSquare : Square" :size="16" />
            {{ allVisibleSelected ? 'Batal Pilih' : 'Pilih Semua' }}
          </button>
          <button
            type="button"
            :disabled="!selectedItems.length || printing"
            @click="printSelected"
            class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer :size="16" />
            {{ printing ? 'Menyiapkan...' : 'Cetak Gabungan / Massal' }}
          </button>
          <button
            type="button"
            :disabled="!selectedItems.length || startingKeys.length > 0"
            @click="startSelected"
            class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play :size="16" />
            Mulai Produksi ({{ selectedItems.length }})
          </button>
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-500">Cetak Normal tersedia per item. Cetak Gabungan menyusun seluruh desain terpilih ke lembar kerja A4 landscape dan mengulang desain sesuai jumlah PCS.</p>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div>
          <h2 class="font-bold text-slate-900">Daftar Antrean Produksi</h2>
          <p class="mt-1 text-sm text-slate-500">{{ filteredItems.length }} item ditemukan · {{ totalPcs }} PCS pada hasil pencarian</p>
        </div>
        <div v-if="loading" class="flex items-center gap-2 text-sm text-slate-500">
          <RefreshCw :size="15" class="animate-spin" /> Memuat antrean...
        </div>
      </div>

      <div v-if="loading && queueItems.length === 0" class="px-6 py-16 text-center">
        <RefreshCw :size="34" class="mx-auto animate-spin text-slate-300" />
        <p class="mt-3 font-semibold text-slate-700">Memuat antrean produksi</p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[1450px]">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50">
              <th class="w-12 px-4 py-4 text-center">
                <button type="button" @click="toggleAllVisible" :aria-label="allVisibleSelected ? 'Batal pilih semua' : 'Pilih semua'">
                  <component :is="allVisibleSelected ? CheckSquare : Square" :size="17" class="text-slate-500" />
                </button>
              </th>
              <th class="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Resi Pengiriman</th>
              <th class="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Order</th>
              <th class="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Produk</th>
              <th class="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Toko / Marketplace</th>
              <th class="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Customer</th>
              <th class="px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">Qty</th>
              <th class="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Tanggal</th>
              <th class="px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">Aksi</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="item in paginatedItems" :key="item.key" class="border-b border-slate-100 transition hover:bg-slate-50">
              <td class="px-4 py-4 text-center">
                <button type="button" @click="toggleSelected(item.key)" :aria-label="selectedKeys.includes(item.key) ? 'Batalkan pilihan' : 'Pilih item'">
                  <component :is="selectedKeys.includes(item.key) ? CheckSquare : Square" :size="18" :class="selectedKeys.includes(item.key) ? 'text-blue-600' : 'text-slate-400'" />
                </button>
              </td>
              <td class="px-4 py-4">
                <div class="flex items-start gap-2">
                  <Truck :size="17" class="mt-0.5 shrink-0 text-slate-400" />
                  <div>
                    <p class="max-w-[190px] break-all text-sm font-bold text-slate-900">{{ item.resi || 'Resi belum tersedia' }}</p>
                    <p class="mt-1 text-xs text-slate-500">{{ item.courier || 'Kurir belum diisi' }}</p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-4">
                <p class="text-sm font-semibold text-slate-900">{{ item.orderNumber }}</p>
                <p class="mt-1 text-xs text-slate-500">{{ item.marketplace }}</p>
              </td>
              <td class="px-4 py-4">
<p
  class="max-w-[250px] truncate text-sm font-semibold text-slate-800"
  :title="item.productName"
>
  {{ item.productName }}
</p>                <p class="mt-1 text-xs text-slate-500">{{ item.sku || 'SKU -' }}<span v-if="item.category"> · {{ item.category }}</span></p>
              </td>
              <td class="px-4 py-4">
                <p class="text-sm font-medium text-slate-700">{{ item.storeName }}</p>
                <p class="mt-1 text-xs text-slate-500">{{ item.marketplace }}</p>
              </td>
              <td class="px-4 py-4">
                <p class="text-sm text-slate-700">{{ item.customerName }}</p>
                <p v-if="item.customerPhone" class="mt-1 text-xs text-slate-500">{{ item.customerPhone }}</p>
              </td>
              <td class="px-4 py-4 text-center">
                <span class="inline-flex min-w-10 items-center justify-center rounded-lg bg-slate-100 px-2.5 py-1.5 text-sm font-bold text-slate-800">{{ item.qty }}</span>
              </td>
              <td class="px-4 py-4 text-sm text-slate-600">{{ item.orderDate }}</td>
              <td class="px-4 py-4">
                <div class="flex items-center justify-center gap-2">
                  <button type="button" @click="openDetail(item)" title="Detail Order" class="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100">
                    <Eye :size="15" />
                  </button>
                  <button type="button" @click="startOne(item)" :disabled="startingKeys.includes(item.key)" class="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                    <RefreshCw v-if="startingKeys.includes(item.key)" :size="14" class="animate-spin" />
                    <Play v-else :size="14" />
                    {{ startingKeys.includes(item.key) ? 'Memulai...' : 'Mulai Produksi' }}
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!loading && filteredItems.length === 0">
              <td colspan="9" class="px-6 py-16 text-center">
                <Package :size="38" class="mx-auto text-slate-300" />
                <p class="mt-3 font-semibold text-slate-700">Antrean produksi kosong</p>
                <p class="mt-1 text-sm text-slate-500">Item akan muncul di sini setelah desain difinalisasi dan statusnya menunggu produksi.</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="filteredItems.length > 0" class="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-sm text-slate-500">
          Menampilkan {{ pageStart }}–{{ pageEnd }} dari {{ filteredItems.length }} item antrean
        </p>
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="currentPage <= 1"
            @click="currentPage -= 1"
            class="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <span class="min-w-20 text-center text-sm text-slate-600">
            Halaman {{ currentPage }} / {{ totalPages }}
          </span>
          <button
            type="button"
            :disabled="currentPage >= totalPages"
            @click="currentPage += 1"
            class="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  </div>
</template>