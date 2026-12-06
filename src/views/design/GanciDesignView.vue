<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Upload,
  Download,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  CheckCheck,
  Lock,
  ZoomIn,
} from 'lucide-vue-next'
import api from '@/services/api'

const BASE_WIDTH = 1000
const GAP = 24

// Semua ukuran dalam mm. Love akan ditambahkan pada tahap berikutnya.
const SIZES = [
  { key: '30x46', label: 'Persegi panjang · 3 × 4,6 cm', width: 30, height: 46, shape: 'rectangle' },
  { key: '30x30', label: 'Persegi · 3 × 3 cm', width: 30, height: 30, shape: 'rectangle' },
  { key: '51x22', label: 'Persegi panjang · 5,1 × 2,2 cm', width: 51, height: 22, shape: 'rectangle' },
  { key: '41x25', label: 'Persegi panjang · 4,1 × 2,5 cm', width: 41, height: 25, shape: 'rectangle' },
  { key: '35x26', label: 'Persegi panjang · 3,5 × 2,6 cm', width: 35, height: 26, shape: 'rectangle' },
  { key: '35x35-round', label: 'Bulat · diameter 3,5 cm', width: 35, height: 35, shape: 'circle' },
] as const

type SizeKey = typeof SIZES[number]['key']
type SideName = 'front' | 'back'
type ShapeType = 'rectangle' | 'circle'

interface SideState {
  image: HTMLImageElement | null
  fileName: string
  zoom: number
  x: number
  y: number
}

interface DesignGroup {
  id: number | null
  design_number: number
  design_qty: number
  size_key: SizeKey
  saved: boolean
  dirty: boolean
  status: string | null
  saved_at: string | null
  image_endpoint: string | null
  front_image_endpoint: string | null
  back_image_endpoint: string | null
  design_data?: Record<string, any> | null
}

const route = useRoute()
const router = useRouter()

const orderId = computed(() => Number(route.params.id))
const itemId = computed(() => Number(route.query.item))
const endpoint = computed(
  () => `/ecommerce/orders/${orderId.value}/items/${itemId.value}/designs`,
)

const loading = ref(true)
const saving = ref(false)
const finalizing = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const order = ref<any>(null)
const item = ref<any>(null)
const groups = ref<DesignGroup[]>([])
const activeGroupNumber = ref<number | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)

const activeSide = ref<SideName>('front')
const dragging = ref(false)
let lastX = 0
let lastY = 0

const activeGroup = computed(
  () => groups.value.find(group => group.design_number === activeGroupNumber.value) ?? null,
)
const activeSize = computed(
  () => SIZES.find(size => size.key === activeGroup.value?.size_key) ?? SIZES[0],
)
const sideHeight = computed(
  () => Math.max(1, Math.round(BASE_WIDTH * activeSize.value.height / activeSize.value.width)),
)
const canvasHeight = computed(() => sideHeight.value * 2 + GAP)

const front = ref<SideState>({
  image: null,
  fileName: 'Belum ada desain depan',
  zoom: 1,
  x: BASE_WIDTH / 2,
  y: sideHeight.value / 2,
})
const back = ref<SideState>({
  image: null,
  fileName: 'Belum ada desain belakang',
  zoom: 1,
  x: BASE_WIDTH / 2,
  y: sideHeight.value + GAP + sideHeight.value / 2,
})

const totalQty = computed(() => Number(item.value?.qty ?? 0))
const assignedQty = computed(
  () => groups.value.reduce((total, group) => total + Number(group.design_qty || 0), 0),
)
const savedQty = computed(
  () => groups.value.reduce(
    (total, group) => total + (group.saved && !group.dirty ? Number(group.design_qty || 0) : 0),
    0,
  ),
)
const remainingQty = computed(() => Math.max(0, totalQty.value - assignedQty.value))
const progress = computed(
  () => totalQty.value ? Math.min(100, Math.round(savedQty.value / totalQty.value * 100)) : 0,
)
const isFinalized = computed(() => item.value?.design_status === 'selesai')
const hasFront = computed(() => Boolean(front.value.image))
const hasBack = computed(() => Boolean(back.value.image))
const hasBoth = computed(() => hasFront.value && hasBack.value)
const disabled = computed(() => isFinalized.value || saving.value || finalizing.value)
const canFinalize = computed(() =>
  !isFinalized.value
  && totalQty.value > 0
  && groups.value.length > 0
  && assignedQty.value === totalQty.value
  && savedQty.value === totalQty.value
  && groups.value.every(group => group.saved && !group.dirty)
  && !saving.value
  && !finalizing.value,
)
const productName = computed(() => item.value?.product?.name || item.value?.product_name || '-')
const productSku = computed(() => item.value?.product?.sku || item.value?.product_sku || '-')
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

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

function sizeInfo(key: string) {
  return SIZES.find(size => size.key === key) || SIZES[0]
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Gambar gagal dimuat.'))
    image.src = src
  })
}

function resetSide(side: SideState, y: number) {
  side.zoom = 1
  side.x = BASE_WIDTH / 2
  side.y = y + sideHeight.value / 2
}

function resetEditor() {
  front.value = {
    image: null,
    fileName: 'Belum ada desain depan',
    zoom: 1,
    x: BASE_WIDTH / 2,
    y: sideHeight.value / 2,
  }
  back.value = {
    image: null,
    fileName: 'Belum ada desain belakang',
    zoom: 1,
    x: BASE_WIDTH / 2,
    y: sideHeight.value + GAP + sideHeight.value / 2,
  }
  activeSide.value = 'front'
  nextTick(() => drawCanvas())
}

/** Membuat path potong sesuai bentuk dan ukuran kelompok yang sedang dipilih. */
function ganciPath(ctx: CanvasRenderingContext2D, y: number) {
  const width = BASE_WIDTH
  const height = sideHeight.value

  ctx.beginPath()

  if (activeSize.value.shape === 'circle') {
    ctx.arc(width / 2, y + height / 2, Math.min(width, height) / 2, 0, Math.PI * 2)
  } else {
    ctx.rect(0, y, width, height)
  }

  ctx.closePath()
}

/** Menggambar area depan/belakang dengan clipping bentuk Ganci. */
function drawSide(
  ctx: CanvasRenderingContext2D,
  side: SideState,
  y: number,
  showGuides: boolean,
  label: string,
) {
  const height = sideHeight.value

  ctx.save()
  ganciPath(ctx, y)
  ctx.clip()

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, y, BASE_WIDTH, height)

  if (side.image?.complete && side.image.naturalWidth > 0) {
    const cover = Math.max(
      BASE_WIDTH / side.image.naturalWidth,
      height / side.image.naturalHeight,
    )
    const imageWidth = side.image.naturalWidth * cover * side.zoom
    const imageHeight = side.image.naturalHeight * cover * side.zoom

    ctx.drawImage(
      side.image,
      side.x - imageWidth / 2,
      side.y - imageHeight / 2,
      imageWidth,
      imageHeight,
    )
  }

  ctx.restore()

  if (!showGuides) return

  // Garis luar / cutline.
  ctx.save()
  ganciPath(ctx, y)
  ctx.strokeStyle = '#64748b'
  ctx.lineWidth = 3
  ctx.stroke()

  // Area aman: inset 2,5% dari ukuran sisi.
  ctx.beginPath()
  if (activeSize.value.shape === 'circle') {
    const radius = Math.max(1, Math.min(BASE_WIDTH, height) / 2 - 26)
    ctx.arc(BASE_WIDTH / 2, y + height / 2, radius, 0, Math.PI * 2)
  } else {
    const insetX = Math.min(26, BASE_WIDTH * 0.1)
    const insetY = Math.min(26, height * 0.1)
    ctx.rect(insetX, y + insetY, BASE_WIDTH - insetX * 2, height - insetY * 2)
  }
  ctx.setLineDash([12, 10])
  ctx.strokeStyle = '#dc2626'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.setLineDash([])

  // Label sisi hanya untuk editor, tidak masuk ke PNG hasil cetak.
  ctx.fillStyle = 'rgba(255,255,255,.9)'
  ctx.fillRect(14, y + 12, 130, 34)
  ctx.fillStyle = '#0f172a'
  ctx.font = 'bold 22px Arial'
  ctx.fillText(label, 24, y + 36)
  ctx.restore()
}

function drawCanvas(showGuides = true) {
  const canvas = canvasEl.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return

  // Pastikan ukuran internal canvas sesuai ukuran fisik yang dipilih.
  if (canvas.width !== BASE_WIDTH) canvas.width = BASE_WIDTH
  if (canvas.height !== canvasHeight.value) canvas.height = canvasHeight.value

  ctx.clearRect(0, 0, BASE_WIDTH, canvasHeight.value)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, BASE_WIDTH, canvasHeight.value)

  drawSide(ctx, front.value, 0, showGuides, 'DEPAN')
  drawSide(ctx, back.value, sideHeight.value + GAP, showGuides, 'BELAKANG')
}

function markDirty() {
  if (activeGroup.value && !isFinalized.value) activeGroup.value.dirty = true
}

async function uploadSide(event: Event, which: SideName) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  clearMessages()

  if (isFinalized.value) {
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
    const target = which === 'front' ? front.value : back.value
    target.image = image
    target.fileName = file.name
    resetSide(target, which === 'front' ? 0 : sideHeight.value + GAP)
    markDirty()
    drawCanvas()
  } catch {
    errorMessage.value = `Desain ${which === 'front' ? 'depan' : 'belakang'} gagal dimuat.`
  } finally {
    URL.revokeObjectURL(objectUrl)
    input.value = ''
  }
}

function clearSide(which: SideName) {
  if (isFinalized.value) return

  const target = which === 'front' ? front.value : back.value
  target.image = null
  target.fileName = which === 'front' ? 'Belum ada desain depan' : 'Belum ada desain belakang'
  resetSide(target, which === 'front' ? 0 : sideHeight.value + GAP)
  markDirty()
  drawCanvas()
}

function getActiveSide() {
  return activeSide.value === 'front' ? front.value : back.value
}

function resetActivePhoto() {
  if (disabled.value) return
  resetSide(getActiveSide(), activeSide.value === 'front' ? 0 : sideHeight.value + GAP)
  markDirty()
  drawCanvas()
}

function canvasPoint(event: PointerEvent) {
  const canvas = canvasEl.value
  if (!canvas) return { x: 0, y: 0 }

  const rect = canvas.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) * BASE_WIDTH / rect.width,
    y: (event.clientY - rect.top) * canvasHeight.value / rect.height,
  }
}

function onPointerDown(event: PointerEvent) {
  if (disabled.value) return

  const point = canvasPoint(event)
  if (point.y >= 0 && point.y <= sideHeight.value && hasFront.value) {
    activeSide.value = 'front'
  } else if (
    point.y >= sideHeight.value + GAP
    && point.y <= sideHeight.value * 2 + GAP
    && hasBack.value
  ) {
    activeSide.value = 'back'
  } else {
    return
  }

  dragging.value = true
  lastX = point.x
  lastY = point.y
  ;(event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value || disabled.value) return

  const point = canvasPoint(event)
  const side = getActiveSide()
  side.x += point.x - lastX
  side.y += point.y - lastY
  lastX = point.x
  lastY = point.y

  markDirty()
  drawCanvas()
}

function stopDragging() {
  if (!dragging.value) return
  dragging.value = false
  drawCanvas()
}

function createGroup(number: number, quantity: number): DesignGroup {
  return {
    id: null,
    design_number: number,
    design_qty: quantity,
    size_key: SIZES[0].key,
    saved: false,
    dirty: true,
    status: null,
    saved_at: null,
    image_endpoint: null,
    front_image_endpoint: null,
    back_image_endpoint: null,
    design_data: null,
  }
}

function maxQty(group: DesignGroup) {
  const otherQty = groups.value
    .filter(row => row.design_number !== group.design_number)
    .reduce((total, row) => total + Number(row.design_qty || 0), 0)

  return Math.max(1, totalQty.value - otherQty)
}

function updateQty(group: DesignGroup, value: number) {
  if (isFinalized.value) return

  group.design_qty = Math.max(
    1,
    Math.min(Math.floor(Number(value) || 1), maxQty(group)),
  )
  group.dirty = true
}

function updateSize(group: DesignGroup, value: string) {
  if (isFinalized.value || !SIZES.some(size => size.key === value)) return

  group.size_key = value as SizeKey
  group.dirty = true

  if (group.design_number === activeGroupNumber.value) {
    resetEditor()
    nextTick(() => drawCanvas())
  }
}

function addGroup() {
  if (remainingQty.value < 1 || isFinalized.value) return

  const nextNumber = groups.value.length
    ? Math.max(...groups.value.map(group => group.design_number)) + 1
    : 1

  const group = createGroup(nextNumber, remainingQty.value)
  groups.value.push(group)
  activeGroupNumber.value = group.design_number
  resetEditor()
}

async function loadSavedGroup(group: DesignGroup) {
  const data = group.design_data || {}
  const combinedUrl = group.image_endpoint
    || (group.id ? `${endpoint.value}/${group.id}/image` : null)

  try {
    // Gunakan endpoint terpisah hanya jika benar-benar dikirim oleh backend.
    // Jangan membuat ?side=front/back sendiri karena endpoint image lama
    // dapat mengembalikan PNG gabungan untuk kedua sisi.
    const loadImageFromUrl = async (url: string): Promise<HTMLImageElement> => {
      const response = await api.get(url, { responseType: 'blob' })
      const objectUrl = URL.createObjectURL(response.data)
      try {
        return await loadImage(objectUrl)
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }

    const loadSideFromImage = (
      image: HTMLImageElement,
      which: SideName,
      sourceY: number,
      sourceHeight: number,
    ): Promise<HTMLImageElement> => {
      const cropCanvas = document.createElement('canvas')
      cropCanvas.width = BASE_WIDTH
      cropCanvas.height = sideHeight.value
      const context = cropCanvas.getContext('2d')
      if (!context) throw new Error('Canvas untuk memotong desain tidak tersedia.')

      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, cropCanvas.width, cropCanvas.height)
      context.drawImage(
        image,
        0,
        sourceY,
        image.naturalWidth,
        sourceHeight,
        0,
        0,
        BASE_WIDTH,
        sideHeight.value,
      )

      return loadImage(cropCanvas.toDataURL('image/png'))
    }

    let frontImage: HTMLImageElement | null = null
    let backImage: HTMLImageElement | null = null

    if (group.front_image_endpoint && group.back_image_endpoint) {
      ;[frontImage, backImage] = await Promise.all([
        loadImageFromUrl(group.front_image_endpoint),
        loadImageFromUrl(group.back_image_endpoint),
      ])
    } else if (combinedUrl) {
      // Fallback untuk data lama: ambil PNG gabungan satu kali,
      // kemudian potong area DEPAN dan BELAKANG secara terpisah.
      const combinedImage = await loadImageFromUrl(combinedUrl)
      const savedCanvasHeight = Number(data.canvas_height)
        || (sideHeight.value * 2 + GAP)
      const scaleY = combinedImage.naturalHeight / savedCanvasHeight
      const frontSourceY = 0
      const sideSourceHeight = sideHeight.value * scaleY
      const backSourceY = (sideHeight.value + GAP) * scaleY

      frontImage = await loadSideFromImage(
        combinedImage,
        'front',
        frontSourceY,
        sideSourceHeight,
      )
      backImage = await loadSideFromImage(
        combinedImage,
        'back',
        backSourceY,
        sideSourceHeight,
      )
    }

    if (!frontImage || !backImage) {
      resetEditor()
      errorMessage.value = 'Gambar depan/belakang tidak ditemukan pada desain tersimpan.'
      return
    }

    front.value.image = frontImage
    front.value.fileName = data.front?.file_name || `Desain ${group.design_number} depan`
    resetSide(front.value, 0)

    back.value.image = backImage
    back.value.fileName = data.back?.file_name || `Desain ${group.design_number} belakang`
    resetSide(back.value, sideHeight.value + GAP)

    if (data.front) {
      front.value.zoom = Number(data.front.zoom ?? 1)
      front.value.x = Number(data.front.x ?? BASE_WIDTH / 2)
      front.value.y = Number(data.front.y ?? sideHeight.value / 2)
    }
    if (data.back) {
      back.value.zoom = Number(data.back.zoom ?? 1)
      back.value.x = Number(data.back.x ?? BASE_WIDTH / 2)
      back.value.y = Number(data.back.y ?? sideHeight.value + GAP + sideHeight.value / 2)
    }

    activeSide.value = 'front'
    await nextTick()
    drawCanvas()
  } catch (error) {
    console.error('LOAD GANCI DESIGN ERROR:', error)
    errorMessage.value = 'Gagal memuat desain Ganci yang tersimpan.'
  }
}
async function selectGroup(number: number) {
  if (number === activeGroupNumber.value || saving.value || finalizing.value) return

  activeGroupNumber.value = number
  await nextTick()
  resetEditor()

  const group = groups.value.find(row => row.design_number === number)
  if (group?.saved) await loadSavedGroup(group)
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error('Gagal membuat PNG.')),
      'image/png',
    )
  })
}

/** Membuat PNG satu sisi; bentuk potongnya sama dengan preview editor. */
async function sideToBlob(side: SideState, y: number): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = BASE_WIDTH
  canvas.height = sideHeight.value

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas sisi tidak tersedia.')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, BASE_WIDTH, sideHeight.value)

  ctx.save()
  ganciPath(ctx, 0)
  ctx.clip()

  if (side.image?.complete && side.image.naturalWidth > 0) {
    const cover = Math.max(
      BASE_WIDTH / side.image.naturalWidth,
      sideHeight.value / side.image.naturalHeight,
    )
    const imageWidth = side.image.naturalWidth * cover * side.zoom
    const imageHeight = side.image.naturalHeight * cover * side.zoom

    ctx.drawImage(
      side.image,
      side.x - imageWidth / 2,
      side.y - y - imageHeight / 2,
      imageWidth,
      imageHeight,
    )
  }

  ctx.restore()
  return canvasToBlob(canvas)
}

async function downloadDesign() {
  if (!hasBoth.value) {
    errorMessage.value = 'Upload desain DEPAN dan BELAKANG terlebih dahulu.'
    return
  }

  try {
    drawCanvas(false)
    const blob = await canvasToBlob(canvasEl.value!)
    const objectUrl = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = `desain-ganci-${activeGroup.value?.design_number || 1}-${order.value?.order_number || orderId.value}.png`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(objectUrl)
  } catch (error: any) {
    errorMessage.value = error?.message || 'Gagal mengunduh desain.'
  } finally {
    drawCanvas(true)
  }
}

async function saveDesign() {
  const group = activeGroup.value

  if (!group) {
    errorMessage.value = 'Pilih kelompok desain terlebih dahulu.'
    return
  }
  if (!hasBoth.value) {
    errorMessage.value = 'Desain DEPAN dan BELAKANG wajib diisi.'
    return
  }
  if (group.design_qty < 1 || assignedQty.value > totalQty.value) {
    errorMessage.value = 'Jumlah PCS kelompok desain tidak valid.'
    return
  }
  if (isFinalized.value) return

  saving.value = true
  clearMessages()

  try {
    drawCanvas(false)

    const combinedBlob = await canvasToBlob(canvasEl.value!)
    const frontBlob = await sideToBlob(front.value, 0)
    const backBlob = await sideToBlob(back.value, sideHeight.value + GAP)

    const formData = new FormData()
    formData.append('design_number', String(group.design_number))
    formData.append('design_qty', String(group.design_qty))
    formData.append(
      'design_image',
      new File([combinedBlob], `ganci-${group.design_number}.png`, { type: 'image/png' }),
    )
    formData.append(
      'front_image',
      new File([frontBlob], `ganci-${group.design_number}-depan.png`, { type: 'image/png' }),
    )
    formData.append(
      'back_image',
      new File([backBlob], `ganci-${group.design_number}-belakang.png`, { type: 'image/png' }),
    )

    const shape = activeSize.value.shape as ShapeType
    formData.append('design_data', JSON.stringify({
      product_type: 'GANCI',
      shape,
      size_key: group.size_key,
      width_mm: activeSize.value.width,
      height_mm: activeSize.value.height,
      sides: 2,
      front: {
        width_mm: activeSize.value.width,
        height_mm: activeSize.value.height,
        file_name: front.value.fileName,
        zoom: front.value.zoom,
        x: front.value.x,
        y: front.value.y,
      },
      back: {
        width_mm: activeSize.value.width,
        height_mm: activeSize.value.height,
        file_name: back.value.fileName,
        zoom: back.value.zoom,
        x: back.value.x,
        y: back.value.y,
      },
      canvas_width: BASE_WIDTH,
      canvas_height: canvasHeight.value,
    }))

    const response = await api.post(endpoint.value, formData)
    if (!response.data?.success) {
      throw new Error(response.data?.message || 'Gagal menyimpan desain.')
    }

    const result = response.data.data
    group.id = result.id
    group.saved = true
    group.dirty = false
    group.status = 'draft'
    group.saved_at = result.saved_at
    group.image_endpoint = result.image_endpoint || `${endpoint.value}/${result.id}/image`
    // Simpan endpoint sisi hanya jika backend benar-benar menyediakannya.
    // Jika kosong, loadSavedGroup akan memotong PNG gabungan menjadi dua sisi.
    group.front_image_endpoint = result.front_image_endpoint || null
    group.back_image_endpoint = result.back_image_endpoint || null
    group.design_data = result.design_data || JSON.parse(String(formData.get('design_data')))

    if (item.value) item.value.design_status = 'proses_desain'
    successMessage.value = `Kelompok Desain ${group.design_number} berhasil disimpan sebagai draft.`
  } catch (error: any) {
    console.error('SAVE GANCI DESIGN ERROR:', error)
    errorMessage.value = error?.response?.data?.message || error?.message || 'Gagal menyimpan desain.'
  } finally {
    saving.value = false
    drawCanvas(true)
  }
}

async function finalizeDesign() {
  if (!canFinalize.value) {
    errorMessage.value = 'Pastikan seluruh PCS dialokasikan dan semua kelompok sudah disimpan.'
    return
  }

  if (!window.confirm(
    `Finalisasi ${groups.value.length} kelompok desain dengan total ${totalQty.value} PCS?`,
  )) return

  finalizing.value = true
  clearMessages()

  try {
    const response = await api.post(`${endpoint.value}/finalize`)
    if (!response.data?.success) {
      throw new Error(response.data?.message || 'Gagal memfinalisasi desain.')
    }

    if (item.value) {
      item.value.design_status = 'selesai'
      item.value.production_status = 'menunggu_produksi'
    }
    groups.value.forEach(group => {
      group.status = 'selesai'
      group.dirty = false
    })
    successMessage.value = 'Semua desain Ganci berhasil difinalisasi dan siap masuk produksi.'
  } catch (error: any) {
    errorMessage.value = error?.response?.data?.message || error?.message || 'Gagal memfinalisasi desain.'
  } finally {
    finalizing.value = false
  }
}

async function loadGroups() {
  const response = await api.get(endpoint.value)
  const data = response.data?.data

  groups.value = (data?.groups ?? [])
    .map((group: any) => {
      const savedSizeKey = group.design_data?.size_key
      const sizeKey = SIZES.some(size => size.key === savedSizeKey)
        ? savedSizeKey
        : SIZES[0].key

      return {
        id: group.id ?? null,
        design_number: Number(group.design_number),
        design_qty: Number(group.design_qty ?? 1),
        size_key: sizeKey as SizeKey,
        saved: Boolean(group.saved),
        dirty: false,
        status: group.status ?? null,
        saved_at: group.saved_at ?? null,
        image_endpoint: group.image_endpoint ?? null,
        front_image_endpoint: group.front_image_endpoint ?? null,
        back_image_endpoint: group.back_image_endpoint ?? null,
        design_data: group.design_data ?? null,
      }
    })
    .sort((a: DesignGroup, b: DesignGroup) => a.design_number - b.design_number)

  return data
}

async function loadOrder() {
  loading.value = true
  clearMessages()

  try {
    if (
      !Number.isInteger(orderId.value)
      || orderId.value <= 0
      || !Number.isInteger(itemId.value)
      || itemId.value <= 0
    ) {
      throw new Error('ID order atau ID item tidak valid.')
    }

    const response = await api.get(`/ecommerce/orders/${orderId.value}`)
    const data = response.data?.data
    if (!data) throw new Error('Data pesanan tidak ditemukan.')

    const found = data.items?.find((row: any) => Number(row.id) === itemId.value)
    if (!found) throw new Error('Item tidak ditemukan pada pesanan ini.')

    order.value = data
    item.value = found

    await loadGroups()
    loading.value = false
    await nextTick()

    if (!groups.value.length) {
      groups.value.push(createGroup(1, totalQty.value))
      activeGroupNumber.value = 1
      resetEditor()
    } else {
      activeGroupNumber.value = null
      await selectGroup(groups.value[0].design_number)
    }
  } catch (error: any) {
    console.error('LOAD GANCI STUDIO ERROR:', error)
    errorMessage.value = error?.response?.data?.message || error?.message || 'Gagal memuat Studio Ganci.'
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.back()
}

watch([sideHeight, canvasHeight], async () => {
  await nextTick()
  drawCanvas()
})

onMounted(loadOrder)
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:flex-row md:items-center md:justify-between">
      <div class="flex items-center gap-3">
        <button
          class="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
          @click="goBack"
        >
          <ArrowLeft class="h-5 w-5" />
        </button>
        <div>
          <p class="text-sm text-slate-500">Production / Studio Desain</p>
          <h1 class="text-xl font-bold text-slate-900">Studio Desain GANCI</h1>
          <p class="mt-1 text-sm text-slate-500">{{ order?.order_number || '-' }} · {{ productName }}</p>
        </div>
      </div>
      <span
        class="rounded-lg px-3 py-2 text-sm font-semibold"
        :class="isFinalized ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'"
      >
        {{ isFinalized ? 'Desain Selesai' : 'Proses Desain' }}
      </span>
    </header>

    <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-12 text-center">
      <div class="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800"></div>
      <p class="mt-4 text-sm text-slate-500">Memuat Studio Ganci...</p>
    </div>

    <template v-else-if="order && item">
      <div
        v-if="errorMessage"
        class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <AlertCircle class="h-5 w-5 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>
      <div
        v-if="successMessage"
        class="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
      >
        <CheckCircle2 class="h-5 w-5 shrink-0" />
        <span>{{ successMessage }}</span>
      </div>

      <section class="rounded-2xl border border-slate-200 bg-white p-5">
        <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 class="font-bold text-slate-900">Kelompok Desain GANCI</h2>
            <p class="mt-1 text-sm text-slate-500">
              Pilih ukuran untuk setiap kelompok. Satu kelompok menyimpan desain depan dan belakang.
            </p>
          </div>
          <button
            class="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            :disabled="remainingQty < 1 || isFinalized || saving || finalizing"
            @click="addGroup"
          >
            Tambah Kelompok Desain
          </button>
        </div>

        <div class="mt-5 grid gap-3 sm:grid-cols-3">
          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xs text-slate-500">Total Pesanan</p>
            <p class="mt-1 text-xl font-bold">{{ totalQty }} PCS</p>
          </div>
          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xs text-slate-500">PCS Dialokasikan</p>
            <p class="mt-1 text-xl font-bold">{{ assignedQty }} / {{ totalQty }}</p>
          </div>
          <div class="rounded-xl bg-slate-50 p-3">
            <p class="text-xs text-slate-500">PCS Tersimpan</p>
            <p class="mt-1 text-xl font-bold">{{ savedQty }} / {{ totalQty }}</p>
          </div>
        </div>

        <div class="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
          <div class="h-full rounded-full bg-slate-800" :style="{ width: `${progress}%` }"></div>
        </div>

        <div v-if="groups.length" class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div
            v-for="group in groups"
            :key="group.design_number"
            class="rounded-xl border-2 p-3"
            :class="activeGroupNumber === group.design_number ? 'border-slate-900 bg-slate-50' : 'border-slate-200'"
          >
            <button
              class="w-full text-left"
              :disabled="saving || finalizing"
              @click="selectGroup(group.design_number)"
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold">Desain {{ group.design_number }}</span>
                <CheckCircle2 v-if="group.saved && !group.dirty" class="h-4 w-4 text-emerald-600" />
                <AlertCircle v-else class="h-4 w-4 text-amber-500" />
              </div>
              <p class="mt-2 text-sm font-semibold">{{ sizeInfo(group.size_key).label }}</p>
              <p class="mt-1 text-lg font-bold">{{ group.design_qty }} PCS</p>
              <span
                class="mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold"
                :class="group.saved && !group.dirty ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'"
              >
                {{ group.saved && !group.dirty ? 'Tersimpan' : 'Belum disimpan' }}
              </span>
            </button>
          </div>
        </div>
      </section>

      <template v-if="activeGroup">
        <div class="grid grid-cols-1 gap-5 2xl:grid-cols-[280px_minmax(0,1fr)_300px]">
          <aside class="space-y-4">
            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">1. Ukuran dan Bentuk Ganci</h2>
              <select
                class="mt-3 w-full rounded-lg border border-slate-200 px-3 py-3 text-sm font-semibold"
                :value="activeGroup.size_key"
                :disabled="disabled"
                @change="updateSize(activeGroup, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="size in SIZES" :key="size.key" :value="size.key">
                  {{ size.label }}
                </option>
              </select>
              <p class="mt-2 text-xs text-slate-500">
                Ukuran fisik: {{ activeSize.width }} × {{ activeSize.height }} mm per sisi.
              </p>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">2. Jumlah PCS Kelompok</h2>
              <input
                type="number"
                min="1"
                :max="maxQty(activeGroup)"
                :value="activeGroup.design_qty"
                :disabled="disabled"
                class="mt-3 w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-bold"
                @change="updateQty(activeGroup, Number(($event.target as HTMLInputElement).value))"
              />
              <p class="mt-2 text-xs text-slate-500">Maksimal {{ maxQty(activeGroup) }} PCS.</p>
            </section>

            <section
              v-for="side in (['front', 'back'] as SideName[])"
              :key="side"
              class="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <h2 class="font-semibold">
                {{ side === 'front' ? '3. Desain DEPAN' : '4. Desain BELAKANG' }}
              </h2>
              <label
                class="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center hover:bg-slate-100"
                :class="{ 'pointer-events-none opacity-50': disabled }"
              >
                <Upload class="h-7 w-7 text-slate-500" />
                <span class="mt-2 text-sm font-semibold">
                  Upload {{ side === 'front' ? 'Depan' : 'Belakang' }}
                </span>
                <span class="mt-1 text-xs text-slate-500">PNG, JPG, WEBP · Maks 15 MB</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  class="hidden"
                  :disabled="disabled"
                  @change="uploadSide($event, side)"
                />
              </label>
              <p class="mt-3 break-all text-xs text-slate-500">
                {{ side === 'front' ? front.fileName : back.fileName }}
              </p>
              <button
                class="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                :disabled="disabled || !(side === 'front' ? hasFront : hasBack)"
                @click="clearSide(side)"
              >
                Hapus Desain {{ side === 'front' ? 'Depan' : 'Belakang' }}
              </button>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <div class="flex items-center gap-2">
                <ZoomIn class="h-4 w-4" />
                <h2 class="font-semibold">5. Atur Foto</h2>
              </div>
              <p class="mt-3 text-xs text-slate-500">
                Klik area DEPAN/BELAKANG pada canvas untuk memilih sisi, lalu geser gambar atau atur zoom.
              </p>
              <div class="mt-4 flex justify-between text-sm">
                <span>Sisi aktif</span>
                <strong>{{ activeSide === 'front' ? 'DEPAN' : 'BELAKANG' }}</strong>
              </div>
              <input
                :value="getActiveSide().zoom"
                type="range"
                min="0.25"
                max="3"
                step="0.05"
                class="mt-3 w-full accent-slate-900"
                :disabled="disabled || !(activeSide === 'front' ? hasFront : hasBack)"
                @input="getActiveSide().zoom = Number(($event.target as HTMLInputElement).value); markDirty(); drawCanvas()"
              />
              <button
                class="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                :disabled="disabled || !(activeSide === 'front' ? hasFront : hasBack)"
                @click="resetActivePhoto"
              >
                <RotateCcw class="h-4 w-4" />
                Reset Posisi
              </button>
            </section>
          </aside>

          <main class="min-w-0">
            <section class="rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 class="font-bold text-slate-900">Area Desain</h2>
                  <p class="mt-1 text-xs text-slate-500">
                    Desain {{ activeGroup.design_number }} · {{ activeGroup.design_qty }} PCS ·
                    GANCI {{ activeSize.width / 10 }} × {{ activeSize.height / 10 }} cm / sisi
                  </p>
                </div>
                <span
                  class="rounded-lg px-3 py-2 text-xs font-semibold"
                  :class="activeGroup.saved && !activeGroup.dirty ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'"
                >
                  {{ activeGroup.saved && !activeGroup.dirty ? 'Draft Tersimpan' : 'Belum Disimpan' }}
                </span>
              </div>

              <div class="mt-5 flex min-h-[420px] items-center justify-center rounded-xl bg-slate-100 p-3 md:p-6">
                <div class="w-full max-w-[620px]">
                  <canvas
                    ref="canvasEl"
                    :width="BASE_WIDTH"
                    :height="canvasHeight"
                    class="block h-auto w-full touch-none rounded-lg bg-white shadow-lg"
                    :class="{ 'opacity-70': isFinalized }"
                    style="cursor: grab"
                    @pointerdown="onPointerDown"
                    @pointermove="onPointerMove"
                    @pointerup="stopDragging"
                    @pointercancel="stopDragging"
                    @lostpointercapture="stopDragging"
                  ></canvas>
                </div>
              </div>

              <p class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                <strong>Garis abu-abu:</strong> batas potong sesuai bentuk Ganci.
                <strong class="ml-1 text-red-600">Garis merah putus-putus:</strong> panduan area aman dan tidak masuk ke PNG.
                <strong class="ml-1">DEPAN di atas, BELAKANG di bawah.</strong>
              </p>

              <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <button
                  class="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  @click="drawCanvas(true)"
                >
                  Refresh Preview
                </button>
                <button
                  class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm disabled:opacity-40"
                  :disabled="!hasBoth"
                  @click="downloadDesign"
                >
                  <Download class="h-4 w-4" />
                  Unduh PNG
                </button>
                <button
                  class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  @click="goBack"
                >
                  <ArrowLeft class="h-4 w-4" />
                  Kembali
                </button>
              </div>
            </section>
          </main>

          <aside class="space-y-4">
            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">Informasi Pesanan</h2>
              <dl class="mt-4 space-y-3 text-sm">
                <div>
                  <dt class="text-xs text-slate-500">Nomor Pesanan</dt>
                  <dd class="mt-1 font-semibold">{{ order.order_number }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-slate-500">Pelanggan</dt>
                  <dd class="mt-1 font-medium">{{ order.customer_name || '-' }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-slate-500">Marketplace</dt>
                  <dd class="mt-1 font-medium">{{ marketplaceName }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-slate-500">Produk</dt>
                  <dd class="mt-1 font-medium">{{ productName }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-slate-500">SKU</dt>
                  <dd class="mt-1 font-medium">{{ productSku }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-slate-500">Total Order</dt>
                  <dd class="mt-1 text-lg font-bold">{{ totalQty }} PCS</dd>
                </div>
              </dl>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">Simpan Desain {{ activeGroup.design_number }}</h2>
              <p class="mt-2 text-sm leading-5 text-slate-500">
                Simpan desain DEPAN dan BELAKANG dalam satu kelompok.
              </p>
              <button
                class="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold disabled:opacity-40"
                :disabled="!hasBoth || saving || isFinalized"
                @click="downloadDesign"
              >
                <Download class="h-4 w-4" />
                Unduh Desain PNG
              </button>
              <button
                class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"
                :disabled="!hasBoth || saving || isFinalized"
                @click="saveDesign"
              >
                <Save class="h-4 w-4" />
                {{ saving ? 'Menyimpan...' : 'Simpan Desain' }}
              </button>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">Finalisasi Semua Desain</h2>
              <div class="mt-4 space-y-3 rounded-xl bg-slate-50 p-3 text-sm">
                <div class="flex justify-between">
                  <span class="text-slate-500">Alokasi PCS</span>
                  <strong>{{ assignedQty }} / {{ totalQty }}</strong>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">PCS tersimpan</span>
                  <strong>{{ savedQty }} / {{ totalQty }}</strong>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">Jumlah kelompok</span>
                  <strong>{{ groups.length }}</strong>
                </div>
              </div>
              <button
                class="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white disabled:bg-slate-300"
                :disabled="!canFinalize"
                @click="finalizeDesign"
              >
                <Lock v-if="isFinalized" class="h-4 w-4" />
                <CheckCheck v-else class="h-4 w-4" />
                {{ finalizing ? 'Memfinalisasi...' : isFinalized ? 'Desain Sudah Selesai' : 'Selesaikan Desain' }}
              </button>
            </section>
          </aside>
        </div>
      </template>
    </template>

    <div
      v-else-if="!loading && errorMessage"
      class="rounded-2xl border border-red-200 bg-red-50 p-6"
    >
      <p class="font-semibold text-red-800">Studio Ganci tidak dapat dibuka</p>
      <p class="mt-1 text-sm text-red-700">{{ errorMessage }}</p>
      <button
        class="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        @click="loadOrder"
      >
        Coba Lagi
      </button>
    </div>
  </div>
</template>
