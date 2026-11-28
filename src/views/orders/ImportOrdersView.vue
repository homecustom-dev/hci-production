<script setup lang="ts">
import { ref, computed } from 'vue'
import api from '@/services/api'
import * as XLSX from 'xlsx'

import {
  Upload,
  FileSpreadsheet,
  Store,
  CheckCircle2,
  AlertCircle,
  X,
  Eye,
  RefreshCw,
  Send,
} from 'lucide-vue-next'

interface PreviewRow {
  [key: string]: any
}

interface MasterStore {
  id: number
  name?: string
  store_name?: string
  marketplace?: string
  platform?: string
  is_active?: boolean
}

interface ImportOrder {
  order_number: string
  marketplace: string
  store_name: string
  customer_name: string
  customer_phone: string
  customer_address: string
  product_name: string
  product_sku: string
  qty: number
  price: number
  total_price: number
  courier: string
  resi: string
  order_status: string
  production_status: string
  notes: string
  ordered_at: string | null
}

/* -------------------------------------------------------------------------- */
/* STATE */
/* -------------------------------------------------------------------------- */

const selectedFile = ref<File | null>(null)

const marketplace = ref('')

const stores = ref<MasterStore[]>([])
const selectedStoreId = ref<number | null>(null)
const isLoadingStores = ref(false)

const isDragging = ref(false)
const isReading = ref(false)
const isImporting = ref(false)

const errorMessage = ref('')
const successMessage = ref('')

/**
 * Semua data Excel.
 * Ini yang digunakan untuk proses import.
 */
const allExcelRows = ref<PreviewRow[]>([])

/**
 * Hanya untuk tampilan preview.
 */
const previewData = ref<PreviewRow[]>([])

const headers = ref<string[]>([])

const importResult = ref<any>(null)

/* -------------------------------------------------------------------------- */
/* MARKETPLACE */
/* -------------------------------------------------------------------------- */

const marketplaceOptions = [
  {
    value: 'shopee',
    label: 'Shopee',
  },
  {
    value: 'tiktok_shop',
    label: 'TikTok Shop',
  },
  {
    value: 'tokopedia',
    label: 'Tokopedia',
  },
  {
    value: 'lazada',
    label: 'Lazada',
  },
]

/* -------------------------------------------------------------------------- */
/* COMPUTED */
/* -------------------------------------------------------------------------- */

const previewCount = computed(() => {
  return previewData.value.length
})

const totalExcelRows = computed(() => {
  return allExcelRows.value.length
})

const fileSize = computed(() => {
  if (!selectedFile.value) return ''

  const bytes = selectedFile.value.size

  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
})

const selectedStore = computed(() => {
  if (!selectedStoreId.value) {
    return null
  }

  return (
    stores.value.find(
      (store) =>
        Number(store.id) ===
        Number(selectedStoreId.value),
    ) || null
  )
})

const selectedStoreName = computed(() => {
  if (!selectedStore.value) {
    return ''
  }

  return (
    selectedStore.value.name ||
    selectedStore.value.store_name ||
    ''
  )
})

/* -------------------------------------------------------------------------- */
/* LOAD MASTER TOKO */
/* -------------------------------------------------------------------------- */

async function loadStores() {
  stores.value = []
  selectedStoreId.value = null

  if (!marketplace.value) {
    return
  }

  isLoadingStores.value = true
  errorMessage.value = ''

  try {
    const response = await api.get(
      '/ecommerce-stores',
      {
        params: {
          marketplace: marketplace.value,
        },
      },
    )

    let data: any = response.data

    if (Array.isArray(data)) {
      data = data
    } else if (Array.isArray(data?.data)) {
      data = data.data
    } else if (Array.isArray(data?.stores)) {
      data = data.stores
    } else if (Array.isArray(data?.data?.data)) {
      data = data.data.data
    } else {
      data = []
    }

    const marketplaceValue =
      marketplace.value.toLowerCase()

    stores.value = data.filter(
      (store: MasterStore) => {
        const storeMarketplace = String(
          store.marketplace ||
            store.platform ||
            '',
        ).toLowerCase()

        if (!storeMarketplace) {
          return true
        }

        return (
          storeMarketplace ===
          marketplaceValue
        )
      },
    )

    if (stores.value.length === 0) {
      errorMessage.value =
        `Belum ada Master Toko untuk marketplace ${getMarketplaceLabel()}.`
    }
  } catch (error: any) {
    console.error(
      '[MASTER TOKO] Gagal:',
      error,
    )

    console.error(
      '[MASTER TOKO] Status:',
      error?.response?.status,
    )

    console.error(
      '[MASTER TOKO] Data:',
      error?.response?.data,
    )

    errorMessage.value =
      error?.response?.data?.message ||
      `Gagal mengambil Master Toko untuk ${getMarketplaceLabel()}.`
  } finally {
    isLoadingStores.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* MARKETPLACE CHANGE */
/* -------------------------------------------------------------------------- */

async function handleMarketplaceChange() {
  selectedStoreId.value = null
  stores.value = []

  selectedFile.value = null
  allExcelRows.value = []
  previewData.value = []
  headers.value = []
  importResult.value = null

  errorMessage.value = ''
  successMessage.value = ''

  if (!marketplace.value) {
    return
  }

  await loadStores()
}

/* -------------------------------------------------------------------------- */
/* MARKETPLACE LABEL */
/* -------------------------------------------------------------------------- */

function getMarketplaceLabel() {
  const item =
    marketplaceOptions.find(
      (item) =>
        item.value === marketplace.value,
    )

  return (
    item?.label ||
    marketplace.value ||
    'Marketplace'
  )
}

/* -------------------------------------------------------------------------- */
/* FILE HANDLING */
/* -------------------------------------------------------------------------- */

function handleFile(file: File) {
  errorMessage.value = ''
  successMessage.value = ''
  importResult.value = null

  allExcelRows.value = []
  previewData.value = []
  headers.value = []

  const extension =
    file.name
      .split('.')
      .pop()
      ?.toLowerCase()

  if (
    !extension ||
    !['xlsx', 'xls'].includes(
      extension,
    )
  ) {
    errorMessage.value =
      'File harus berformat XLS atau XLSX.'

    return
  }

  selectedFile.value = file

  readExcel(file)
}

function handleFileInput(event: Event) {
  const target =
    event.target as HTMLInputElement

  if (
    !target.files ||
    target.files.length === 0
  ) {
    return
  }

  handleFile(target.files[0])
}

function handleDrop(event: DragEvent) {
  isDragging.value = false

  if (
    !event.dataTransfer?.files ||
    event.dataTransfer.files.length === 0
  ) {
    return
  }

  handleFile(
    event.dataTransfer.files[0],
  )
}

/* -------------------------------------------------------------------------- */
/* READ EXCEL */
/* -------------------------------------------------------------------------- */

function readExcel(file: File) {
  isReading.value = true

  errorMessage.value = ''
  successMessage.value = ''

  allExcelRows.value = []
  previewData.value = []
  headers.value = []

  const reader = new FileReader()

  reader.onload = (event) => {
    try {
      const data =
        event.target?.result

      if (!data) {
        throw new Error(
          'Data file kosong atau tidak dapat dibaca.',
        )
      }

      const workbook =
        XLSX.read(data, {
          type: 'array',
          cellDates: true,
        })

      if (
        !workbook.SheetNames.length
      ) {
        throw new Error(
          'Tidak ditemukan sheet pada file Excel.',
        )
      }

      const firstSheetName =
        workbook.SheetNames[0]

      const worksheet =
        workbook.Sheets[
          firstSheetName
        ]

      if (!worksheet) {
        throw new Error(
          'Worksheet Excel tidak ditemukan.',
        )
      }

      const rows =
        XLSX.utils.sheet_to_json<PreviewRow>(
          worksheet,
          {
            defval: '',
            raw: false,
          },
        )

      if (!rows.length) {
        throw new Error(
          'Data pada file Excel kosong.',
        )
      }

      /**
       * SIMPAN SEMUA DATA
       */
      allExcelRows.value = rows

      /**
       * PREVIEW hanya 100 baris.
       */
      previewData.value =
        rows.slice(0, 100)

      headers.value =
        Object.keys(rows[0])

      successMessage.value =
        `File berhasil dibaca. Ditemukan ${rows.length} baris data.`

    } catch (error: any) {
      console.error(
        '[EXCEL] Gagal parsing:',
        error,
      )

      errorMessage.value =
        error?.message ||
        'Gagal membaca file Excel.'
    } finally {
      isReading.value = false
    }
  }

  reader.onerror = () => {
    errorMessage.value =
      'Browser gagal membaca file Excel. Coba gunakan file XLSX lain.'

    isReading.value = false
  }

  reader.onabort = () => {
    errorMessage.value =
      'Pembacaan file Excel dibatalkan.'

    isReading.value = false
  }

  try {
    reader.readAsArrayBuffer(file)
  } catch (error: any) {
    errorMessage.value =
      error?.message ||
      'File Excel gagal dibaca.'

    isReading.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* REMOVE / RESET */
/* -------------------------------------------------------------------------- */

function removeFile() {
  selectedFile.value = null

  allExcelRows.value = []
  previewData.value = []
  headers.value = []

  errorMessage.value = ''
  successMessage.value = ''

  importResult.value = null
}

function resetPreview() {
  removeFile()

  marketplace.value = ''

  stores.value = []

  selectedStoreId.value =
    null
}

/* -------------------------------------------------------------------------- */
/* NORMALISASI HEADER */
/* -------------------------------------------------------------------------- */

function normalizeHeader(
  value: string,
): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(
      /[_-]/g,
      ' ',
    )
}

/* -------------------------------------------------------------------------- */
/* FORMAT CELL */
/* -------------------------------------------------------------------------- */

function formatCell(
  value: unknown,
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return ''
  }

  if (value instanceof Date) {
    return value.toLocaleDateString(
      'id-ID',
    )
  }

  if (
    typeof value === 'number'
  ) {
    return value.toLocaleString(
      'id-ID',
    )
  }

  return String(value)
}

/* -------------------------------------------------------------------------- */
/* FIND COLUMN */
/* -------------------------------------------------------------------------- */

function findColumn(
  row: PreviewRow,
  candidates: string[],
): any {
  const rowKeys =
    Object.keys(row)

  for (
    const candidate of candidates
  ) {
    const normalizedCandidate =
      normalizeHeader(
        candidate,
      )

    const foundKey =
      rowKeys.find(
        (key) =>
          normalizeHeader(
            key,
          ) ===
          normalizedCandidate,
      )

    if (
      foundKey !== undefined
    ) {
      return row[foundKey]
    }
  }

  for (
    const candidate of candidates
  ) {
    const normalizedCandidate =
      normalizeHeader(
        candidate,
      )

    const foundKey =
      rowKeys.find(
        (key) => {
          const normalizedKey =
            normalizeHeader(
              key,
            )

          return (
            normalizedKey.includes(
              normalizedCandidate,
            ) ||
            normalizedCandidate.includes(
              normalizedKey,
            )
          )
        },
      )

    if (
      foundKey !== undefined
    ) {
      return row[foundKey]
    }
  }

  return ''
}

/* -------------------------------------------------------------------------- */
/* PARSE NUMBER */
/* -------------------------------------------------------------------------- */

function parseNumber(
  value: any,
): number {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return 0
  }

  if (
    typeof value === 'number'
  ) {
    return value
  }

  let stringValue =
    String(value)
      .trim()
      .replace(
        /\s/g,
        '',
      )

  if (
    stringValue.includes('.') &&
    stringValue.includes(',')
  ) {
    stringValue =
      stringValue
        .replace(
          /\./g,
          '',
        )
        .replace(
          ',',
          '.',
        )
  } else if (
    stringValue.includes(',')
  ) {
    stringValue =
      stringValue.replace(
        ',',
        '.',
      )
  }

  stringValue =
    stringValue.replace(
      /[^\d.-]/g,
      '',
    )

  const result =
    Number(
      stringValue,
    )

  return Number.isFinite(
    result,
  )
    ? result
    : 0
}

function parseOrderedAt(value: any): string | null {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return null
  }

  // Jika Excel mengembalikan Date
  if (value instanceof Date) {
    if (isNaN(value.getTime())) {
      return null
    }

    const year = value.getFullYear()
    const month = String(
      value.getMonth() + 1,
    ).padStart(2, '0')
    const day = String(
      value.getDate(),
    ).padStart(2, '0')
    const hours = String(
      value.getHours(),
    ).padStart(2, '0')
    const minutes = String(
      value.getMinutes(),
    ).padStart(2, '0')
    const seconds = String(
      value.getSeconds(),
    ).padStart(2, '0')

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
  }

  let stringValue = String(value).trim()

  if (!stringValue) {
    return null
  }

  /*
  |--------------------------------------------------------------------------
  | Format Excel:
  | 11/11/2026 14:35:22
  |--------------------------------------------------------------------------
  */
  let match = stringValue.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/,
  )

  if (match) {
    const day = match[1].padStart(2, '0')
    const month = match[2].padStart(2, '0')
    const year = match[3]
    const hour = match[4].padStart(2, '0')
    const minute = match[5].padStart(2, '0')
    const second = (
      match[6] || '00'
    ).padStart(2, '0')

    return `${year}-${month}-${day} ${hour}:${minute}:${second}`
  }

  /*
  |--------------------------------------------------------------------------
  | Format:
  | 2026-11-11 14:35:22
  |--------------------------------------------------------------------------
  */
  match = stringValue.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/,
  )

  if (match) {
    const year = match[1]
    const month = match[2].padStart(2, '0')
    const day = match[3].padStart(2, '0')
    const hour = match[4].padStart(2, '0')
    const minute = match[5].padStart(2, '0')
    const second = (
      match[6] || '00'
    ).padStart(2, '0')

    return `${year}-${month}-${day} ${hour}:${minute}:${second}`
  }

  /*
  |--------------------------------------------------------------------------
  | Format ISO:
  | 2026-11-11T14:35:22
  |--------------------------------------------------------------------------
  */
  const date = new Date(stringValue)

  if (!isNaN(date.getTime())) {
    const year = date.getFullYear()
    const month = String(
      date.getMonth() + 1,
    ).padStart(2, '0')
    const day = String(
      date.getDate(),
    ).padStart(2, '0')
    const hour = String(
      date.getHours(),
    ).padStart(2, '0')
    const minute = String(
      date.getMinutes(),
    ).padStart(2, '0')
    const second = String(
      date.getSeconds(),
    ).padStart(2, '0')

    return `${year}-${month}-${day} ${hour}:${minute}:${second}`
  }

  return null
}

/* -------------------------------------------------------------------------- */
/* PARSE MARKETPLACE PRICE */
/* -------------------------------------------------------------------------- */

function parseMarketplacePrice(
  value: any,
): number {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return 0
  }

  /**
   * Marketplace:
   * 53.50 = Rp53.500
   */
  if (
    typeof value === 'number'
  ) {
    return Math.round(
      value * 1000,
    )
  }

  let stringValue =
    String(value)
      .trim()
      .replace(
        /\s/g,
        '',
      )

  if (!stringValue) {
    return 0
  }

  if (
    stringValue.includes('.') &&
    stringValue.includes(',')
  ) {
    stringValue =
      stringValue
        .replace(
          /\./g,
          '',
        )
        .replace(
          ',',
          '.',
        )
  } else if (
    stringValue.includes(',')
  ) {
    stringValue =
      stringValue.replace(
        ',',
        '.',
      )
  }

  stringValue =
    stringValue.replace(
      /[^\d.-]/g,
      '',
    )

  const result =
    Number(
      stringValue,
    )

  if (
    !Number.isFinite(
      result,
    )
  ) {
    return 0
  }

  return Math.round(
    result * 1000,
  )
}

/* -------------------------------------------------------------------------- */
/* NORMALIZE ORDER NUMBER */
/* -------------------------------------------------------------------------- */

function normalizeOrderNumber(
  value: any,
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return ''
  }

  let result =
    String(value)
      .trim()

  result =
    result.replace(
      /\s+/g,
      ' ',
    )

  if (
    /^\d+\.0$/.test(
      result,
    )
  ) {
    result =
      result.replace(
        /\.0$/,
        '',
      )
  }

  return result
}

/* -------------------------------------------------------------------------- */
/* MAPPING EXCEL → API */
/* -------------------------------------------------------------------------- */

function mapRow(
  row: PreviewRow,
): ImportOrder {
  const orderNumber =
    normalizeOrderNumber(
      findColumn(
        row,
        [
          'order number',
          'order id',
          'order sn',
          'order no',
          'order no.',
          'nomor pesanan',
          'nomor order',
          'no pesanan',
          'no. pesanan',
          'no order',
          'no. order',
          'pesanan',
        ],
      ),
    )

    const orderedAt = parseOrderedAt(
  findColumn(
    row,
    [
      'ordered at',
      'order date',
      'order time',
      'order datetime',
      'waktu pesanan',
      'waktu pesanan dibuat',
      'waktu order',
      'tanggal pesanan',
      'tanggal order',
      'created at',
      'created time',
      'pesanan dibuat',
      'dibuat pada',
    ],
  ),
)

  const qty =
    parseNumber(
      findColumn(
        row,
        [
          'qty',
          'quantity',
          'jumlah',
          'jumlah produk',
          'product quantity',
        ],
      ),
    ) || 1

  const price =
    parseMarketplacePrice(
      findColumn(
        row,
        [
          'price',
          'harga',
          'harga produk',
          'harga satuan',
          'product price',
        ],
      ),
    )

  const totalPrice =
    parseMarketplacePrice(
      findColumn(
        row,
        [
          'total price',
          'total harga',
          'jumlah harga',
          'total pembayaran',
          'harga total',
          'order total',
        ],
      ),
    ) ||
    price * qty

  return {
    order_number:
      orderNumber,

    marketplace:
      marketplace.value,

    store_name:
      selectedStoreName.value,

    customer_name:
      String(
        findColumn(
          row,
          [
            'customer',
            'customer name',
            'buyer',
            'buyer name',
            'nama pembeli',
            'nama penerima',
          ],
        ) || '',
      ),

    customer_phone:
      String(
        findColumn(
          row,
          [
            'phone',
            'phone number',
            'telephone',
            'telp',
            'telepon',
            'nomor telepon',
            'no telepon',
            'no. telepon',
            'nomor hp',
            'no hp',
            'no. hp',
          ],
        ) || '',
      ),

    customer_address:
      String(
        findColumn(
          row,
          [
            'address',
            'shipping address',
            'alamat',
            'alamat pengiriman',
            'alamat penerima',
          ],
        ) || '',
      ),

    product_name:
      String(
        findColumn(
          row,
          [
            'product',
            'product name',
            'item',
            'item name',
            'nama produk',
            'produk',
          ],
        ) || '',
      ),

    product_sku:
      String(
        findColumn(
          row,
          [
            'sku',
            'product sku',
            'seller sku',
            'kode produk',
          ],
        ) || '',
      ),

    qty,

    price,

    total_price:
      totalPrice,

    courier:
      String(
        findColumn(
          row,
          [
            'courier',
            'shipping provider',
            'shipping method',
            'ekspedisi',
            'kurir',
            'jasa kirim',
          ],
        ) || '',
      ),

    resi:
      String(
        findColumn(
          row,
          [
            'resi',
            'tracking number',
            'tracking no',
            'awb',
            'nomor resi',
            'no resi',
          ],
        ) || '',
      ),

    order_status:
      'menunggu_desain',

    production_status:
      'belum_dikirim',

    notes:
      String(
        findColumn(
          row,
          [
            'note',
            'notes',
            'catatan',
            'remark',
            'remarks',
          ],
        ) || '',
      ),

    ordered_at:
orderedAt
  }
}

/* -------------------------------------------------------------------------- */
/* VALIDASI */
/* -------------------------------------------------------------------------- */

function validateOrders(
  orders: ImportOrder[],
) {
  const errors: string[] = []

  orders.forEach(
    (order, index) => {
      const rowNumber =
        index + 2

      if (
        !order.order_number
      ) {
        errors.push(
          `Baris ${rowNumber}: nomor pesanan kosong.`,
        )
      }

      if (
        !order.product_name
      ) {
        errors.push(
          `Baris ${rowNumber}: nama produk kosong.`,
        )
      }

      if (
        !order.qty ||
        order.qty <= 0
      ) {
        errors.push(
          `Baris ${rowNumber}: qty tidak valid.`,
        )
      }
    },
  )

  return errors
}

/* -------------------------------------------------------------------------- */
/* IMPORT */
/* -------------------------------------------------------------------------- */

async function importOrders() {
  errorMessage.value = ''
  successMessage.value = ''
  importResult.value = null

  if (!marketplace.value) {
    errorMessage.value =
      'Silakan pilih marketplace.'

    return
  }

  if (
    !selectedStoreId.value
  ) {
    errorMessage.value =
      'Silakan pilih Master Toko terlebih dahulu.'

    return
  }

  if (
    !selectedStoreName.value
  ) {
    errorMessage.value =
      'Nama Master Toko tidak ditemukan.'

    return
  }

  if (!selectedFile.value) {
    errorMessage.value =
      'Silakan pilih file Excel terlebih dahulu.'

    return
  }

  if (
    !allExcelRows.value.length
  ) {
    errorMessage.value =
      'Tidak ada data yang dapat diimport.'

    return
  }

  isImporting.value = true

  try {
    /**
     * IMPORT SEMUA BARIS EXCEL,
     * bukan hanya 100 baris preview.
     */
    const orders =
      allExcelRows.value.map(
        mapRow,
      )

    const validationErrors =
      validateOrders(
        orders,
      )

    if (
      validationErrors.length > 0
    ) {
      errorMessage.value =
        validationErrors
          .slice(0, 10)
          .join(' ')

      if (
        validationErrors.length >
        10
      ) {
        errorMessage.value +=
          ` Dan ${
            validationErrors.length -
            10
          } error lainnya.`
      }

      return
    }

    console.log(
      '[PRODUCTION IMPORT ORDERS]',
      {
        marketplace:
          marketplace.value,

        store_id:
          selectedStoreId.value,

        store_name:
          selectedStoreName.value,

        total_orders:
          orders.length,

        orders,
      },
    )

    const response =
      await api.post(
        '/ecommerce/orders/import',
        {
          marketplace:
            marketplace.value,

          store_id:
            selectedStoreId.value,

          orders,
        },
      )

    console.log(
      '[IMPORT RESPONSE]',
      response.data,
    )

    importResult.value =
      response.data

    const summary =
      response.data?.summary

    successMessage.value =
      `Import selesai. ${
        summary?.imported ??
        0
      } pesanan berhasil masuk.`

  } catch (error: any) {
    console.error(
      'Import orders error:',
      error,
    )

    if (
      error.response?.data
        ?.message
    ) {
      errorMessage.value =
        error.response.data
          .message

    } else if (
      error.response?.data
        ?.errors
    ) {
      errorMessage.value =
        Object.values(
          error.response.data
            .errors,
        )
          .flat()
          .join(' ')

    } else {
      errorMessage.value =
        'Gagal menghubungkan ke server Laravel.'
    }

  } finally {
    isImporting.value =
      false
  }
}
</script>

<template>
  <div class="space-y-6">

    <!-- HEADER -->
    <div>
      <div class="flex items-center gap-3">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600"
        >
          <FileSpreadsheet :size="22" />
        </div>

        <div>
          <h1
            class="text-2xl font-bold text-slate-900"
          >
            Import Pesanan
          </h1>

          <p
            class="mt-1 text-sm text-slate-500"
          >
            Import pesanan marketplace
            menggunakan file XLS / XLSX
          </p>
        </div>
      </div>
    </div>

    <!-- ERROR -->
    <div
      v-if="errorMessage"
      class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
    >
      <AlertCircle
        :size="20"
        class="mt-0.5 shrink-0 text-red-500"
      />

      <div class="flex-1">
        <p
          class="text-sm font-semibold text-red-700"
        >
          Import gagal
        </p>

        <p
          class="mt-1 text-sm text-red-600"
        >
          {{ errorMessage }}
        </p>
      </div>

      <button
        type="button"
        class="text-red-400 hover:text-red-600"
        @click="errorMessage = ''"
      >
        <X :size="18" />
      </button>
    </div>

    <!-- SUCCESS -->
    <div
      v-if="successMessage"
      class="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
    >
      <CheckCircle2
        :size="20"
        class="mt-0.5 shrink-0 text-emerald-500"
      />

      <div>
        <p
          class="text-sm font-semibold text-emerald-700"
        >
          Import berhasil
        </p>

        <p
          class="mt-1 text-sm text-emerald-600"
        >
          {{ successMessage }}
        </p>
      </div>
    </div>

    <!-- RESULT -->
    <div
      v-if="importResult"
      class="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      <div
        class="rounded-xl border border-slate-200 bg-white p-5"
      >
        <p class="text-xs text-slate-500">
          Total
        </p>

        <p
          class="mt-1 text-2xl font-bold text-slate-900"
        >
          {{
            importResult.summary?.total ??
            0
          }}
        </p>
      </div>

      <div
        class="rounded-xl border border-emerald-200 bg-emerald-50 p-5"
      >
        <p
          class="text-xs text-emerald-600"
        >
          Berhasil
        </p>

        <p
          class="mt-1 text-2xl font-bold text-emerald-700"
        >
          {{
            importResult.summary?.imported ??
            0
          }}
        </p>
      </div>

      <div
        class="rounded-xl border border-amber-200 bg-amber-50 p-5"
      >
        <p
          class="text-xs text-amber-600"
        >
          Dilewati
        </p>

        <p
          class="mt-1 text-2xl font-bold text-amber-700"
        >
          {{
            importResult.summary?.skipped ??
            0
          }}
        </p>
      </div>
    </div>

    <!-- MAIN -->
    <div
      class="grid grid-cols-1 gap-6 xl:grid-cols-3"
    >

      <!-- LEFT -->
      <div
        class="space-y-6 xl:col-span-2"
      >

        <!-- MARKETPLACE -->
        <div
          class="rounded-2xl border border-slate-200 bg-white p-6 "
        >
          <div
            class="mb-5 flex items-center gap-3"
          >
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100"
            >
              <Store
                :size="19"
                class="text-slate-600"
              />
            </div>

            <div>
              <h2
                class="font-semibold text-slate-900"
              >
                Pilih Marketplace
              </h2>

              <p
                class="text-sm text-slate-500"
              >
                Tentukan sumber pesanan
                yang akan diimport
              </p>
            </div>
          </div>

          <div
            class="grid grid-cols-2 gap-3 md:grid-cols-4"
          >
            <button
              v-for="item in marketplaceOptions"
              :key="item.value"
              type="button"
              class="rounded-xl border px-4 py-4 text-sm font-medium transition"
              :class="
                marketplace === item.value
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-slate-50'
              "
              @click="
                marketplace = item.value;
                handleMarketplaceChange()
              "
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <!-- MASTER TOKO -->
        <div
          v-if="marketplace"
          class="rounded-2xl border border-slate-200 bg-white p-6 "
        >
          <div
            class="mb-5 flex items-center gap-3"
          >
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50"
            >
              <Store
                :size="19"
                class="text-indigo-600"
              />
            </div>

            <div>
              <h2
                class="font-semibold text-slate-900"
              >
                Pilih Master Toko
              </h2>

              <p
                class="text-sm text-slate-500"
              >
                Toko ini akan digunakan
                untuk semua pesanan
                dari file yang diimport
              </p>
            </div>
          </div>

          <div
            v-if="isLoadingStores"
            class="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600"
          >
            <RefreshCw
              :size="17"
              class="animate-spin"
            />

            Memuat Master Toko...
          </div>

          <div
            v-else
            class="space-y-3"
          >
            <select
              v-model="selectedStoreId"
              class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option :value="null">
                -- Pilih Master Toko --
              </option>

              <option
                v-for="store in stores"
                :key="store.id"
                :value="store.id"
              >
                {{
                  store.name ||
                  store.store_name
                }}
              </option>
            </select>

            <div
              v-if="selectedStore"
              class="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3"
            >
              <CheckCircle2
                :size="17"
                class="text-emerald-600"
              />

              <div class="text-sm">
                <span
                  class="text-emerald-600"
                >
                  Toko dipilih:
                </span>

                <span
                  class="ml-1 font-semibold text-emerald-700"
                >
                  {{ selectedStoreName }}
                </span>
              </div>
            </div>

            <p
              v-if="
                !stores.length &&
                !isLoadingStores
              "
              class="text-sm text-amber-600"
            >
              Belum ada Master Toko
              untuk marketplace ini.
            </p>
          </div>
        </div>

        <!-- UPLOAD -->
        <div
          class="rounded-2xl border border-slate-200 bg-white p-6 "
        >
          <div class="mb-5">
            <h2
              class="font-semibold text-slate-900"
            >
              Upload File Pesanan
            </h2>

            <p
              class="text-sm text-slate-500"
            >
              Upload file XLS atau XLSX
              dari marketplace
            </p>
          </div>

          <label
            class="block cursor-pointer"
            @dragover.prevent="
              isDragging = true
            "
            @dragleave.prevent="
              isDragging = false
            "
            @drop.prevent="
              handleDrop
            "
          >
            <div
              class="rounded-2xl border-2 border-dashed p-8 text-center transition"
              :class="
                isDragging
                  ? 'border-indigo-500 bg-indigo-50'
                  : 'border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/50'
              "
            >
              <div
                class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white "
              >
                <Upload
                  :size="24"
                  class="text-indigo-600"
                />
              </div>

              <p
                class="mt-4 text-sm font-semibold text-slate-800"
              >
                {{
                  selectedFile
                    ? selectedFile.name
                    : 'Klik atau drag file Excel ke sini'
                }}
              </p>

              <p
                class="mt-1 text-xs text-slate-500"
              >
                Format XLS / XLSX
              </p>

              <p
                v-if="selectedFile"
                class="mt-2 text-xs text-slate-500"
              >
                {{ fileSize }}
              </p>

              <input
                type="file"
                accept=".xls,.xlsx"
                class="hidden"
                @change="
                  handleFileInput
                "
              />
            </div>
          </label>

          <!-- READING -->
          <div
            v-if="isReading"
            class="mt-4 flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4"
          >
            <RefreshCw
              :size="18"
              class="animate-spin text-indigo-600"
            />

            <div>
              <p
                class="text-sm font-semibold text-indigo-700"
              >
                Membaca data Excel...
              </p>

              <p
                class="text-xs text-indigo-600"
              >
                Mohon tunggu.
              </p>
            </div>
          </div>

          <!-- FILE SELECTED -->
          <div
            v-if="
              selectedFile &&
              !isReading
            "
            class="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50"
            >
              <FileSpreadsheet
                :size="20"
                class="text-emerald-600"
              />
            </div>

            <div class="flex-1">
              <p
                class="text-sm font-semibold text-slate-800"
              >
                {{ selectedFile.name }}
              </p>

              <p
                class="text-xs text-slate-500"
              >
                {{ fileSize }}
              </p>
            </div>

            <button
              type="button"
              class="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500"
              @click="removeFile"
            >
              <X :size="18" />
            </button>
          </div>
        </div>

        <!-- PREVIEW -->
        <div
          v-if="previewData.length"
          class="rounded-2xl border border-slate-200 bg-white "
        >
          <div
            class="flex items-center justify-between border-b border-slate-200 px-6 py-4"
          >
            <div
              class="flex items-center gap-3"
            >
              <div
                class="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100"
              >
                <Eye
                  :size="19"
                  class="text-slate-600"
                />
              </div>

              <div>
                <h2
                  class="font-semibold text-slate-900"
                >
                  Preview Data
                </h2>

                <p
                  class="text-xs text-slate-500"
                >
                  Menampilkan
                  {{ previewCount }}
                  dari
                  {{ totalExcelRows }}
                  baris
                </p>
              </div>
            </div>
          </div>

          <div
            class="overflow-x-auto"
          >
            <table
              class="min-w-full text-left text-xs"
            >
              <thead
                class="bg-slate-50"
              >
                <tr>
                  <th
                    class="whitespace-nowrap px-4 py-3 font-semibold text-slate-600"
                  >
                    #
                  </th>

                  <th
                    v-for="header in headers"
                    :key="header"
                    class="whitespace-nowrap px-4 py-3 font-semibold text-slate-600"
                  >
                    {{ header }}
                  </th>
                </tr>
              </thead>

              <tbody
                class="divide-y divide-slate-100"
              >
                <tr
                  v-for="(
                    row,
                    index
                  ) in previewData"
                  :key="index"
                  class="hover:bg-slate-50"
                >
                  <td
                    class="whitespace-nowrap px-4 py-3 font-medium text-slate-500"
                  >
                    {{ index + 1 }}
                  </td>

                  <td
                    v-for="header in headers"
                    :key="header"
                    class="whitespace-nowrap px-4 py-3 text-slate-700"
                  >
                    {{
                      formatCell(
                        row[header],
                      )
                    }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

      </div>

      <!-- RIGHT -->
      <div class="space-y-6">

        <!-- SUMMARY -->
        <div
          class="rounded-2xl border border-slate-200 bg-white p-6 "
        >
          <h2
            class="font-semibold text-slate-900"
          >
            Ringkasan Import
          </h2>

          <div
            class="mt-5 space-y-4"
          >
            <div>
              <p
                class="text-xs text-slate-500"
              >
                Marketplace
              </p>

              <p
                class="mt-1 font-semibold text-slate-800"
              >
                {{ getMarketplaceLabel() }}
              </p>
            </div>

            <div>
              <p
                class="text-xs text-slate-500"
              >
                Master Toko
              </p>

              <p
                class="mt-1 font-semibold text-slate-800"
              >
                {{ selectedStoreName || '-' }}
              </p>
            </div>

            <div>
              <p
                class="text-xs text-slate-500"
              >
                File
              </p>

              <p
                class="mt-1 break-all font-semibold text-slate-800"
              >
                {{ selectedFile?.name || '-' }}
              </p>
            </div>

            <div>
              <p
                class="text-xs text-slate-500"
              >
                Total Data
              </p>

              <p
                class="mt-1 font-semibold text-slate-800"
              >
                {{ totalExcelRows }} baris
              </p>
            </div>

            <div>
              <p
                class="text-xs text-slate-500"
              >
                Preview
              </p>

              <p
                class="mt-1 font-semibold text-slate-800"
              >
                {{ previewCount }} baris
              </p>
            </div>
          </div>
        </div>

        <!-- INFO -->
        <div
          class="rounded-2xl border border-indigo-200 bg-indigo-50 p-6"
        >
          <div class="flex gap-3">
            <AlertCircle
              :size="19"
              class="mt-0.5 shrink-0 text-indigo-600"
            />

            <div>
              <p
                class="text-sm font-semibold text-indigo-800"
              >
                Perhatian
              </p>

              <ul
                class="mt-2 space-y-2 text-xs leading-5 text-indigo-700"
              >
                <li>
                  • Pilih marketplace
                  terlebih dahulu.
                </li>

                <li>
                  • Pilih Master Toko
                  sebelum import.
                </li>

                <li>
                  • Nomor pesanan wajib
                  tersedia.
                </li>

                <li>
                  • Nama produk wajib
                  tersedia.
                </li>

                <li>
                  • Semua baris Excel
                  akan diproses saat
                  import.
                </li>

                <li>
                  • Preview hanya
                  menampilkan 100 baris.
                </li>

                <li>
                  • Pesanan yang sudah
                  pernah diimport akan
                  dilewati oleh server.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <!-- ACTION -->
        <div
          class="rounded-2xl border border-slate-200 bg-white p-6 "
        >
          <button
            type="button"
            class="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="
              isImporting ||
              isReading ||
              !marketplace ||
              !selectedStoreId ||
              !selectedFile ||
              !allExcelRows.length
            "
            @click="importOrders"
          >
            <RefreshCw
              v-if="isImporting"
              :size="18"
              class="animate-spin"
            />

            <Send
              v-else
              :size="18"
            />

            {{
              isImporting
                ? 'Mengimport...'
                : 'Import Pesanan'
            }}
          </button>

          <button
            type="button"
            class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            @click="resetPreview"
          >
            <RefreshCw :size="17" />

            Reset
          </button>
        </div>

      </div>

    </div>
  </div>
</template>