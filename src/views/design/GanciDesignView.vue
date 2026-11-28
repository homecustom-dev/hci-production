<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Upload,
  Download,
  Save,
  RotateCcw,
  Type,
  Trash2,
  Image as ImageIcon,
  ZoomIn,
  CheckCircle2,
  AlertCircle,
  Move,
  Layers,
  CheckCheck,
  Plus,
  Trash,
  Lock,
  Package,
  Shapes,
  Square,
  Circle,
  RectangleHorizontal,
} from 'lucide-vue-next'
import api from '@/services/api'

const BASE_SIZE = 1200

type DesignShape = 'circle' | 'square' | 'rectangle'

interface ProductCategory {
  id: number
  name?: string
  code?: string
}

interface Product {
  id: number
  name?: string
  sku?: string | null
  category?: ProductCategory | null
}

interface OrderItem {
  id: number
  ecommerce_order_id: number
  product_id: number | null
  product_category_id: number | null
  product_name: string
  product_sku: string | null
  qty: number
  design_status: string
  production_status: string
  product?: Product | null
  category?: ProductCategory | null
}

interface EcommerceOrder {
  id: number
  order_number: string
  marketplace: string
  customer_name: string | null
  store_name: string | null
  items: OrderItem[]
}

interface DesignData {
  shape?: DesignShape
  width_mm?: number
  height_mm?: number
  canvas_width?: number
  canvas_height?: number
  photo_zoom?: number
  photo_x?: number
  photo_y?: number
  texts?: TextLayer[]
}

interface DesignGroup {
  id: number | null
  design_number: number
  design_qty: number
  saved: boolean
  dirty: boolean
  status: string | null
  pin_size_mm: number | null
  saved_at: string | null
  image_endpoint: string | null
  design_data: DesignData | null
}

interface TextLayer {
  text: string
  x: number
  y: number
  size: number
  color: string
}

interface EditorWork {
  photoImage: HTMLImageElement | null
  selectedImageName: string
  zoom: number
  photoX: number
  photoY: number
  textLayers: TextLayer[]
  selectedTextIndex: number
  shape: DesignShape
  widthMm: number
  heightMm: number
  moveTextMode: boolean
}

// =====================================================
// ROUTER
// =====================================================

const route = useRoute()
const router = useRouter()

const orderId = computed(() => Number(route.params.id))
const itemId = computed(() => Number(route.query.item))

const endpoint = computed(() => {
  return `/ecommerce/orders/${orderId.value}/items/${itemId.value}/designs`
})

// =====================================================
// STATE
// =====================================================

const loading = ref(true)
const saving = ref(false)
const finalizing = ref(false)
const switchingGroup = ref(false)

const errorMessage = ref('')
const successMessage = ref('')

const order = ref<EcommerceOrder | null>(null)
const item = ref<OrderItem | null>(null)

const groups = ref<DesignGroup[]>([])
const activeGroupNumber = ref<number | null>(null)

const canvasEl = ref<HTMLCanvasElement | null>(null)
const photoImage = shallowRef<HTMLImageElement | null>(null)

const selectedImageName = ref('Belum ada foto')

const shape = ref<DesignShape>('circle')
const widthMm = ref(50)
const heightMm = ref(50)

const zoom = ref(1)
const photoX = ref(BASE_SIZE / 2)
const photoY = ref(BASE_SIZE / 2)

const textLayers = ref<TextLayer[]>([])
const selectedTextIndex = ref(-1)

const designText = ref('')
const textColor = ref('#ffffff')
const textSize = ref(40)

const moveTextMode = ref(false)
const dragging = ref(false)
const dragMode = ref<'photo' | 'text'>('photo')

let lastX = 0
let lastY = 0

const workByGroup = new Map<number, EditorWork>()

// =====================================================
// COMPUTED
// =====================================================

const activeGroup = computed(() => {
  return groups.value.find(
    group => group.design_number === activeGroupNumber.value
  ) ?? null
})

const totalQty = computed(() => Number(item.value?.qty ?? 0))

const groupCount = computed(() => groups.value.length)

const assignedQty = computed(() => {
  return groups.value.reduce(
    (total, group) => total + Number(group.design_qty || 0),
    0
  )
})

const savedQty = computed(() => {
  return groups.value.reduce((total, group) => {
    return total + (
      group.saved && !group.dirty
        ? Number(group.design_qty || 0)
        : 0
    )
  }, 0)
})

const remainingQty = computed(() => {
  return Math.max(0, totalQty.value - assignedQty.value)
})

const progressPercent = computed(() => {
  if (!totalQty.value) return 0

  return Math.min(
    100,
    Math.round((savedQty.value / totalQty.value) * 100)
  )
})

const isFinalized = computed(() => {
  return item.value?.design_status === 'selesai'
})

const hasPhoto = computed(() => Boolean(photoImage.value))

const canFinalize = computed(() => {
  return (
    !isFinalized.value &&
    totalQty.value > 0 &&
    groups.value.length > 0 &&
    assignedQty.value === totalQty.value &&
    savedQty.value === totalQty.value &&
    groups.value.every(group => group.saved && !group.dirty) &&
    !saving.value &&
    !finalizing.value &&
    !loading.value &&
    !switchingGroup.value
  )
})

const productName = computed(() => {
  return (
    item.value?.product?.name ||
    item.value?.product_name ||
    '-'
  )
})

const productSku = computed(() => {
  return (
    item.value?.product?.sku ||
    item.value?.product_sku ||
    '-'
  )
})

const categoryName = computed(() => {
  return (
    item.value?.category?.name ||
    item.value?.product?.category?.name ||
    'Kategori belum ditentukan'
  )
})

const marketplaceName = computed(() => {
  const value = order.value?.marketplace

  const names: Record<string, string> = {
    shopee: 'Shopee',
    tiktok_shop: 'TikTok Shop',
    tokopedia: 'Tokopedia',
    lazada: 'Lazada',
  }

  return value ? names[value] || value : '-'
})

const isEditorDisabled = computed(() => {
  return (
    isFinalized.value ||
    saving.value ||
    finalizing.value ||
    switchingGroup.value
  )
})

const shapeLabel = computed(() => {
  const labels: Record<DesignShape, string> = {
    circle: 'Lingkaran',
    square: 'Persegi',
    rectangle: 'Persegi Panjang',
  }

  return labels[shape.value]
})

// =====================================================
// UTILITY
// =====================================================

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()

    image.onload = () => resolve(image)
    image.onerror = () => reject(
      new Error('Gambar gagal dimuat.')
    )

    image.src = src
  })
}

function getNextGroupNumber(): number {
  if (!groups.value.length) return 1

  return Math.max(
    ...groups.value.map(group => group.design_number)
  ) + 1
}

function createGroup(
  number: number,
  quantity: number
): DesignGroup {
  return {
    id: null,
    design_number: number,
    design_qty: quantity,
    saved: false,
    dirty: true,
    status: null,
    pin_size_mm: null,
    saved_at: null,
    image_endpoint: null,
    design_data: null,
  }
}

// =====================================================
// UKURAN DAN BENTUK GANCI
// =====================================================

function setShape(value: DesignShape) {
  if (isEditorDisabled.value) return

  shape.value = value

  if (value === 'circle') {
    widthMm.value = 50
    heightMm.value = 50
  } else if (value === 'square') {
    widthMm.value = 50
    heightMm.value = 50
  } else {
    widthMm.value = 60
    heightMm.value = 40
  }

  markCurrentDirty()
  captureCurrentWork()
  drawCanvas()
}

function updateDimensions() {
  if (isEditorDisabled.value) return

  widthMm.value = Math.max(
    10,
    Math.min(Number(widthMm.value) || 10, 200)
  )

  heightMm.value = Math.max(
    10,
    Math.min(Number(heightMm.value) || 10, 200)
  )

  if (shape.value === 'circle' || shape.value === 'square') {
    heightMm.value = widthMm.value
  }

  markCurrentDirty()
  captureCurrentWork()
  drawCanvas()
}

/**
 * Menghitung ukuran bentuk pada canvas.
 * Dimensi mm menentukan rasio bentuk.
 */
function getShapeBounds() {
  const maxSide = 1020

  let ratio = widthMm.value / heightMm.value

  if (shape.value === 'circle' || shape.value === 'square') {
    ratio = 1
  }

  let width: number
  let height: number

  if (ratio >= 1) {
    width = maxSide
    height = maxSide / ratio
  } else {
    height = maxSide
    width = maxSide * ratio
  }

  return {
    x: (BASE_SIZE - width) / 2,
    y: (BASE_SIZE - height) / 2,
    width,
    height,
  }
}

/**
 * Menggambar path untuk bentuk Ganci.
 */
function traceShape(
  ctx: CanvasRenderingContext2D,
  bounds: {
    x: number
    y: number
    width: number
    height: number
  },
  inset = 0
) {
  const x = bounds.x + inset
  const y = bounds.y + inset

  const width = Math.max(1, bounds.width - inset * 2)
  const height = Math.max(1, bounds.height - inset * 2)

  ctx.beginPath()

  if (shape.value === 'circle') {
    ctx.ellipse(
      x + width / 2,
      y + height / 2,
      width / 2,
      height / 2,
      0,
      0,
      Math.PI * 2
    )
  } else {
    const radius = shape.value === 'square'
      ? Math.min(width, height) * 0.10
      : Math.min(width, height) * 0.08

    ctx.roundRect(
      x,
      y,
      width,
      height,
      radius
    )
  }
}

// =====================================================
// EDITOR STATE
// =====================================================

function captureCurrentWork() {
  const group = activeGroup.value

  if (!group) return

  workByGroup.set(group.design_number, {
    photoImage: photoImage.value,
    selectedImageName: selectedImageName.value,
    zoom: zoom.value,
    photoX: photoX.value,
    photoY: photoY.value,
    textLayers: textLayers.value.map(layer => ({ ...layer })),
    selectedTextIndex: selectedTextIndex.value,
    shape: shape.value,
    widthMm: widthMm.value,
    heightMm: heightMm.value,
    moveTextMode: moveTextMode.value,
  })
}

function restoreWork(work: EditorWork) {
  photoImage.value = work.photoImage
  selectedImageName.value = work.selectedImageName

  zoom.value = work.zoom
  photoX.value = work.photoX
  photoY.value = work.photoY

  textLayers.value = work.textLayers.map(layer => ({ ...layer }))
  selectedTextIndex.value = work.selectedTextIndex

  shape.value = work.shape
  widthMm.value = work.widthMm
  heightMm.value = work.heightMm

  moveTextMode.value = work.moveTextMode

  drawCanvas()
}

function markCurrentDirty() {
  if (!activeGroup.value || isFinalized.value) return

  activeGroup.value.dirty = true
}

function resetEditor() {
  photoImage.value = null
  selectedImageName.value = 'Belum ada foto'

  zoom.value = 1
  photoX.value = BASE_SIZE / 2
  photoY.value = BASE_SIZE / 2

  textLayers.value = []
  selectedTextIndex.value = -1

  moveTextMode.value = false
  dragging.value = false
  dragMode.value = 'photo'

  const data = activeGroup.value?.design_data

  shape.value = data?.shape || 'circle'
  widthMm.value = Number(data?.width_mm || 50)
  heightMm.value = Number(data?.height_mm || 50)

  drawCanvas()
}

// =====================================================
// CANVAS
// =====================================================

function drawCanvas(showGuides = true) {
  const canvas = canvasEl.value
  const ctx = canvas?.getContext('2d')

  if (!canvas || !ctx) return

  ctx.clearRect(0, 0, BASE_SIZE, BASE_SIZE)

  const bounds = getShapeBounds()

  // Potong seluruh konten sesuai bentuk Ganci.
  ctx.save()

  traceShape(ctx, bounds)
  ctx.clip()

  // Latar putih di dalam bentuk.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, BASE_SIZE, BASE_SIZE)

  // FOTO
  if (
    photoImage.value &&
    photoImage.value.complete &&
    photoImage.value.naturalWidth > 0
  ) {
    const image = photoImage.value

    const scale = Math.max(
      bounds.width / image.naturalWidth,
      bounds.height / image.naturalHeight
    )

    const drawWidth =
      image.naturalWidth * scale * zoom.value

    const drawHeight =
      image.naturalHeight * scale * zoom.value

    ctx.drawImage(
      image,
      photoX.value - drawWidth / 2,
      photoY.value - drawHeight / 2,
      drawWidth,
      drawHeight
    )
  }

  // TEKS
  textLayers.value.forEach((layer, index) => {
    ctx.save()

    ctx.font = `bold ${layer.size}px Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'

    ctx.strokeStyle = 'rgba(0,0,0,0.65)'
    ctx.lineWidth = Math.max(3, layer.size * 0.09)

    ctx.strokeText(
      layer.text,
      layer.x,
      layer.y
    )

    ctx.fillStyle = layer.color

    ctx.fillText(
      layer.text,
      layer.x,
      layer.y
    )

    if (selectedTextIndex.value === index) {
      const textWidth = ctx.measureText(layer.text).width
      const textHeight = layer.size * 1.4

      ctx.setLineDash([10, 8])
      ctx.strokeStyle = '#2563eb'
      ctx.lineWidth = 3

      ctx.strokeRect(
        layer.x - textWidth / 2 - 12,
        layer.y - textHeight / 2,
        textWidth + 24,
        textHeight
      )
    }

    ctx.restore()
  })

  ctx.restore()

  // PANDUAN EDITOR
  // Tidak ikut tersimpan ke PNG.
  if (showGuides) {
    ctx.save()

    // Garis potong luar.
    traceShape(ctx, bounds)

    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 5
    ctx.stroke()

    // Area aman.
    traceShape(ctx, bounds, 55)

    ctx.setLineDash([14, 12])
    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 5
    ctx.stroke()

    ctx.setLineDash([])

    ctx.restore()
  }
}

// =====================================================
// KELOMPOK DESAIN
// =====================================================

function maxQtyForGroup(group: DesignGroup): number {
  const otherQty = groups.value
    .filter(row => row.design_number !== group.design_number)
    .reduce(
      (total, row) => total + Number(row.design_qty || 0),
      0
    )

  return Math.max(1, totalQty.value - otherQty)
}

function updateGroupQty(
  group: DesignGroup,
  value: number
) {
  if (isFinalized.value) return

  const maxQty = maxQtyForGroup(group)

  const quantity = Math.max(
    1,
    Math.min(
      Math.floor(Number(value) || 1),
      maxQty
    )
  )

  group.design_qty = quantity
  group.dirty = true

  if (group.design_number === activeGroupNumber.value) {
    captureCurrentWork()
  }

  clearMessages()
}

async function addDesignGroup() {
  if (isFinalized.value) return

  if (remainingQty.value < 1) {
    errorMessage.value =
      'Semua PCS sudah dialokasikan ke kelompok desain.'

    return
  }

  clearMessages()

  const number = groups.value.length
    ? Math.max(
        ...groups.value.map(group => group.design_number)
      ) + 1
    : 1

  // Kelompok baru mengambil sisa PCS.
  const newGroup = createGroup(
    number,
    remainingQty.value
  )

  groups.value.push(newGroup)

  await selectGroup(number)
}

async function selectGroup(number: number) {
  if (
    number === activeGroupNumber.value ||
    switchingGroup.value ||
    saving.value ||
    finalizing.value
  ) {
    return
  }

  const group = groups.value.find(
    row => row.design_number === number
  )

  if (!group) return

  switchingGroup.value = true
  clearMessages()

  try {
    captureCurrentWork()

    activeGroupNumber.value = number

    const localWork = workByGroup.get(number)

    if (localWork) {
      restoreWork(localWork)
    } else if (group.saved && group.image_endpoint) {
      await loadSavedGroup(group)
    } else {
      resetEditor()
    }

    captureCurrentWork()
  } catch (error: any) {
    errorMessage.value =
      error?.response?.data?.message ||
      error?.message ||
      'Gagal membuka kelompok desain.'
  } finally {
    switchingGroup.value = false
  }
}

async function deleteGroup(group: DesignGroup) {
  if (isFinalized.value || saving.value || finalizing.value) {
    return
  }

  const confirmed = window.confirm(
    `Hapus Kelompok Desain ${group.design_number}?`
  )

  if (!confirmed) return

  clearMessages()

  try {
    if (group.id) {
      await api.delete(
        `${endpoint.value}/${group.id}`
      )
    }

    workByGroup.delete(group.design_number)

    const wasActive =
      activeGroupNumber.value === group.design_number

    groups.value = groups.value.filter(
      row => row.design_number !== group.design_number
    )

    if (wasActive) {
      activeGroupNumber.value = null

      if (groups.value.length) {
        await selectGroup(groups.value[0].design_number)
      } else {
        resetEditor()
      }
    }

    if (item.value) {
      item.value.design_status = groups.value.length
        ? 'proses_desain'
        : 'menunggu_desain'
    }

    successMessage.value =
      `Kelompok Desain ${group.design_number} berhasil dihapus.`
  } catch (error: any) {
    errorMessage.value =
      error?.response?.data?.message ||
      error?.message ||
      'Gagal menghapus kelompok.'
  }
}

// =====================================================
// LOAD DESAIN TERSIMPAN
// =====================================================

async function loadSavedGroup(group: DesignGroup) {
  if (!group.image_endpoint) {
    resetEditor()
    return
  }

  const response = await api.get(
    group.image_endpoint,
    { responseType: 'blob' }
  )

  const blobUrl = URL.createObjectURL(response.data)

  try {
    const image = await loadImage(blobUrl)

    photoImage.value = image

    selectedImageName.value =
      `Desain Ganci ${group.design_number} tersimpan`

    const data = group.design_data

    shape.value = data?.shape || 'circle'
    widthMm.value = Number(data?.width_mm || 50)
    heightMm.value = Number(data?.height_mm || 50)

    zoom.value = 1
    photoX.value = BASE_SIZE / 2
    photoY.value = BASE_SIZE / 2

    textLayers.value = []
    selectedTextIndex.value = -1

    moveTextMode.value = false
    dragMode.value = 'photo'

    drawCanvas()
  } finally {
    URL.revokeObjectURL(blobUrl)
  }
}

// =====================================================
// FOTO
// =====================================================

async function onUploadPhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  if (!file) return

  clearMessages()

  if (isFinalized.value) {
    errorMessage.value = 'Desain sudah difinalisasi.'
    input.value = ''
    return
  }

  if (!file.type.startsWith('image/')) {
    errorMessage.value = 'File harus berupa gambar.'
    input.value = ''
    return
  }

  if (file.size > 15 * 1024 * 1024) {
    errorMessage.value = 'Ukuran gambar maksimal 15 MB.'
    input.value = ''
    return
  }

  const objectUrl = URL.createObjectURL(file)

  try {
    const image = await loadImage(objectUrl)

    photoImage.value = image
    selectedImageName.value = file.name

    zoom.value = 1

    photoX.value = BASE_SIZE / 2
    photoY.value = BASE_SIZE / 2

    textLayers.value = []
    selectedTextIndex.value = -1

    moveTextMode.value = false

    markCurrentDirty()
    captureCurrentWork()

    drawCanvas()
  } catch {
    errorMessage.value = 'Foto tidak berhasil dibuka.'
  } finally {
    URL.revokeObjectURL(objectUrl)
    input.value = ''
  }
}

function clearPhoto() {
  if (isFinalized.value) return

  photoImage.value = null
  selectedImageName.value = 'Belum ada foto'

  zoom.value = 1
  photoX.value = BASE_SIZE / 2
  photoY.value = BASE_SIZE / 2

  markCurrentDirty()
  captureCurrentWork()

  drawCanvas()
}

function resetPhoto() {
  if (isFinalized.value || !photoImage.value) return

  zoom.value = 1
  photoX.value = BASE_SIZE / 2
  photoY.value = BASE_SIZE / 2

  markCurrentDirty()
  captureCurrentWork()

  drawCanvas()
}

// =====================================================
// ZOOM
// =====================================================

function onZoomInput() {
  if (isFinalized.value) return

  markCurrentDirty()
  drawCanvas()
}

function onZoomChange() {
  captureCurrentWork()
}

// =====================================================
// TEXT
// =====================================================

function addText() {
  if (isFinalized.value) return

  const value = designText.value.trim()

  if (!value) {
    errorMessage.value = 'Masukkan tulisan terlebih dahulu.'
    return
  }

  clearMessages()

  textLayers.value.push({
    text: value,
    x: BASE_SIZE / 2,
    y: BASE_SIZE / 2,
    size: Math.max(16, Math.min(textSize.value, 100)),
    color: textColor.value,
  })

  selectedTextIndex.value = textLayers.value.length - 1

  moveTextMode.value = true
  dragMode.value = 'text'

  designText.value = ''

  markCurrentDirty()
  captureCurrentWork()

  drawCanvas()
}

function deleteText() {
  if (isFinalized.value) return

  if (selectedTextIndex.value >= 0) {
    textLayers.value.splice(
      selectedTextIndex.value,
      1
    )

    selectedTextIndex.value = -1
  } else if (textLayers.value.length > 0) {
    textLayers.value.pop()
  } else {
    return
  }

  markCurrentDirty()
  captureCurrentWork()

  drawCanvas()
}

function toggleMoveText() {
  if (isFinalized.value) return

  moveTextMode.value = !moveTextMode.value

  dragMode.value = moveTextMode.value
    ? 'text'
    : 'photo'
}

// =====================================================
// CANVAS POINTER
// =====================================================

function getCanvasPoint(event: PointerEvent) {
  const canvas = canvasEl.value

  if (!canvas) return { x: 0, y: 0 }

  const rect = canvas.getBoundingClientRect()

  return {
    x: (event.clientX - rect.left) * BASE_SIZE / rect.width,
    y: (event.clientY - rect.top) * BASE_SIZE / rect.height,
  }
}

function hitTestText(point: { x: number; y: number }) {
  const ctx = canvasEl.value?.getContext('2d')

  if (!ctx) return -1

  for (
    let index = textLayers.value.length - 1;
    index >= 0;
    index--
  ) {
    const layer = textLayers.value[index]

    ctx.save()
    ctx.font = `bold ${layer.size}px Arial, sans-serif`

    const textWidth = ctx.measureText(layer.text).width
    const textHeight = layer.size * 1.5

    ctx.restore()

    if (
      point.x >= layer.x - textWidth / 2 - 15 &&
      point.x <= layer.x + textWidth / 2 + 15 &&
      point.y >= layer.y - textHeight / 2 &&
      point.y <= layer.y + textHeight / 2
    ) {
      return index
    }
  }

  return -1
}

function onPointerDown(event: PointerEvent) {
  if (isEditorDisabled.value || !photoImage.value) return

  const point = getCanvasPoint(event)
  const textIndex = hitTestText(point)

  if (textIndex >= 0) {
    selectedTextIndex.value = textIndex
    dragMode.value = 'text'
  } else if (
    moveTextMode.value &&
    selectedTextIndex.value >= 0
  ) {
    dragMode.value = 'text'
  } else {
    selectedTextIndex.value = -1
    dragMode.value = 'photo'
  }

  dragging.value = true

  lastX = point.x
  lastY = point.y

  const canvas = event.currentTarget as HTMLCanvasElement

  canvas.setPointerCapture(event.pointerId)

  drawCanvas()
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value || isFinalized.value) return

  const point = getCanvasPoint(event)

  const dx = point.x - lastX
  const dy = point.y - lastY

  if (
    dragMode.value === 'text' &&
    selectedTextIndex.value >= 0 &&
    textLayers.value[selectedTextIndex.value]
  ) {
    textLayers.value[selectedTextIndex.value].x += dx
    textLayers.value[selectedTextIndex.value].y += dy
  } else {
    photoX.value += dx
    photoY.value += dy
  }

  lastX = point.x
  lastY = point.y

  markCurrentDirty()
  drawCanvas()
}

function stopDragging() {
  dragging.value = false
  captureCurrentWork()
}

// =====================================================
// EXPORT PNG
// =====================================================

function canvasToBlob(): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = canvasEl.value

    if (!canvas) {
      reject(new Error('Canvas tidak ditemukan.'))
      return
    }

    canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error('Gagal membuat file PNG.'))
        return
      }

      resolve(blob)
    }, 'image/png')
  })
}

async function downloadDesign() {
  if (!photoImage.value) {
    errorMessage.value = 'Upload foto terlebih dahulu.'
    return
  }

  try {
    drawCanvas(false)

    const blob = await canvasToBlob()
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')

    link.href = url
    link.download =
      `ganci-${activeGroupNumber.value}-${widthMm.value}x${heightMm.value}mm-${order.value?.order_number || orderId.value}.png`

    document.body.appendChild(link)
    link.click()
    link.remove()

    URL.revokeObjectURL(url)
  } catch (error: any) {
    errorMessage.value =
      error?.message || 'Gagal mengunduh desain.'
  } finally {
    drawCanvas(true)
  }
}

// =====================================================
// SIMPAN KELOMPOK SEBAGAI DRAFT
// =====================================================

async function saveDesign() {
  const group = activeGroup.value

  if (!group) {
    errorMessage.value = 'Pilih kelompok desain terlebih dahulu.'
    return
  }

  if (!photoImage.value) {
    errorMessage.value = 'Upload foto untuk kelompok ini terlebih dahulu.'
    return
  }

  if (isFinalized.value) {
    errorMessage.value = 'Desain sudah difinalisasi.'
    return
  }

  if (
    group.design_qty < 1 ||
    assignedQty.value > totalQty.value
  ) {
    errorMessage.value =
      'Jumlah PCS kelompok desain tidak valid.'
    return
  }

  if (
    widthMm.value < 10 ||
    widthMm.value > 200 ||
    heightMm.value < 10 ||
    heightMm.value > 200
  ) {
    errorMessage.value =
      'Ukuran Ganci harus antara 10 sampai 200 mm.'
    return
  }

  saving.value = true
  clearMessages()

  try {
    // PNG dengan background transparan di luar bentuk.
    // Garis panduan tidak ikut diekspor.
    drawCanvas(false)

    const blob = await canvasToBlob()

    const file = new File(
      [blob],
      `ganci-${group.design_number}-${widthMm.value}x${heightMm.value}mm.png`,
      { type: 'image/png' }
    )

    const formData = new FormData()

    formData.append(
      'design_number',
      String(group.design_number)
    )

    formData.append(
      'design_qty',
      String(group.design_qty)
    )

    formData.append('design_image', file)

    /*
     * Kompatibilitas dengan controller desain yang saat ini
     * masih memvalidasi pin_size_mm.
     *
     * Ukuran fisik Ganci yang sebenarnya tersimpan di design_data.
     * Angka 44 ini bukan ukuran Ganci.
     */
    formData.append('pin_size_mm', '44')

    formData.append(
      'design_data',
      JSON.stringify({
        design_type: 'ganci',
        shape: shape.value,
        width_mm: widthMm.value,
        height_mm: heightMm.value,
        canvas_width: BASE_SIZE,
        canvas_height: BASE_SIZE,
        photo_zoom: zoom.value,
        photo_x: photoX.value,
        photo_y: photoY.value,
        texts: textLayers.value,
      })
    )

    const response = await api.post(
      endpoint.value,
      formData
    )

    if (!response.data?.success) {
      throw new Error(
        response.data?.message || 'Gagal menyimpan desain.'
      )
    }

    const result = response.data.data

    group.id = result.id
    group.saved = true
    group.dirty = false
    group.status = 'draft'
    group.saved_at = result.saved_at

    group.design_data = {
      design_type: 'ganci',
      shape: shape.value,
      width_mm: widthMm.value,
      height_mm: heightMm.value,
      canvas_width: BASE_SIZE,
      canvas_height: BASE_SIZE,
      photo_zoom: zoom.value,
      photo_x: photoX.value,
      photo_y: photoY.value,
      texts: textLayers.value.map(layer => ({ ...layer })),
    }

    group.image_endpoint =
      `${endpoint.value}/${result.id}/image`

    if (item.value) {
      item.value.design_status = 'proses_desain'
    }

    captureCurrentWork()

    successMessage.value =
      `Kelompok Ganci ${group.design_number} berhasil disimpan sebagai draft.`
  } catch (error: any) {
    console.error('SAVE GANCI DESIGN ERROR:', error)

    errorMessage.value =
      error?.response?.data?.message ||
      error?.message ||
      'Gagal menyimpan desain Ganci.'
  } finally {
    saving.value = false
    drawCanvas(true)
  }
}

// =====================================================
// FINALISASI SEMUA KELOMPOK
// =====================================================

async function finalizeDesign() {
  if (!canFinalize.value) {
    errorMessage.value =
      'Pastikan semua PCS sudah dialokasikan dan seluruh kelompok sudah tersimpan.'
    return
  }

  const confirmed = window.confirm(
    `Finalisasi ${groupCount.value} kelompok Ganci dengan total ${totalQty.value} PCS? Desain tidak dapat diubah melalui halaman ini setelah finalisasi.`
  )

  if (!confirmed) return

  finalizing.value = true
  clearMessages()

  try {
    captureCurrentWork()

    const response = await api.post(
      `${endpoint.value}/finalize`
    )

    if (!response.data?.success) {
      throw new Error(
        response.data?.message || 'Gagal memfinalisasi desain.'
      )
    }

    if (item.value) {
      item.value.design_status = 'selesai'
      item.value.production_status = 'menunggu_produksi'
    }

    groups.value.forEach(group => {
      group.status = 'selesai'
      group.dirty = false
    })

    successMessage.value =
      'Semua kelompok desain Ganci berhasil difinalisasi dan siap masuk produksi.'
  } catch (error: any) {
    console.error('FINALIZE GANCI ERROR:', error)

    errorMessage.value =
      error?.response?.data?.message ||
      error?.message ||
      'Gagal memfinalisasi desain.'
  } finally {
    finalizing.value = false
  }
}

// =====================================================
// LOAD KELOMPOK DARI BACKEND
// =====================================================

async function loadGroups() {
  const response = await api.get(endpoint.value)

  const data = response.data?.data

  groups.value = (data?.groups ?? [])
    .map((group: any): DesignGroup => ({
      id: group.id ?? null,
      design_number: Number(group.design_number),
      design_qty: Number(group.design_qty ?? 1),
      saved: Boolean(group.saved),
      dirty: false,
      status: group.status ?? null,
      pin_size_mm: group.pin_size_mm
        ? Number(group.pin_size_mm)
        : null,
      saved_at: group.saved_at ?? null,
      image_endpoint: group.image_endpoint ?? null,
      design_data: group.design_data ?? null,
    }))
    .sort(
      (a: DesignGroup, b: DesignGroup) =>
        a.design_number - b.design_number
    )

  return data
}

// =====================================================
// LOAD ORDER DAN ITEM
// =====================================================

async function loadOrder() {
  loading.value = true
  clearMessages()

  try {
    if (
      !Number.isInteger(orderId.value) ||
      orderId.value <= 0 ||
      !Number.isInteger(itemId.value) ||
      itemId.value <= 0
    ) {
      throw new Error('ID order atau ID item tidak valid.')
    }

    const response = await api.get(
      `/ecommerce/orders/${orderId.value}`
    )

    const data = response.data?.data as EcommerceOrder

    if (!data) {
      throw new Error('Data pesanan tidak ditemukan.')
    }

    const foundItem = data.items?.find(
      row => Number(row.id) === itemId.value
    )

    if (!foundItem) {
      throw new Error('Item pesanan tidak ditemukan.')
    }

    order.value = data
    item.value = foundItem

    await loadGroups()

    loading.value = false
    await nextTick()

    if (!groups.value.length) {
      const initialGroup = createGroup(
        1,
        totalQty.value
      )

      groups.value.push(initialGroup)

      activeGroupNumber.value = 1

      resetEditor()
      captureCurrentWork()
    } else {
      activeGroupNumber.value = null

      await selectGroup(
        groups.value[0].design_number
      )
    }
  } catch (error: any) {
    console.error('LOAD GANCI STUDIO ERROR:', error)

    errorMessage.value =
      error?.response?.data?.message ||
      error?.message ||
      'Gagal memuat Studio Ganci.'
  } finally {
    loading.value = false
  }
}

// =====================================================
// BACK
// =====================================================

function goBack() {
  router.back()
}

onMounted(() => {
  loadOrder()
})
</script>

<template>
  <div class="space-y-5">

    <!-- HEADER -->
    <div class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
          @click="goBack"
        >
          <ArrowLeft class="h-5 w-5" />
        </button>

        <div>
          <p class="text-sm text-slate-500">
            Production / Studio Desain
          </p>

          <h1 class="text-xl font-bold text-slate-900">
            Studio Desain Ganci
          </h1>

          <p class="mt-1 text-sm text-slate-500">
            {{ order?.order_number || '-' }} · {{ productName }}
          </p>
        </div>
      </div>

      <span
        class="rounded-lg px-3 py-2 text-sm font-semibold"
        :class="isFinalized
          ? 'bg-emerald-50 text-emerald-700'
          : 'bg-amber-50 text-amber-700'"
      >
        {{ isFinalized ? 'Desain Selesai' : 'Proses Desain' }}
      </span>
    </div>

    <!-- LOADING -->
    <div
      v-if="loading"
      class="rounded-2xl border border-slate-200 bg-white p-12 text-center"
    >
      <div class="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800"></div>

      <p class="mt-4 text-sm text-slate-500">
        Memuat Studio Ganci...
      </p>
    </div>

    <template v-else-if="order && item">

      <!-- ERROR -->
      <div
        v-if="errorMessage"
        class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <AlertCircle class="h-5 w-5 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <!-- SUCCESS -->
      <div
        v-if="successMessage"
        class="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
      >
        <CheckCircle2 class="h-5 w-5 shrink-0" />
        <span>{{ successMessage }}</span>
      </div>

      <!-- SUMMARY -->
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

        <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div class="flex items-center gap-2">
              <Layers class="h-5 w-5 text-slate-700" />

              <h2 class="font-bold text-slate-900">
                Kelompok Desain Ganci
              </h2>
            </div>

            <p class="mt-1 text-sm text-slate-500">
              Satu gambar dapat digunakan untuk beberapa Ganci.
            </p>
          </div>

          <button
            type="button"
            class="flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="remainingQty < 1 || isFinalized || saving || finalizing"
            @click="addDesignGroup"
          >
            <Plus class="h-4 w-4" />
            Tambah Kelompok Desain
          </button>
        </div>

        <!-- SUMMARY CARDS -->
        <div class="mt-5 grid gap-3 sm:grid-cols-3">

          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xs text-slate-500">
              Total Pesanan
            </p>

            <p class="mt-1 text-xl font-bold text-slate-900">
              {{ totalQty }} PCS
            </p>
          </div>

          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xs text-slate-500">
              PCS Dialokasikan
            </p>

            <p class="mt-1 text-xl font-bold text-slate-900">
              {{ assignedQty }} / {{ totalQty }}
            </p>
          </div>

          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xs text-slate-500">
              PCS Tersimpan
            </p>

            <p class="mt-1 text-xl font-bold text-slate-900">
              {{ savedQty }} / {{ totalQty }}
            </p>
          </div>

        </div>

        <!-- PROGRESS -->
        <div class="mt-4">
          <div class="flex justify-between text-xs text-slate-500">
            <span>Progres desain tersimpan</span>
            <span>{{ progressPercent }}%</span>
          </div>

          <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              class="h-full rounded-full bg-slate-800 transition-all"
              :style="{ width: `${progressPercent}%` }"
            />
          </div>
        </div>

        <!-- GROUPS -->
        <div
          v-if="groups.length"
          class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        >
          <div
            v-for="group in groups"
            :key="group.design_number"
            class="relative rounded-xl border-2 p-3 transition"
            :class="activeGroupNumber === group.design_number
              ? 'border-slate-900 bg-slate-50'
              : 'border-slate-200 bg-white hover:border-slate-400'"
          >
            <button
              type="button"
              class="w-full text-left"
              :disabled="switchingGroup || saving || finalizing"
              @click="selectGroup(group.design_number)"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-bold text-slate-900">
                  Desain {{ group.design_number }}
                </span>

                <CheckCircle2
                  v-if="group.saved && !group.dirty"
                  class="h-4 w-4 text-emerald-600"
                />

                <AlertCircle
                  v-else
                  class="h-4 w-4 text-amber-500"
                />
              </div>

              <p class="mt-3 text-lg font-bold text-slate-900">
                {{ group.design_qty }} PCS
              </p>

              <span
                class="mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold"
                :class="group.saved && !group.dirty
                  ? 'bg-emerald-50 text-emerald-700'
                  : group.saved && group.dirty
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-slate-100 text-slate-600'"
              >
                {{
                  group.saved && !group.dirty
                    ? 'Tersimpan'
                    : group.saved && group.dirty
                      ? 'Perlu disimpan ulang'
                      : 'Belum disimpan'
                }}
              </span>

              <p class="mt-2 text-xs text-slate-500">
                {{ group.design_data?.shape || 'circle' }}
              </p>
            </button>

            <button
              v-if="!isFinalized"
              type="button"
              class="absolute right-2 top-2 rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
              title="Hapus kelompok"
              :disabled="saving || finalizing"
              @click.stop="deleteGroup(group)"
            >
              <Trash class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <!-- EMPTY -->
        <div
          v-else
          class="mt-5 rounded-xl border border-dashed border-slate-300 p-8 text-center"
        >
          <ImageIcon class="mx-auto h-9 w-9 text-slate-300" />

          <p class="mt-3 font-semibold text-slate-700">
            Belum ada kelompok desain
          </p>

          <p class="mt-1 text-sm text-slate-500">
            Tambahkan kelompok desain pertama.
          </p>
        </div>

        <!-- REMAINING -->
        <div
          class="mt-4 rounded-xl border p-3"
          :class="remainingQty === 0
            ? 'border-emerald-200 bg-emerald-50'
            : 'border-amber-200 bg-amber-50'"
        >
          <p
            class="text-sm font-medium"
            :class="remainingQty === 0
              ? 'text-emerald-700'
              : 'text-amber-700'"
          >
            {{
              remainingQty === 0
                ? 'Seluruh PCS sudah dialokasikan.'
                : `Masih ada ${remainingQty} PCS yang belum dialokasikan.`
            }}
          </p>
        </div>
      </section>

      <!-- EDITOR -->
      <template v-if="activeGroup">

        <div class="grid grid-cols-1 gap-5 2xl:grid-cols-[280px_minmax(0,1fr)_300px]">

          <!-- PANEL KIRI -->
          <aside class="space-y-4">

            <!-- ALOKASI JUMLAH -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 class="font-semibold text-slate-900">
                1. Jumlah PCS
              </h2>

              <p class="mt-1 text-xs text-slate-500">
                Jumlah Ganci yang menggunakan gambar ini.
              </p>

              <input
                type="number"
                min="1"
                :max="maxQtyForGroup(activeGroup)"
                :value="activeGroup.design_qty"
                :disabled="isEditorDisabled"
                class="mt-3 w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-bold text-slate-900 disabled:bg-slate-100"
                @change="updateGroupQty(activeGroup, Number(($event.target as HTMLInputElement).value))"
              />

              <p class="mt-2 text-xs text-slate-500">
                Maksimal {{ maxQtyForGroup(activeGroup) }} PCS.
              </p>
            </section>

            <!-- BENTUK -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div class="flex items-center gap-2">
                <Shapes class="h-4 w-4 text-slate-600" />

                <h2 class="font-semibold text-slate-900">
                  2. Bentuk Ganci
                </h2>
              </div>

              <div class="mt-3 grid grid-cols-3 gap-2">

                <button
                  type="button"
                  class="flex flex-col items-center gap-2 rounded-xl border-2 p-3"
                  :class="shape === 'circle'
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200'"
                  :disabled="isEditorDisabled"
                  @click="setShape('circle')"
                >
                  <Circle class="h-6 w-6" />

                  <span class="text-xs font-semibold">
                    Bulat
                  </span>
                </button>

                <button
                  type="button"
                  class="flex flex-col items-center gap-2 rounded-xl border-2 p-3"
                  :class="shape === 'square'
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200'"
                  :disabled="isEditorDisabled"
                  @click="setShape('square')"
                >
                  <Square class="h-6 w-6" />

                  <span class="text-xs font-semibold">
                    Persegi
                  </span>
                </button>

                <button
                  type="button"
                  class="flex flex-col items-center gap-2 rounded-xl border-2 p-3"
                  :class="shape === 'rectangle'
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200'"
                  :disabled="isEditorDisabled"
                  @click="setShape('rectangle')"
                >
                  <RectangleHorizontal class="h-6 w-6" />

                  <span class="text-xs font-semibold">
                    Persegi Panjang
                  </span>
                </button>

              </div>
            </section>

            <!-- DIMENSI -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 class="font-semibold text-slate-900">
                3. Ukuran Ganci
              </h2>

              <div class="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label class="text-xs text-slate-500">
                    Lebar (mm)
                  </label>

                  <input
                    v-model.number="widthMm"
                    type="number"
                    min="10"
                    max="200"
                    class="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
                    :disabled="isEditorDisabled"
                    @change="updateDimensions"
                  />
                </div>

                <div>
                  <label class="text-xs text-slate-500">
                    Tinggi (mm)
                  </label>

                  <input
                    v-model.number="heightMm"
                    type="number"
                    min="10"
                    max="200"
                    class="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
                    :disabled="isEditorDisabled || shape !== 'rectangle'"
                    @change="updateDimensions"
                  />
                </div>
              </div>

              <p class="mt-3 text-xs leading-5 text-slate-500">
                {{ shapeLabel }} · {{ widthMm }} × {{ heightMm }} mm. Sesuaikan dimensi dengan bahan dan mesin produksi.
              </p>
            </section>

            <!-- FOTO -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 class="font-semibold text-slate-900">
                4. Upload Foto
              </h2>

              <label
                class="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center hover:border-slate-500 hover:bg-slate-100"
                :class="{ 'pointer-events-none opacity-50': isEditorDisabled }"
              >
                <Upload class="h-7 w-7 text-slate-500" />

                <span class="mt-2 text-sm font-semibold text-slate-700">
                  Pilih Foto
                </span>

                <span class="mt-1 text-xs text-slate-500">
                  PNG, JPG, WEBP · Maksimal 15 MB
                </span>

                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  class="hidden"
                  :disabled="isEditorDisabled"
                  @change="onUploadPhoto"
                />
              </label>

              <p class="mt-3 break-all rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                {{ selectedImageName }}
              </p>

              <button
                type="button"
                class="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 disabled:opacity-40"
                :disabled="isEditorDisabled || !hasPhoto"
                @click="clearPhoto"
              >
                <Trash2 class="h-4 w-4" />
                Hapus Foto
              </button>
            </section>

            <!-- ZOOM -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div class="flex items-center gap-2">
                <ZoomIn class="h-4 w-4 text-slate-600" />

                <h2 class="font-semibold text-slate-900">
                  5. Atur Foto
                </h2>
              </div>

              <div class="mt-4 flex justify-between text-sm">
                <span class="text-slate-600">Zoom</span>
                <strong>{{ Math.round(zoom * 100) }}%</strong>
              </div>

              <input
                v-model.number="zoom"
                type="range"
                min="0.25"
                max="3"
                step="0.05"
                class="mt-3 w-full accent-slate-900"
                :disabled="isEditorDisabled || !hasPhoto"
                @input="markCurrentDirty(); drawCanvas()"
                @change="captureCurrentWork"
              />

              <button
                type="button"
                class="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                :disabled="isEditorDisabled || !hasPhoto"
                @click="resetPhoto"
              >
                <RotateCcw class="h-4 w-4" />
                Reset Posisi
              </button>
            </section>

            <!-- TEKS -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 class="font-semibold text-slate-900">
                6. Tambah Teks
              </h2>

              <input
                v-model="designText"
                type="text"
                maxlength="100"
                placeholder="Masukkan tulisan..."
                class="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                :disabled="isEditorDisabled"
                @keyup.enter="addText"
              />

              <div class="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label class="text-xs text-slate-500">
                    Warna teks
                  </label>

                  <input
                    v-model="textColor"
                    type="color"
                    class="mt-2 h-10 w-full rounded-lg border border-slate-200 p-1"
                    :disabled="isEditorDisabled"
                  />
                </div>

                <div>
                  <label class="text-xs text-slate-500">
                    Ukuran teks
                  </label>

                  <input
                    v-model.number="textSize"
                    type="number"
                    min="16"
                    max="100"
                    class="mt-2 h-10 w-full rounded-lg border border-slate-200 px-2 text-sm"
                    :disabled="isEditorDisabled"
                  />
                </div>
              </div>

              <button
                type="button"
                class="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white"
                :disabled="isEditorDisabled"
                @click="addText"
              >
                <Type class="h-4 w-4" />
                Tambahkan Teks
              </button>

              <button
                type="button"
                class="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                :disabled="isEditorDisabled || textLayers.length === 0"
                @click="toggleMoveText"
              >
                <Move class="h-4 w-4" />

                {{ moveTextMode ? 'Mode Geser Aktif' : 'Geser Teks' }}
              </button>

              <button
                type="button"
                class="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2.5 text-sm text-red-600"
                :disabled="isEditorDisabled || textLayers.length === 0"
                @click="deleteText"
              >
                <Trash2 class="h-4 w-4" />
                Hapus Teks Terpilih
              </button>
            </section>

          </aside>

          <!-- AREA KANVAS -->
          <main class="min-w-0">
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">

              <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 class="font-bold text-slate-900">
                    Area Desain Ganci
                  </h2>

                  <p class="mt-1 text-xs text-slate-500">
                    Desain {{ activeGroup.design_number }} ·
                    {{ activeGroup.design_qty }} PCS ·
                    {{ widthMm }} × {{ heightMm }} mm
                  </p>
                </div>

                <span
                  class="rounded-lg px-3 py-2 text-xs font-semibold"
                  :class="activeGroup.saved && !activeGroup.dirty
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'"
                >
                  {{
                    activeGroup.saved && !activeGroup.dirty
                      ? 'Draft Tersimpan'
                      : activeGroup.saved && activeGroup.dirty
                        ? 'Perlu Disimpan Ulang'
                        : 'Belum Disimpan'
                  }}
                </span>
              </div>

              <!-- CHECKERBOARD PREVIEW -->
              <div
                class="mt-5 flex min-h-[420px] items-center justify-center rounded-xl p-3 md:min-h-[560px] md:p-6"
                style="background-color: #f1f5f9; background-image: linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%); background-size: 24px 24px; background-position: 0 0, 0 12px, 12px -12px, -12px 0px;"
              >
                <div class="relative w-full max-w-[560px]">

                  <canvas
                    ref="canvasEl"
                    width="1200"
                    height="1200"
                    class="block h-auto w-full touch-none"
                    style="aspect-ratio: 1 / 1; cursor: grab;"
                    @pointerdown="onPointerDown"
                    @pointermove="onPointerMove"
                    @pointerup="stopDragging"
                    @pointercancel="stopDragging"
                    @lostpointercapture="stopDragging"
                  />

                  <div
                    v-if="!hasPhoto"
                    class="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    <div class="text-center">
                      <ImageIcon class="mx-auto h-10 w-10 text-slate-400" />

                      <p class="mt-3 text-sm font-medium text-slate-500">
                        Upload foto Ganci
                      </p>
                    </div>
                  </div>

                </div>
              </div>

              <div class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p class="text-xs leading-5 text-slate-600">
                  <span class="font-semibold text-slate-800">
                    Garis abu-abu:
                  </span>
                  batas potong Ganci.
                  <span class="ml-1 font-semibold text-red-600">
                    Garis merah putus-putus:
                  </span>
                  panduan area aman. Area luar bentuk transparan pada PNG.
                </p>
              </div>

              <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700"
                  @click="drawCanvas(true)"
                >
                  <ImageIcon class="h-4 w-4" />
                  Refresh Preview
                </button>

                <button
                  type="button"
                  class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 disabled:opacity-40"
                  :disabled="!hasPhoto"
                  @click="downloadDesign"
                >
                  <Download class="h-4 w-4" />
                  Unduh PNG
                </button>

                <button
                  type="button"
                  class="col-span-2 flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 sm:col-span-1"
                  @click="goBack"
                >
                  <ArrowLeft class="h-4 w-4" />
                  Kembali
                </button>
              </div>

            </section>
          </main>

          <!-- PANEL KANAN -->
          <aside class="space-y-4">

            <!-- INFO ORDER -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div class="flex items-center gap-2">
                <Package class="h-4 w-4 text-slate-600" />

                <h2 class="font-semibold text-slate-900">
                  Informasi Pesanan
                </h2>
              </div>

              <dl class="mt-4 space-y-3 text-sm">

                <div>
                  <dt class="text-xs text-slate-500">
                    Nomor Pesanan
                  </dt>

                  <dd class="mt-1 font-semibold text-slate-900">
                    {{ order.order_number }}
                  </dd>
                </div>

                <div>
                  <dt class="text-xs text-slate-500">
                    Pelanggan
                  </dt>

                  <dd class="mt-1 font-medium text-slate-800">
                    {{ order.customer_name || '-' }}
                  </dd>
                </div>

                <div>
                  <dt class="text-xs text-slate-500">
                    Marketplace
                  </dt>

                  <dd class="mt-1 font-medium text-slate-800">
                    {{ marketplaceName }}
                  </dd>
                </div>

                <div>
                  <dt class="text-xs text-slate-500">
                    Produk
                  </dt>

                  <dd class="mt-1 font-medium text-slate-800">
                    {{ productName }}
                  </dd>
                </div>

                <div>
                  <dt class="text-xs text-slate-500">
                    SKU
                  </dt>

                  <dd class="mt-1 font-medium text-slate-800">
                    {{ productSku }}
                  </dd>
                </div>

                <div>
                  <dt class="text-xs text-slate-500">
                    Kategori
                  </dt>

                  <dd class="mt-1 font-medium text-slate-800">
                    {{ categoryName }}
                  </dd>
                </div>

                <div>
                  <dt class="text-xs text-slate-500">
                    Jumlah Pesanan
                  </dt>

                  <dd class="mt-1 text-lg font-bold text-slate-900">
                    {{ totalQty }} PCS
                  </dd>
                </div>

              </dl>
            </section>

            <!-- SAVE -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 class="font-semibold text-slate-900">
                Simpan Desain {{ activeGroup.design_number }}
              </h2>

              <p class="mt-2 text-sm leading-5 text-slate-500">
                Simpan kelompok ini sebagai draft. Status belum dianggap selesai.
              </p>

              <button
                type="button"
                class="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-40"
                :disabled="!hasPhoto"
                @click="downloadDesign"
              >
                <Download class="h-4 w-4" />
                Unduh PNG
              </button>

              <button
                type="button"
                class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="!hasPhoto || saving || isFinalized"
                @click="saveDesign"
              >
                <Save class="h-4 w-4" />

                {{ saving ? 'Menyimpan...' : 'Simpan Desain' }}
              </button>
            </section>

            <!-- FINALIZE -->
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 class="font-semibold text-slate-900">
                Finalisasi Desain
              </h2>

              <p class="mt-2 text-sm leading-5 text-slate-500">
                Selesaikan setelah semua kelompok tersimpan dan total PCS sesuai pesanan.
              </p>

              <div class="mt-4 space-y-3 rounded-xl bg-slate-50 p-3">

                <div class="flex justify-between text-sm">
                  <span class="text-slate-500">
                    PCS dialokasikan
                  </span>

                  <strong class="text-slate-900">
                    {{ assignedQty }} / {{ totalQty }}
                  </strong>
                </div>

                <div class="flex justify-between text-sm">
                  <span class="text-slate-500">
                    PCS tersimpan
                  </span>

                  <strong class="text-slate-900">
                    {{ savedQty }} / {{ totalQty }}
                  </strong>
                </div>

                <div class="flex justify-between text-sm">
                  <span class="text-slate-500">
                    Jumlah kelompok
                  </span>

                  <strong class="text-slate-900">
                    {{ groupCount }}
                  </strong>
                </div>

              </div>

              <button
                type="button"
                class="mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                :class="isFinalized
                  ? 'bg-emerald-600'
                  : 'bg-emerald-700 hover:bg-emerald-800'"
                :disabled="!canFinalize"
                @click="finalizeDesign"
              >
                <Lock
                  v-if="isFinalized"
                  class="h-4 w-4"
                />

                <CheckCheck
                  v-else
                  class="h-4 w-4"
                />

                {{
                  finalizing
                    ? 'Memfinalisasi...'
                    : isFinalized
                      ? 'Desain Sudah Selesai'
                      : 'Selesaikan Desain'
                }}
              </button>

              <p class="mt-3 text-xs leading-5 text-slate-500">
                <template v-if="isFinalized">
                  Seluruh desain sudah difinalisasi dan siap masuk produksi.
                </template>

                <template v-else-if="canFinalize">
                  Semua kelompok tersimpan. Periksa desain sebelum finalisasi.
                </template>

                <template v-else>
                  Pastikan alokasi tepat {{ totalQty }} PCS dan semua kelompok tersimpan tanpa perubahan.
                </template>
              </p>
            </section>

          </aside>
        </div>
      </template>

    </template>

    <!-- ERROR LOAD -->
    <div
      v-else-if="!loading && errorMessage"
      class="rounded-2xl border border-red-200 bg-red-50 p-6"
    >
      <div class="flex items-start gap-3">
        <AlertCircle class="h-5 w-5 text-red-600" />

        <div>
          <p class="font-semibold text-red-800">
            Studio Ganci tidak dapat dibuka
          </p>

          <p class="mt-1 text-sm text-red-700">
            {{ errorMessage }}
          </p>

          <button
            type="button"
            class="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            @click="loadOrder"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    </div>

  </div>
</template>
