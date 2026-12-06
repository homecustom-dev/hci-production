<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search,
  RefreshCw,
  Factory,
  Package,
  CheckCircle2,
  Eye,
  Truck,
  Store,
  UserRound,
  CalendarDays,
  Image as ImageIcon,
  AlertCircle,
  Check,
  X,
  Printer,
  CheckSquare,
} from 'lucide-vue-next'
import api from '@/services/api'
import PrintShippingLabel from '@/components/print/PrintShippingLabel.vue'
import PrintPin from '@/components/print/PrintPin.vue'
import PrintKipas from '@/components/print/PrintKipas.vue'
import PrintGanci from '@/components/print/PrintGanci.vue'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'

GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url,
).toString()

/* -------------------------------------------------------------------------- */
/* TYPES                                                                      */
/* -------------------------------------------------------------------------- */
interface BackendCategory {
  name?: string | null
  category_name?: string | null
  code?: string | null
}

interface BackendProduct {
  name?: string | null
  product_name?: string | null
  sku?: string | null
  product_sku?: string | null
  category?: BackendCategory | null
}

interface BackendOrderItem {
  id: number | string
  order_id?: number | string | null
  product_name?: string | null
  product_sku?: string | null
  qty?: number | string | null
  design_status?: string | null
  production_status?: string | null
  notes?: string | null
  updated_at?: string | null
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
  courier?: string | null
  resi?: string | null
  tracking_number?: string | null
  resi_pdf_path?: string | null
  resi_pdf_page?: number | string | null
  resi_pdf_url?: string | null
  order_status?: string | null
  production_status?: string | null
  ordered_at?: string | null
  imported_at?: string | null
  created_at?: string | null
  updated_at?: string | null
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
  image_endpoint?: string | null
  front_image_endpoint?: string | null
  back_image_endpoint?: string | null
}

interface DesignPreview {
  id: number | string
  designNumber: number | string
  designQty: number
  imageUrl: string
  imageError: boolean
  widthMm: number
  heightMm: number
  hasPhysicalSize: boolean
  frontImageUrl?: string
  backImageUrl?: string
  shape?: string
}

interface ProductionItem {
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
  courier: string
  resi: string
  resiPdfPath: string
  resiPdfPage: number
  resiPdfUrl: string
  orderDate: string
  updatedAt: string
  notes: string
  status: string
  designs: DesignPreview[]
  loadingDesigns: boolean
  designsLoaded: boolean
  showDesigns: boolean
  completing: boolean
}

interface PrintPiece {
  key: string
  imageUrl: string
  frontImageUrl?: string
  backImageUrl?: string
  sideWidthMm?: number
  shape?: string
  widthMm: number
  heightMm: number
  resi: string
  courier: string
  orderNumber: string
  product: string
  sku: string
  category: string
  designNumber: number | string
  copyNumber: number
  copyTotal: number
  orderItemQty: number
  x: number
  y: number
}

interface ShippingPdfPage {
  key: string
  orderId: number
  orderNumber: string
  resi: string
  courier: string
  pageNumber: number
  imageUrl: string
  loading: boolean
  error: string
}

interface PrintPage {
  number: number
  pieces: PrintPiece[]
  shipping: ShippingPdfPage[]
}

/* -------------------------------------------------------------------------- */
/* STATE                                                                      */
/* -------------------------------------------------------------------------- */
const router = useRouter()
const loading = ref(false)
const refreshing = ref(false)
const search = ref('')
const currentPage = ref(1)
const itemsPerPage = 10
const errorMessage = ref('')
const actionError = ref('')
const successMessage = ref('')
const items = ref<ProductionItem[]>([])
const imageUrls = new Set<string>()
const confirmingItem = ref<ProductionItem | null>(null)
const selectedKeys = ref<string[]>([])
const showPrintPreview = ref(false)
const printError = ref('')
const printMode = ref<'normal' | 'massal'>('normal')
const printItems = ref<ProductionItem[]>([])
const shippingPdfPages = ref<ShippingPdfPage[]>([])

/* -------------------------------------------------------------------------- */
/* HELPERS                                                                    */
/* -------------------------------------------------------------------------- */
function normalizeStatus(value?: string | null): string {
  return String(value ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
}

function isInProduction(value?: string | null): boolean {
  return ['proses_produksi', 'production_process', 'in_production'].includes(normalizeStatus(value))
}

function isCompleted(value?: string | null): boolean {
  return ['selesai', 'completed', 'done', 'production_completed'].includes(normalizeStatus(value))
}

function toNumber(value: number | string | null | undefined): number {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number : 0
}

function positiveNumber(...values: Array<number | string | null | undefined>): number {
  for (const value of values) {
    const number = Number(value)
    if (Number.isFinite(number) && number > 0) return number
  }
  return 0
}

function getDesignSize(group: DesignGroupApi, productName = '', categoryName = ''): { width: number; height: number; known: boolean } {
  const data = group.design_data || {}
  const isPin = /pin/i.test(`${productName} ${categoryName}`)
  const pinSize = isPin ? positiveNumber(group.pin_size_mm, data.pin_size_mm) : 0
  const widthValue = positiveNumber(data.width_mm, data.widthMm, data.width, data.design_width_mm, data.size_mm, pinSize)
  const heightValue = positiveNumber(data.height_mm, data.heightMm, data.height, data.design_height_mm, data.size_mm, pinSize, widthValue)
  return { width: widthValue || 44, height: heightValue || widthValue || 44, known: Boolean(widthValue && heightValue) }
}

function isKipasProduct(productName = '', categoryName = '', sku = ''): boolean {
  return /kipas/i.test(`${productName} ${categoryName} ${sku}`)
}

function isGanciProduct(productName = '', categoryName = '', sku = ''): boolean {
  return /ganci|gantungan\s*kunci|keychain/i.test(`${productName} ${categoryName} ${sku}`)
}

function getProductPrintSize(
  width: number,
  height: number,
  productName = '',
  categoryName = '',
  sku = '',
): { width: number; height: number } {
  // Ukuran fisik cut-line Kipas dari template Adobe Illustrator.
  if (isKipasProduct(productName, categoryName, sku)) {
    return { width: 203.22, height: 151.17 }
  }

  // Ganci memakai ukuran fisik per sisi dari design_data (mm).
  if (isGanciProduct(productName, categoryName, sku)) {
    return { width, height }
  }

  return { width, height }
}

function getPrintComponent(productName = '', categoryName = '', sku = '') {
  if (isGanciProduct(productName, categoryName, sku)) return PrintGanci
  return isKipasProduct(productName, categoryName, sku) ? PrintKipas : PrintPin
}

function extractPayload(value: any): any {
  return value?.data?.data ?? value?.data ?? value
}

function extractOrders(value: any): BackendOrder[] | null {
  if (Array.isArray(value?.data?.data)) return value.data.data
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.orders)) return value.orders
  if (Array.isArray(value)) return value
  return null
}

function getOrderItems(order: BackendOrder): BackendOrderItem[] {
  for (const candidate of [order.items, order.order_items, order.ecommerce_order_items]) {
    if (Array.isArray(candidate)) return candidate
    if (candidate && Array.isArray(candidate.data)) return candidate.data
  }
  return []
}

function getCategory(item: BackendOrderItem): string {
  return item.category?.name || item.category?.category_name ||
    item.product_category?.name || item.product_category?.category_name ||
    item.product?.category?.name || item.product?.category?.category_name || '-'
}

function getProductName(item: BackendOrderItem): string {
  return item.product_name || item.product?.product_name || item.product?.name || 'Produk tidak diketahui'
}

function getSku(item: BackendOrderItem): string {
  return item.product_sku || item.product?.product_sku || item.product?.sku || '-'
}

function formatMarketplace(value?: string | null): string {
  if (!value) return '-'
  switch (normalizeStatus(value)) {
    case 'shopee': return 'Shopee'
    case 'tiktok':
    case 'tiktok_shop': return 'TikTok Shop'
    case 'tokopedia': return 'Tokopedia'
    case 'lazada': return 'Lazada'
    default: return value
  }
}

function formatDate(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
}

function formatDateTime(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function normalizeImageEndpoint(endpoint: string): string {
  if (/^https?:\/\//i.test(endpoint)) return endpoint
  return endpoint.startsWith('/api/') ? endpoint.slice(4) : endpoint
}

function getImageEndpoint(group: DesignGroupApi, orderId: number, itemId: number): string {
  const endpoint = group.image_endpoint || `/ecommerce/orders/${orderId}/items/${itemId}/designs/${group.id}/image`
  return normalizeImageEndpoint(endpoint)
}

function getGanciCombinedEndpoint(group: DesignGroupApi, orderId: number, itemId: number): string {
  const endpoint = group.image_endpoint || `/ecommerce/orders/${orderId}/items/${itemId}/designs/${group.id}/image`
  return normalizeImageEndpoint(endpoint)
}

function getGanciSideEndpoint(group: DesignGroupApi, side: 'front' | 'back'): string | null {
  const endpoint = side === 'front' ? group.front_image_endpoint : group.back_image_endpoint
  return endpoint ? normalizeImageEndpoint(endpoint) : null
}

async function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(blob)
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('Gambar desain Ganci tidak dapat dibaca.'))
      image.src = objectUrl
    })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function cropGanciSide(
  source: HTMLImageElement,
  sourceY: number,
  sourceHeight: number,
): string {
  const canvas = document.createElement('canvas')
  canvas.width = source.naturalWidth
  canvas.height = Math.max(1, Math.round(sourceHeight))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas untuk memotong desain Ganci tidak tersedia.')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(
    source,
    0, sourceY, source.naturalWidth, sourceHeight,
    0, 0, canvas.width, canvas.height,
  )
  return canvas.toDataURL('image/png')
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
  if (!keyword) return items.value

  return items.value.filter((item) => [
    item.resi,
    item.courier,
    item.orderNumber,
    item.marketplace,
    item.storeName,
    item.customer,
    item.product,
    item.sku,
    item.category,
  ].some((value) => value.toLowerCase().includes(keyword)))
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredItems.value.length / itemsPerPage)))
const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage
  return filteredItems.value.slice(start, start + itemsPerPage)
})
const paginationStart = computed(() => filteredItems.value.length === 0 ? 0 : (currentPage.value - 1) * itemsPerPage + 1)
const paginationEnd = computed(() => Math.min(currentPage.value * itemsPerPage, filteredItems.value.length))

watch(search, () => {
  currentPage.value = 1
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})

function goToPage(page: number) {
  currentPage.value = Math.min(Math.max(1, page), totalPages.value)
}

const totalOrders = computed(() => new Set(items.value.map((item) => item.orderId)).size)
const totalPcs = computed(() => items.value.reduce((sum, item) => sum + item.qty, 0))
const totalDesignGroups = computed(() => items.value.reduce((sum, item) => sum + item.designs.length, 0))
const missingResi = computed(() => items.value.filter((item) => !item.resi.trim()).length)
const selectedItems = computed(() => items.value.filter((item) => selectedKeys.value.includes(item.key)))
const selectedOrderCount = computed(() => new Set(selectedItems.value.map((item) => item.orderId)).size)
const selectedPcs = computed(() => selectedItems.value.reduce((sum, item) => sum + item.qty, 0))
const allFilteredSelected = computed(() => filteredItems.value.length > 0 && filteredItems.value.every((item) => selectedKeys.value.includes(item.key)))
const selectedPrintPieces = computed<PrintPiece[]>(() => {
  const pieces: PrintPiece[] = []

  // Ukuran PIN khusus untuk hasil cetak.
  // Kipas ditangani terpisah melalui getProductPrintSize().
  // Ukuran selain itu tetap mengikuti ukuran desain.
  const getPrintSize = (size: number): number => {
    if (size === 44) return 53
    if (size === 58) return 62
    return size
  }

  for (const item of printItems.value) {
    for (const design of item.designs) {
      if (!design.imageUrl || design.imageError) continue

      const copyTotal = Math.max(1, Math.floor(toNumber(design.designQty) || 1))

      const isGanci = isGanciProduct(item.product, item.category, item.sku)
      if (isGanci && (!design.frontImageUrl || !design.backImageUrl)) continue

      const baseWidthMm = getPrintSize(design.widthMm)
      const baseHeightMm = getPrintSize(design.heightMm)
      const productPrintSize = getProductPrintSize(
        baseWidthMm,
        baseHeightMm,
        item.product,
        item.category,
        item.sku,
      )
      const sideWidthMm = productPrintSize.width
      const printHeightMm = productPrintSize.height
      // Satu PCS Ganci terdiri dari dua sisi berdampingan + jarak 2 mm.
      const printWidthMm = isGanci ? (sideWidthMm * 2) + 2 : sideWidthMm

      for (let copy = 1; copy <= copyTotal; copy += 1) {
        pieces.push({
          key: `${item.key}-${design.id}-${copy}`,
          imageUrl: design.imageUrl,
          frontImageUrl: design.frontImageUrl,
          backImageUrl: design.backImageUrl,
          sideWidthMm: isGanci ? sideWidthMm : undefined,
          shape: design.shape,
          widthMm: printWidthMm,
          heightMm: printHeightMm,
          resi: item.resi,
          courier: item.courier,
          orderNumber: item.orderNumber,
          product: item.product,
          sku: item.sku,
          category: item.category,
          designNumber: design.designNumber,
          copyNumber: copy,
          copyTotal,
          // Qty total item pesanan, bukan qty kelompok desain.
          orderItemQty: item.qty,
          x: 0,
          y: 0,
        })
      }
    }
  }

  return pieces
})

const printPages = computed<PrintPage[]>(() => {
  const pages: PrintPage[] = []

  const pageWidthMm = 210
  const pageHeightMm = 297
  const pageMarginMm = 8
  const gapMm = 4
  const labelMm = 8

  const contentLeft = pageMarginMm
  const contentRight = pageWidthMm - pageMarginMm
  const contentBottom = pageHeightMm - pageMarginMm

  // Ukuran slot resi dibuat sebagai item pertama di grid.
  // Setelah resi, produk mengisi sisa lebar baris.
  // Jika tidak muat ke kanan, PIN otomatis turun ke baris berikutnya.
  const shippingWidthMm = 110
  const shippingHeightMm = 80
  const pinGapMm = gapMm

  let page: PrintPage = {
    number: 1,
    pieces: [],
    shipping: [],
  }

  let x = contentLeft
  let y = pageMarginMm
  let rowHeight = 0

  const startNewPage = () => {
    page.shipping = getShippingForPrintPage(page.pieces)
    if (page.pieces.length > 0 || page.shipping.length > 0) {
      pages.push(page)
    }

    page = {
      number: pages.length + 1,
      pieces: [],
      shipping: [],
    }

    x = contentLeft
    y = pageMarginMm
    rowHeight = 0
  }

  // Resi menjadi item pertama dalam grid.
  // Produk akan ditempatkan setelah resi jika masih muat, lalu otomatis turun baris.
  // PIN berikutnya akan otomatis wrap ke bawah.
  const shippingForPage = shippingPdfPages.value.filter((shipping) =>
    printItems.value.some((item) => item.orderId === shipping.orderId),
  )

  if (shippingForPage.length > 0) {
    const firstShipping = shippingForPage[0]
    page.shipping = [firstShipping]
    x = contentLeft + shippingWidthMm + gapMm
    y = pageMarginMm
    rowHeight = shippingHeightMm
  }

  for (const source of selectedPrintPieces.value) {
    const piece: PrintPiece = { ...source }
    const tileWidth = piece.widthMm
    const tileHeight = piece.heightMm + labelMm

    // Kalau tidak muat di sisa kanan baris pertama / baris aktif,
    // turun ke awal baris berikutnya.
    if (x + tileWidth > contentRight && x > contentLeft) {
      x = contentLeft
      y += rowHeight + gapMm
      rowHeight = 0
    }

    // Kalau baris pertama sudah ditempati resi dan PIN pertama tidak muat,
    // PIN langsung turun ke baris berikutnya.
    if (y + tileHeight > contentBottom) {
      startNewPage()

      // Pada halaman baru, resi untuk order yang masih relevan tetap ditempatkan
      // sebagai item pertama bila tersedia.
      const nextShipping = shippingForPage.find((shipping) =>
        !pages.some((existingPage) =>
          existingPage.shipping.some((existingShipping) => existingShipping.key === shipping.key),
        ),
      )

      if (nextShipping) {
        page.shipping = [nextShipping]
            x = contentLeft + shippingWidthMm + gapMm
        y = pageMarginMm
        rowHeight = shippingHeightMm

        if (x + tileWidth > contentRight) {
          x = contentLeft
          y += rowHeight + gapMm
          rowHeight = 0
        }
      }
    }

    piece.x = x
    piece.y = y
    page.pieces.push(piece)

    x += tileWidth + pinGapMm
    rowHeight = Math.max(rowHeight, tileHeight)
  }

  if (page.pieces.length > 0 || page.shipping.length > 0 || pages.length === 0) {
    if (page.shipping.length === 0) {
      page.shipping = getShippingForPrintPage(page.pieces)
    }
    pages.push(page)
  }

  return pages
})
const printItemCount = computed(() => printItems.value.length)
const printOrderCount = computed(() => new Set(printItems.value.map((item) => item.orderId)).size)
const printPcsCount = computed(() => printItems.value.reduce((sum, item) => sum + item.qty, 0))
const printMissingResi = computed(() => printItems.value.filter((item) => !item.resi.trim()).length)
const printMissingSize = computed(() => printItems.value.reduce((sum, item) => sum + item.designs.filter((design) => !design.hasPhysicalSize).length, 0))

/* -------------------------------------------------------------------------- */
/* LOAD DATA                                                                  */
/* -------------------------------------------------------------------------- */
async function loadDesignPreviews(orderId: number, itemId: number, productName: string, categoryName: string, sku = ''): Promise<DesignPreview[]> {
  const response = await api.get(`/ecommerce/orders/${orderId}/items/${itemId}/designs`)
  const payload = extractPayload(response.data)
  const rawGroups: DesignGroupApi[] = Array.isArray(payload?.groups) ? payload.groups : []

  const previews = await Promise.all(rawGroups.map(async (group): Promise<DesignPreview> => {
    const size = getDesignSize(group, productName, categoryName)
    try {
      const ganci = isGanciProduct(productName, categoryName, sku)
      if (ganci) {
        let frontImageUrl = ''
        let backImageUrl = ''

        const frontEndpoint = getGanciSideEndpoint(group, 'front')
        const backEndpoint = getGanciSideEndpoint(group, 'back')

        // Pakai endpoint per sisi hanya jika backend benar-benar mengirimkannya.
        if (frontEndpoint && backEndpoint) {
          const [frontResponse, backResponse] = await Promise.all([
            api.get(frontEndpoint, { responseType: 'blob' }),
            api.get(backEndpoint, { responseType: 'blob' }),
          ])
          frontImageUrl = URL.createObjectURL(frontResponse.data)
          backImageUrl = URL.createObjectURL(backResponse.data)
        } else {
          // Endpoint image standar menyimpan satu PNG gabungan:
          // DEPAN di bagian atas, BELAKANG di bagian bawah.
          // Potong PNG ini menjadi dua gambar agar rasio cetak tidak gepeng.
          const combinedResponse = await api.get(
            getGanciCombinedEndpoint(group, orderId, itemId),
            { responseType: 'blob' },
          )
          const combinedImage = await blobToImage(combinedResponse.data)

          const metadata = group.design_data || {}
          const canvasWidth = positiveNumber(metadata.canvas_width) || 1000
          const canvasHeight = positiveNumber(metadata.canvas_height)
          const sideHeightInCanvas = canvasWidth * (size.height / size.width)
          const gapInCanvas = 24
          const scale = combinedImage.naturalWidth / canvasWidth

          const frontY = 0
          const backY = (sideHeightInCanvas + gapInCanvas) * scale
          const sideHeightInImage = sideHeightInCanvas * scale

          frontImageUrl = cropGanciSide(combinedImage, frontY, sideHeightInImage)
          backImageUrl = cropGanciSide(combinedImage, backY, sideHeightInImage)

          // Jika metadata tinggi canvas tersedia, pastikan potongan belakang
          // masih berada di dalam gambar sumber. Hindari gambar hasil crop kosong.
          if (canvasHeight > 0 && backY >= combinedImage.naturalHeight) {
            throw new Error('Posisi gambar BELAKANG berada di luar PNG gabungan.')
          }
        }

        imageUrls.add(frontImageUrl)
        imageUrls.add(backImageUrl)
        return {
          id: group.id,
          designNumber: group.design_number ?? '-',
          designQty: Math.max(1, toNumber(group.design_qty) || 1),
          imageUrl: frontImageUrl,
          frontImageUrl,
          backImageUrl,
          shape: String(group.design_data?.shape || 'rectangle').toLowerCase(),
          imageError: false,
          widthMm: size.width,
          heightMm: size.height,
          hasPhysicalSize: size.known,
        }
      }

      const imageResponse = await api.get(getImageEndpoint(group, orderId, itemId), { responseType: 'blob' })
      const imageUrl = URL.createObjectURL(imageResponse.data)
      imageUrls.add(imageUrl)
      return {
        id: group.id,
        designNumber: group.design_number ?? '-',
        designQty: Math.max(1, toNumber(group.design_qty) || 1),
        imageUrl,
        imageError: false,
        widthMm: size.width,
        heightMm: size.height,
        hasPhysicalSize: size.known,
      }
    } catch (error) {
      console.warn('[PRODUCTION PROCESS] Gagal memuat preview desain:', error)
      return {
        id: group.id,
        designNumber: group.design_number ?? '-',
        designQty: Math.max(1, toNumber(group.design_qty) || 1),
        imageUrl: '',
        imageError: true,
        widthMm: size.width,
        heightMm: size.height,
        hasPhysicalSize: size.known,
      }
    }
  }))

  return previews
}

async function loadOrders() {
  loading.value = true
  errorMessage.value = ''
  actionError.value = ''
  successMessage.value = ''
  revokeImageUrls()
  items.value = []
  selectedKeys.value = []
  showPrintPreview.value = false
  printItems.value = []

  try {
    const response = await api.get('/ecommerce/orders', { params: { per_page: 100 } })
    const orders = extractOrders(response.data)
    if (!orders) throw new Error('Format response API order tidak dikenali.')

    const candidates: Array<{ order: BackendOrder; item: BackendOrderItem }> = []

    for (const order of orders) {
      for (const item of getOrderItems(order)) {
        const status = item.production_status || order.production_status || ''
        if (isInProduction(status)) candidates.push({ order, item })
      }
    }

    const baseItems: ProductionItem[] = candidates.map(({ order, item }) => {
      const orderId = toNumber(order.id)
      const itemId = toNumber(item.id)
      return {
        key: `${orderId}-${itemId}`,
        orderId,
        itemId,
        orderNumber: order.order_number || `ORDER-${orderId}`,
        marketplace: formatMarketplace(order.marketplace),
        storeName: order.store_name || '-',
        customer: order.customer_name || '-',
        product: getProductName(item),
        sku: getSku(item),
        category: getCategory(item),
        qty: toNumber(item.qty),
        courier: order.courier || '',
        resi: order.resi || order.tracking_number || '',
        resiPdfPath: order.resi_pdf_path || '',
        resiPdfPage: Math.max(1, toNumber(order.resi_pdf_page) || 1),
        resiPdfUrl: order.resi_pdf_url || '',
        orderDate: formatDate(order.ordered_at || order.imported_at || order.created_at),
        updatedAt: formatDateTime(item.updated_at || order.updated_at),
        notes: item.notes || '',
        status: item.production_status || order.production_status || 'proses_produksi',
        designs: [],
        loadingDesigns: false,
        designsLoaded: false,
        showDesigns: false,
        completing: false,
      }
    }).filter((item) => item.orderId > 0 && item.itemId > 0)

    items.value = baseItems

    // Preview desain tidak dimuat untuk semua item sekaligus.
    // Preview hanya dimuat oleh watcher untuk 10 item pada halaman aktif.
  } catch (error: any) {
    console.error('[PRODUCTION PROCESS] Gagal memuat data:', error)
    if (error?.response?.status === 401) errorMessage.value = 'Sesi login tidak valid atau sudah berakhir. Silakan login kembali.'
    else if (error?.response?.status === 403) errorMessage.value = 'Akses ke data produksi ditolak oleh server Laravel.'
    else if (error?.response?.status === 404) errorMessage.value = 'Endpoint order atau desain tidak ditemukan. Periksa route API Laravel.'
    else if (error?.response?.status >= 500) errorMessage.value = error?.response?.data?.message || 'Laravel mengalami kesalahan saat mengambil data produksi.'
    else if (error?.message === 'Network Error') errorMessage.value = 'Tidak dapat terhubung ke server Laravel. Pastikan server API sedang berjalan.'
    else errorMessage.value = error?.response?.data?.message || error?.message || 'Gagal memuat data proses produksi.'
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

/**
 * Desain baru diambil ketika pengguna meminta untuk melihat atau mencetak.
 * Ini menghindari request gambar otomatis saat halaman produksi dibuka.
 */
async function ensureItemDesignsLoaded(item: ProductionItem, force = false): Promise<boolean> {
  if (item.loadingDesigns) return false
  if (item.designsLoaded && !force) return item.designs.length > 0 && item.designs.every((design) => !design.imageError && Boolean(design.imageUrl))

  item.loadingDesigns = true
  try {
    item.designs = await loadDesignPreviews(
      item.orderId,
      item.itemId,
      item.product,
      item.category,
      item.sku,
    )
    item.designsLoaded = true
    return item.designs.length > 0 && item.designs.every((design) => !design.imageError && Boolean(design.imageUrl))
  } catch (error) {
    console.warn('[PRODUCTION PROCESS] Tidak dapat mengambil desain untuk item:', item.key, error)
    item.designsLoaded = false
    actionError.value = 'Gagal memuat desain. Silakan coba lihat desain kembali.'
    return false
  } finally {
    item.loadingDesigns = false
  }
}

async function toggleDesigns(item: ProductionItem) {
  actionError.value = ''
  if (item.showDesigns) {
    item.showDesigns = false
    return
  }

  const hasFailedImage = item.designs.some((design) => design.imageError || !design.imageUrl)
  if (!item.designsLoaded || hasFailedImage) {
    await ensureItemDesignsLoaded(item, hasFailedImage)
  }
  item.showDesigns = true
}

/* -------------------------------------------------------------------------- */
/* ACTIONS                                                                    */
/* -------------------------------------------------------------------------- */
function openDetail(orderId: number) {
  router.push(`/orders/${orderId}`)
}

function askComplete(item: ProductionItem) {
  actionError.value = ''
  successMessage.value = ''
  confirmingItem.value = item
}

function closeConfirm() {
  if (confirmingItem.value?.completing) return
  confirmingItem.value = null
}

async function completeProduction() {
  const item = confirmingItem.value
  if (!item || item.completing) return

  item.completing = true
  actionError.value = ''
  successMessage.value = ''

  try {
    // Endpoint ini perlu dibuat pada Laravel; lihat catatan integrasi.
    await api.patch(
      `/ecommerce/orders/${item.orderId}/items/${item.itemId}/production-status`,
      { production_status: 'selesai' },
    )

    items.value = items.value.filter((row) => row.key !== item.key)
    confirmingItem.value = null
    successMessage.value = `Produksi ${item.orderNumber} · ${item.product} berhasil ditandai selesai.`
  } catch (error: any) {
    console.error('[PRODUCTION PROCESS] Gagal menyelesaikan produksi:', error)
    if (error?.response?.status === 404) {
      actionError.value = 'Endpoint perubahan status produksi belum tersedia di Laravel.'
    } else if (error?.response?.status === 422) {
      actionError.value = error?.response?.data?.message || 'Status produksi tidak dapat diubah. Periksa status desain item.'
    } else if (error?.response?.status === 403) {
      actionError.value = 'Kamu tidak memiliki izin untuk mengubah status produksi.'
    } else {
      actionError.value = error?.response?.data?.message || 'Gagal mengubah status produksi. Silakan coba lagi.'
    }
  } finally {
    item.completing = false
  }
}

function toggleItem(key: string) {
  selectedKeys.value = selectedKeys.value.includes(key)
    ? selectedKeys.value.filter((value) => value !== key)
    : [...selectedKeys.value, key]
}

function toggleAllFiltered() {
  const keys = filteredItems.value.map((item) => item.key)
  if (allFilteredSelected.value) {
    selectedKeys.value = selectedKeys.value.filter((key) => !keys.includes(key))
  } else {
    selectedKeys.value = [...new Set([...selectedKeys.value, ...keys])]
  }
}

function clearSelection() {
  selectedKeys.value = []
}

function getShippingForPrintPage(pieces: PrintPiece[]): ShippingPdfPage[] {
  const orderIds = [...new Set(pieces.map((piece) => {
    const item = printItems.value.find((row) => row.orderNumber === piece.orderNumber)
    return item?.orderId || 0
  }).filter(Boolean))]

  return shippingPdfPages.value.filter((shipping) =>
    orderIds.includes(shipping.orderId),
  )
}

async function renderShippingPdfPage(item: ProductionItem): Promise<ShippingPdfPage> {
  const result: ShippingPdfPage = {
    key: `resi-${item.orderId}-${item.resiPdfPage}`,
    orderId: item.orderId,
    orderNumber: item.orderNumber,
    resi: item.resi,
    courier: item.courier,
    pageNumber: item.resiPdfPage || 1,
    imageUrl: '',
    loading: true,
    error: '',
  }

  try {
    if (!item.resiPdfPath && !item.resiPdfUrl) {
      result.loading = false
      result.error = 'PDF resi belum tersedia.'
      return result
    }

    const response = await api.get(
      `/ecommerce/orders/${item.orderId}/resi-pdf`,
      {
        responseType: 'arraybuffer',
        headers: {
          Accept: 'application/pdf',
        },
      },
    )

    const pdfData = new Uint8Array(response.data)
    const loadingTask = getDocument({ data: pdfData })
    const pdf = await loadingTask.promise

    const pageNumber = Math.min(
      Math.max(1, item.resiPdfPage || 1),
      pdf.numPages,
    )

    const page = await pdf.getPage(pageNumber)

    // Render lebih besar agar detail resi tetap tajam saat dicetak.
    const viewport = page.getViewport({ scale: 1.5 })

    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')

    if (!context) {
      throw new Error('Canvas PDF tidak tersedia di browser.')
    }

    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)

    await page.render({
      canvasContext: context,
      viewport,
    }).promise

    // Potong whitespace kosong di sekeliling PDF agar ukuran CSS benar-benar
    // membesarkan isi label, bukan ikut membesarkan area putih PDF.
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
    const data = pixels.data
    const threshold = 245
    let minX = canvas.width
    let minY = canvas.height
    let maxX = -1
    let maxY = -1

    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const index = (y * canvas.width + x) * 4
        const r = data[index]
        const g = data[index + 1]
        const b = data[index + 2]
        const a = data[index + 3]

        if (a > 0 && (r < threshold || g < threshold || b < threshold)) {
          if (x < minX) minX = x
          if (y < minY) minY = y
          if (x > maxX) maxX = x
          if (y > maxY) maxY = y
        }
      }
    }

    if (maxX >= 0 && maxY >= 0) {
      const cropPadding = Math.round(8 * (viewport.width / Math.max(1, page.view[2] - page.view[0])))
      minX = Math.max(0, minX - cropPadding)
      minY = Math.max(0, minY - cropPadding)
      maxX = Math.min(canvas.width - 1, maxX + cropPadding)
      maxY = Math.min(canvas.height - 1, maxY + cropPadding)

      const croppedCanvas = document.createElement('canvas')
      croppedCanvas.width = maxX - minX + 1
      croppedCanvas.height = maxY - minY + 1
      const croppedContext = croppedCanvas.getContext('2d')

      if (!croppedContext) {
        throw new Error('Canvas crop PDF tidak tersedia di browser.')
      }

      croppedContext.drawImage(
        canvas,
        minX, minY,
        croppedCanvas.width, croppedCanvas.height,
        0, 0,
        croppedCanvas.width, croppedCanvas.height,
      )

      result.imageUrl = croppedCanvas.toDataURL('image/png')
    } else {
      result.imageUrl = canvas.toDataURL('image/png')
    }
    result.pageNumber = pageNumber
    result.loading = false
  } catch (error: any) {
    console.error('[PRODUCTION PRINT] Gagal render PDF resi:', error)

    result.loading = false
    result.error =
      error?.response?.status === 404
        ? 'Endpoint/file PDF resi tidak ditemukan.'
        : error?.response?.data?.message ||
          error?.message ||
          'PDF resi tidak dapat ditampilkan.'
  }

  return result
}

async function loadShippingPdfPages(targetItems: ProductionItem[]) {
  const uniqueItems = [...new Map(
    targetItems
      .filter((item) => item.resiPdfPath || item.resiPdfUrl)
      .map((item) => [item.orderId, item]),
  ).values()]

  shippingPdfPages.value = await Promise.all(
    uniqueItems.map((item) => renderShippingPdfPage(item)),
  )
}

function enableProductionPrintMode() {
  document.body.classList.add('production-printing')
}

function disableProductionPrintMode() {
  document.body.classList.remove('production-printing')
}

function handleAfterPrint() {
  showPrintPreview.value = false
  shippingPdfPages.value = []
  disableProductionPrintMode()
}

async function openPrintPreview(targetItems: ProductionItem[], mode: 'normal' | 'massal') {
  printError.value = ''
  if (!targetItems.length) {
    printError.value = mode === 'normal' ? 'Item ini belum dapat dicetak.' : 'Pilih minimal satu item untuk cetak gabungan.'
    return
  }
  // Saat cetak diminta, muat desain yang belum pernah dibuka.
  for (const item of targetItems) {
    const hasFailedImage = item.designs.some((design) => design.imageError || !design.imageUrl)
    if (!item.designsLoaded || hasFailedImage) {
      const loaded = await ensureItemDesignsLoaded(item, hasFailedImage)
      if (!loaded) {
        printError.value = `Gambar desain untuk ${item.orderNumber} gagal dimuat. Coba lihat desain untuk memuat ulang.`
        return
      }
    }
  }
  if (targetItems.some((item) => item.loadingDesigns || item.designs.length === 0)) {
    printError.value = 'Salah satu item yang dipilih belum memiliki gambar desain.'
    return
  }
  if (targetItems.some((item) => item.designs.some((design) =>
    design.imageError || !design.imageUrl ||
    (isGanciProduct(item.product, item.category, item.sku) && (!design.frontImageUrl || !design.backImageUrl))
  ))) {
    printError.value = 'Ada gambar desain depan/belakang yang gagal dimuat. Refresh halaman sebelum mencetak.'
    return
  }
  printItems.value = [...targetItems]
  printMode.value = mode
  shippingPdfPages.value = []

  // PDF resi dibuat kecil dan ditempatkan di bagian atas
  // A4 yang sama dengan produk, bukan dibuat menjadi lembar baru.
  await loadShippingPdfPages(targetItems)

  showPrintPreview.value = true
  enableProductionPrintMode()
}

function openNormalPrint(item: ProductionItem) {
  openPrintPreview([item], 'normal')
}

function openBulkPrint() {
  openPrintPreview(selectedItems.value, 'massal')
}

function printWorksheet() {
  window.print()
}

function closePrintPreview() {
  showPrintPreview.value = false
  shippingPdfPages.value = []
  disableProductionPrintMode()
}

async function refresh() {
  refreshing.value = true
  await loadOrders()
}

onMounted(() => {
  loadOrders()
  window.addEventListener('afterprint', handleAfterPrint)
})
onUnmounted(() => {
  window.removeEventListener('afterprint', handleAfterPrint)
  disableProductionPrintMode()
  revokeImageUrls()
})
</script>

<template>
  <div class="space-y-6 screen-only">
    <!-- HEADER -->
    <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div class="flex items-center gap-3">
        <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
          <Factory :size="21" />
        </div>
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Proses Produksi</h1>
          <p class="mt-1 text-sm text-slate-500">Pantau pesanan yang sedang dikerjakan oleh tim produksi.</p>
        </div>
      </div>

      <button
        type="button"
        :disabled="loading"
        @click="refresh"
        class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw :size="16" :class="{ 'animate-spin': loading }" />
        {{ loading ? 'Memuat...' : 'Refresh' }}
      </button>
    </div>

    <!-- NOTIFICATIONS -->
    <div v-if="errorMessage" class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <AlertCircle :size="18" class="mt-0.5 shrink-0" />
      <span>{{ errorMessage }}</span>
    </div>
    <div v-if="actionError" class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <AlertCircle :size="18" class="mt-0.5 shrink-0" />
      <span class="flex-1">{{ actionError }}</span>
      <button type="button" class="font-semibold" @click="actionError = ''">Tutup</button>
    </div>
    <div v-if="printError" class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <AlertCircle :size="18" class="mt-0.5 shrink-0" />
      <span class="flex-1">{{ printError }}</span>
      <button type="button" class="font-semibold" @click="printError = ''">Tutup</button>
    </div>
    <div v-if="successMessage" class="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
      <CheckCircle2 :size="18" class="mt-0.5 shrink-0" />
      <span class="flex-1">{{ successMessage }}</span>
      <button type="button" class="font-semibold" @click="successMessage = ''">Tutup</button>
    </div>

    <!-- SUMMARY -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-500">Item Dalam Produksi</p>
        <p class="mt-2 text-2xl font-bold text-slate-900">{{ items.length }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-500">Total Pesanan</p>
        <p class="mt-2 text-2xl font-bold text-slate-900">{{ totalOrders }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-500">Total PCS Dikerjakan</p>
        <p class="mt-2 text-2xl font-bold text-slate-900">{{ totalPcs.toLocaleString('id-ID') }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p class="text-sm text-slate-500">Kelompok Desain</p>
        <p class="mt-2 text-2xl font-bold text-slate-900">{{ totalDesignGroups }}</p>
      </div>
    </div>

    <!-- SEARCH & PRINT ACTIONS -->
    <div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div class="relative flex-1">
          <Search :size="18" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            v-model="search"
            type="text"
            placeholder="Cari resi, nomor order, produk, SKU, toko, atau customer..."
            class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
          />
        </div>
        <div class="text-xs text-slate-500">Menampilkan {{ paginationStart }}–{{ paginationEnd }} dari {{ filteredItems.length }} item</div>
      </div>
      <div class="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" @click="toggleAllFiltered" :disabled="filteredItems.length === 0" class="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
            <CheckSquare :size="14" /> {{ allFilteredSelected ? 'Batal Pilih Semua' : 'Pilih Semua' }}
          </button>
          <button v-if="selectedItems.length" type="button" @click="clearSelection" class="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800">Hapus Pilihan</button>
          <span class="text-xs text-slate-500">{{ selectedItems.length }} item · {{ selectedOrderCount }} pesanan · {{ selectedPcs.toLocaleString('id-ID') }} PCS dipilih</span>
        </div>
        <button type="button" @click="openBulkPrint" :disabled="selectedItems.length === 0" class="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">
          <Printer :size="16" /> Cetak Gabungan / Cetak Massal
        </button>
      </div>
    </div>

    <!-- TABLE -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div class="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="font-semibold text-slate-900">Daftar Pekerjaan Produksi</h2>
          <p class="mt-1 text-xs text-slate-500">Satu baris mewakili satu item produk dalam pesanan.</p>
        </div>
        <span class="inline-flex w-fit items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700">
          <Factory :size="13" /> Sedang Dikerjakan
        </span>
      </div>

      <div v-if="loading" class="flex items-center justify-center gap-2 px-5 py-16 text-sm text-slate-500">
        <RefreshCw :size="17" class="animate-spin" /> Memuat data proses produksi...
      </div>

      <div v-else-if="filteredItems.length === 0" class="px-5 py-16 text-center">
        <Package :size="32" class="mx-auto text-slate-300" />
        <p class="mt-3 font-semibold text-slate-800">Belum ada item dalam proses produksi</p>
        <p class="mt-1 text-sm text-slate-500">Item akan muncul di sini setelah statusnya diubah menjadi Proses Produksi.</p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[1450px] text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th class="w-12 px-4 py-3 text-center font-semibold">Pilih</th>
              <th class="w-[190px] px-5 py-3 font-semibold">Resi Pengiriman</th>
              <th class="px-5 py-3 font-semibold">Nomor Order</th>
              <th class="px-5 py-3 font-semibold">Produk</th>
              <th class="px-5 py-3 text-center font-semibold">Qty</th>
              <th class="px-5 py-3 font-semibold">Preview Desain</th>
              <th class="px-5 py-3 font-semibold">Toko / Customer</th>
              <th class="px-5 py-3 font-semibold">Tanggal Order / Update</th>
              <th class="px-5 py-3 font-semibold">Status</th>
              <th class="px-5 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="item in paginatedItems" :key="item.key" class="align-top transition hover:bg-slate-50/70">
              <td class="px-4 py-4 text-center">
                <input
                  type="checkbox"
                  :checked="selectedKeys.includes(item.key)"
                  @change="toggleItem(item.key)"
                  class="h-4 w-4 cursor-pointer rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                  :aria-label="`Pilih ${item.orderNumber} untuk cetak massal`"
                />
              </td>
              <td class="px-5 py-4">
                <p class="font-semibold text-slate-900">{{ item.resi || 'Belum ada resi' }}</p>
                <p class="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                  <Truck :size="12" /> {{ item.courier || 'Kurir belum diisi' }}
                </p>
              </td>
              <td class="px-5 py-4">
                <p class="font-semibold text-slate-900">{{ item.orderNumber }}</p>
                <p class="mt-1 text-xs text-slate-500">{{ item.marketplace }}</p>
              </td>
              <td class="px-5 py-4">
                <p
  class="max-w-[280px] truncate font-semibold text-slate-800"
  :title="item.product"
>
  {{ item.product }}
</p>
                <p class="mt-1 text-xs text-slate-500">{{ item.category }} · {{ item.sku }}</p>
                <p v-if="item.notes" class="mt-2 max-w-[220px] text-xs text-slate-500">Catatan: {{ item.notes }}</p>
              </td>
              <td class="px-5 py-4 text-center">
                <span class="font-bold text-slate-900">{{ item.qty.toLocaleString('id-ID') }}</span>
                <span class="ml-1 text-xs text-slate-500">PCS</span>
              </td>
              <td class="px-5 py-4">
                <div class="flex flex-col items-start gap-2">
                  <button
                    type="button"
                    @click="toggleDesigns(item)"
                    :disabled="item.loadingDesigns"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    <RefreshCw v-if="item.loadingDesigns" :size="13" class="animate-spin" />
                    <Eye v-else :size="13" />
                    {{ item.loadingDesigns ? 'Memuat...' : item.showDesigns ? 'Tutup' : 'Lihat' }}
                  </button>
                  <div v-if="item.showDesigns && item.designs.length" class="flex flex-wrap items-center gap-2">
                    <div v-for="design in item.designs.slice(0, 4)" :key="design.id" class="group relative">
                      <img
                        v-if="design.imageUrl && !design.imageError"
                        :src="design.imageUrl"
                        :alt="`Desain ${design.designNumber}`"
                        loading="lazy"
                        decoding="async"
                        class="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain p-1"
                      />
                      <div v-else class="flex h-12 w-12 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-500">
                        <ImageIcon :size="16" />
                      </div>
                      <span class="absolute -bottom-1 -right-1 rounded bg-slate-900 px-1 text-[9px] font-semibold text-white">{{ design.designQty }}x</span>
                    </div>
                    <span v-if="item.designs.length > 4" class="text-xs font-semibold text-slate-500">+{{ item.designs.length - 4 }}</span>
                  </div>
                  <span v-else-if="item.showDesigns && item.designsLoaded" class="text-xs text-slate-400">Desain tidak tersedia</span>
                </div>
              </td>
              <td class="px-5 py-4">
                <p class="inline-flex items-center gap-1.5 font-medium text-slate-800"><Store :size="13" class="text-slate-400" />{{ item.storeName }}</p>
                <p class="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500"><UserRound :size="12" />{{ item.customer }}</p>
              </td>
              <td class="px-5 py-4 text-xs text-slate-500">
                <p class="inline-flex items-center gap-1"><CalendarDays :size="12" /> {{ item.orderDate }}</p>
                <p class="mt-1">Update: {{ item.updatedAt }}</p>
              </td>
              <td class="px-5 py-4">
                <span class="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">
                  <Factory :size="13" /> Proses Produksi
                </span>
              </td>
              <td class="px-5 py-4 text-right">
                <div class="flex justify-end gap-2">
                  <button type="button" @click="openNormalPrint(item)" :disabled="item.loadingDesigns" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
                    <Printer :size="13" />
                  </button>
                  <button type="button" @click="openDetail(item.orderId)" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                    <Eye :size="13" />
                  </button>
                  <button
                    type="button"
                    @click="askComplete(item)"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    :disabled="item.completing"
                  >
                    <CheckCircle2 :size="13" /> Selesai
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- PAGINATION: 10 ITEM PER HALAMAN -->
      <div
        v-if="filteredItems.length > itemsPerPage"
        class="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="text-xs text-slate-500">
          Halaman {{ currentPage }} dari {{ totalPages }} · 10 item per halaman
        </p>
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="currentPage === 1"
            @click="goToPage(currentPage - 1)"
            class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <button
            v-for="page in totalPages"
            :key="page"
            type="button"
            @click="goToPage(page)"
            :class="[
              'min-w-9 rounded-lg border px-3 py-2 text-xs font-semibold transition',
              currentPage === page
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50',
            ]"
          >
            {{ page }}
          </button>
          <button
            type="button"
            :disabled="currentPage === totalPages"
            @click="goToPage(currentPage + 1)"
            class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>
      </div>

      <div v-if="missingResi > 0 && !loading" class="border-t border-amber-100 bg-amber-50 px-5 py-3 text-xs text-amber-800">
        {{ missingResi }} item belum memiliki nomor resi. Silakan periksa data pengiriman pada detail order.
      </div>
    </div>

    <!-- CONFIRM MODAL -->
    <div v-if="confirmingItem" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h3 class="text-lg font-bold text-slate-900">Selesaikan Produksi?</h3>
            <p class="mt-1 text-sm text-slate-500">Status item akan diubah menjadi Selesai.</p>
          </div>
          <button type="button" :disabled="confirmingItem.completing" @click="closeConfirm" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X :size="18" />
          </button>
        </div>

        <div class="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-xs text-slate-500">Resi Pengiriman</p>
          <p class="font-semibold text-slate-900">{{ confirmingItem.resi || 'Belum ada resi' }}</p>
          <p class="mt-3 text-xs text-slate-500">Nomor Order</p>
          <p class="font-semibold text-slate-900">{{ confirmingItem.orderNumber }}</p>
          <p class="mt-3 text-xs text-slate-500">Produk</p>
          <p class="font-semibold text-slate-900">{{ confirmingItem.product }} · {{ confirmingItem.qty }} PCS</p>
        </div>

        <div class="mt-5 flex justify-end gap-2">
          <button type="button" :disabled="confirmingItem.completing" @click="closeConfirm" class="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            Batal
          </button>
          <button type="button" :disabled="confirmingItem.completing" @click="completeProduction" class="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
            <RefreshCw v-if="confirmingItem.completing" :size="15" class="animate-spin" />
            <Check v-else :size="15" />
            {{ confirmingItem.completing ? 'Menyimpan...' : 'Ya, Selesaikan' }}
          </button>
        </div>
      </div>
    </div>
  </div>

    <!-- PRINT PREVIEW -->
<Teleport to="body">
<div v-if="showPrintPreview" class="print-overlay">

  <!-- HEADER PREVIEW -->
  <div class="no-print mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
    <div>
      <h2 class="text-base font-bold text-slate-900">
        {{ printMode === 'normal' ? 'Cetak Normal' : 'Cetak Gabungan / Cetak Massal' }}
      </h2>

      <p class="mt-1 text-xs text-slate-500">
        {{ printPages.length }} lembar A4 ·
        {{ printPcsCount.toLocaleString('id-ID') }} PCS
      </p>
    </div>

    <div class="flex items-center gap-2">
      <button
        type="button"
        @click="closePrintPreview"
        class="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
      >
        <X :size="16" />
        Kembali
      </button>

      <button
        type="button"
        @click="printWorksheet"
        class="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
      >
        <Printer :size="16" />
        Print
      </button>
    </div>
  </div>

  <!-- WARNING -->
  <div
    v-if="printMissingResi || printMissingSize"
    class="no-print mb-4 flex flex-wrap gap-2"
  >
    <span
      v-if="printMissingResi"
      class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700"
    >
      {{ printMissingResi }} item belum memiliki resi
    </span>

    <span
      v-if="printMissingSize"
      class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700"
    >
      {{ printMissingSize }} desain belum memiliki ukuran fisik dari data desain
    </span>
  </div>

  <!-- A4 PREVIEW -->
  <div class="print-pages-wrap">

    <section
      v-for="page in printPages"
      :key="page.number"
      class="print-page"
    >

      <!-- RESI + PRODUK MENGALIR DALAM SATU GRID A4 -->
      <PrintShippingLabel
        v-for="shipping in page.shipping"
        :key="shipping.key"
        :shipping="shipping"
        :style="{
          position: 'absolute',
          left: '8mm',
          top: '8mm',
        }"
      />

      <component
        v-for="piece in page.pieces"
        :key="piece.key"
        :is="getPrintComponent(piece.product, piece.category, piece.sku)"
        :piece="piece"
      />

    </section>

  </div>
</div>
</Teleport>
</template>

<style>
/* PRINT PREVIEW */
.print-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  overflow: auto;
  background: #f1f5f9;
  padding: 24px;
}

.print-pages-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  min-width: max-content;
}

.print-page {
  position: relative;
  width: 210mm;
  height: 297mm;
  overflow: hidden;
  background: #fff;
  color: #0f172a;
  box-shadow: 0 8px 30px rgba(15, 23, 42, 0.12);
}


/*
 * IMPORTANT:
 * Jangan sembunyikan body * di sini. File ini berada di route Production,
 * tetapi style Vue biasa bersifat global dan dapat membuat Ctrl+P di route
 * lain menjadi kosong.
 *
 * Print production hanya aktif saat preview production dibuka.
 */
@media print {
  @page {
    size: A4 portrait;
    margin: 0;
  }

  /*
   * Mode print hanya aktif ketika ProductionProcessView membuka preview.
   * Route lain tidak terpengaruh karena body.production-printing tidak ada.
   */
  body.production-printing > * {
    display: none !important;
  }

  body.production-printing > .print-overlay {
    display: block !important;
  }

  body.production-printing .print-overlay {
    position: static !important;
    inset: auto !important;
    overflow: visible !important;
    width: 210mm !important;
    min-width: 210mm !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
  }

  body.production-printing .print-pages-wrap {
    display: block !important;
    width: 210mm !important;
    min-width: 210mm !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  body.production-printing .print-page {
    position: relative !important;
    width: 210mm !important;
    min-width: 210mm !important;
    height: 297mm !important;
    min-height: 297mm !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
    box-shadow: none !important;
    break-after: auto !important;
    page-break-after: auto !important;
  }

  body.production-printing .print-page:not(:last-child) {
    break-after: page !important;
    page-break-after: always !important;
  }

  body.production-printing .screen-only,
  body.production-printing .no-print {
    display: none !important;
  }

}
</style>
