<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft, Upload, Download, Save, RotateCcw, Image as ImageIcon,
  ZoomIn, CheckCircle2, AlertCircle, CheckCheck, Lock
} from 'lucide-vue-next'
import api from '@/services/api'

/**
 * STUDIO KIPAS
 *
 * Satu halaman / satu canvas berisi 2 sisi:
 * - Kipas atas  = DEPAN
 * - Kipas bawah = BELAKANG
 *
 * Ukuran fisik masing-masing Kipas mengikuti template Illustrator:
 * 203.22 x 151.17 mm.
 */
const KIPAS_WIDTH_MM = 203.22
const KIPAS_HEIGHT_MM = 151.17
const GAP_MM = -14

// Rasio canvas mengikuti 1 Kipas x 2 sisi + gap.
const BASE_WIDTH = 1200
const SCALE = BASE_WIDTH / KIPAS_WIDTH_MM
const SIDE_HEIGHT = Math.round(KIPAS_HEIGHT_MM * SCALE)
const GAP = Math.round(GAP_MM * SCALE)
const BASE_HEIGHT = SIDE_HEIGHT * 2 + GAP

// Warna outline/cutline Kipas Kerang
const KIPAS_OUTLINE_COLOR = '#2563eb'

const route = useRoute()
const router = useRouter()

const orderId = computed(() => Number(route.params.id))
const itemId = computed(() => Number(route.query.item))
const endpoint = computed(() => `/ecommerce/orders/${orderId.value}/items/${itemId.value}/designs`)

interface ProductCategory { id: number; name?: string; code?: string }
interface Product { id: number; name?: string; sku?: string | null; category?: ProductCategory | null }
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
interface DesignGroup {
  id: number | null
  design_number: number
  design_qty: number
  saved: boolean
  dirty: boolean
  status: string | null
  saved_at: string | null
  image_endpoint: string | null
  front_image_endpoint?: string | null
  back_image_endpoint?: string | null
}
interface SideState {
  image: HTMLImageElement | null
  fileName: string
  zoom: number
  x: number
  y: number
  blur: number
  foregroundScale: number
  backgroundZoom: number
  rotation: number
}

const loading = ref(true)
const saving = ref(false)
const finalizing = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const order = ref<EcommerceOrder | null>(null)
const item = ref<OrderItem | null>(null)
const groups = ref<DesignGroup[]>([])
const activeGroupNumber = ref<number | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)

const front = ref<SideState>({ image: null, fileName: 'Belum ada desain depan', zoom: 1, x: BASE_WIDTH / 2, y: SIDE_HEIGHT / 2, blur: 24, foregroundScale: 82, backgroundZoom: 120, rotation: 0 })
const back = ref<SideState>({ image: null, fileName: 'Belum ada desain belakang', zoom: 1, x: BASE_WIDTH / 2, y: SIDE_HEIGHT + GAP + SIDE_HEIGHT / 2, blur: 24, foregroundScale: 82, backgroundZoom: 120, rotation: 0 })
const activeSide = ref<'front' | 'back'>('front')

const dragging = ref(false)
let lastX = 0
let lastY = 0

const activeGroup = computed(() => groups.value.find(g => g.design_number === activeGroupNumber.value) ?? null)
const totalQty = computed(() => Number(item.value?.qty ?? 0))
const assignedQty = computed(() => groups.value.reduce((t, g) => t + Number(g.design_qty || 0), 0))
const savedQty = computed(() => groups.value.reduce((t, g) => t + (g.saved && !g.dirty ? Number(g.design_qty || 0) : 0), 0))
const remainingQty = computed(() => Math.max(0, totalQty.value - assignedQty.value))
const progressPercent = computed(() => totalQty.value ? Math.min(100, Math.round(savedQty.value / totalQty.value * 100)) : 0)
const isFinalized = computed(() => item.value?.design_status === 'selesai')
const hasFront = computed(() => Boolean(front.value.image))
const hasBack = computed(() => Boolean(back.value.image))
const hasBoth = computed(() => hasFront.value && hasBack.value)
const isEditorDisabled = computed(() => isFinalized.value || saving.value || finalizing.value)
const canFinalize = computed(() => !isFinalized.value && totalQty.value > 0 && groups.value.length > 0 && assignedQty.value === totalQty.value && savedQty.value === totalQty.value && groups.value.every(g => g.saved && !g.dirty) && hasBoth.value && !saving.value && !finalizing.value)

const productName = computed(() => item.value?.product?.name || item.value?.product_name || '-')
const productSku = computed(() => item.value?.product?.sku || item.value?.product_sku || '-')
const categoryName = computed(() => item.value?.category?.name || item.value?.product?.category?.name || 'Kategori belum ditentukan')
const marketplaceName = computed(() => {
  const value = order.value?.marketplace
  const names: Record<string, string> = { shopee: 'Shopee', tiktok_shop: 'TikTok Shop', tokopedia: 'Tokopedia', lazada: 'Lazada' }
  return value ? names[value] || value : '-'
})

function clearMessages() { errorMessage.value = ''; successMessage.value = '' }
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Gambar gagal dimuat.'))
    img.src = src
  })
}

function kipasPath(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  scale = SCALE
) {
  // Cut-line Kipas Kerang diambil dari vector template Adobe Illustrator.
  // Koordinat vector dinormalisasi ke ukuran kerja 203.22 x 151.17 mm.
  ctx.beginPath()

  const p = (x: number, y: number) =>
    [ox + x * scale, oy + y * scale] as const

  // Titik awal: bagian bawah kiri / bawah tengah.
  let [x, y] = p(36.94096, 151.17)
  ctx.moveTo(x, y)

  // Bawah kiri -> bagian bawah tengah.
  ctx.bezierCurveTo(
    ...p(36.94096, 151.17),
    ...p(66.05995, 134.41580),
    ...p(101.07308, 134.41580)
  )

  // Bagian bawah tengah -> bawah kanan.
  ctx.bezierCurveTo(
    ...p(136.63268, 134.41580),
    ...p(165.21297, 151.17),
    ...p(165.21297, 151.17)
  )

  // Sisi kanan bawah -> sisi kanan atas.
  ctx.bezierCurveTo(
    ...p(165.21297, 151.17),
    ...p(203.22, 127.06541),
    ...p(201.67145, 72.23123)
  )

  // Sisi kanan -> busur atas.
  ctx.bezierCurveTo(
    ...p(200.07021, 15.52524),
    ...p(128.13416, 0),
    ...p(103.05287, 0)
  )

  // Busur atas -> sisi kiri.
  ctx.bezierCurveTo(
    ...p(76.89598, 0),
    ...p(0, 16.12374),
    ...p(2.58246, 74.53988)
  )

  // Sisi kiri -> kembali ke titik bawah.
  ctx.bezierCurveTo(
    ...p(5.14125, 132.42393),
    ...p(36.94096, 151.17),
    ...p(36.94096, 151.17)
  )

  ctx.closePath()
}

/**
 * Efek blur background dengan area fokus tajam di tengah foto.
 * Area fokus memakai feather gradient agar transisinya halus.
 * Posisi fokus mengikuti titik tengah foto (side.x / side.y).
 */
function drawPhotoWithBlur(ctx: CanvasRenderingContext2D, side: SideState, oy: number) {
  if (!side.image || !side.image.complete || side.image.naturalWidth <= 0) return

  const img = side.image
  const cover = Math.max(BASE_WIDTH / img.naturalWidth, SIDE_HEIGHT / img.naturalHeight)
  const baseW = img.naturalWidth * cover
  const baseH = img.naturalHeight * cover
  const bgW = baseW * (side.zoom * side.backgroundZoom / 100)
  const bgH = baseH * (side.zoom * side.backgroundZoom / 100)
  const fgW = baseW * side.zoom * (side.foregroundScale / 100)
  const fgH = baseH * side.zoom * (side.foregroundScale / 100)

  // Rotasi dilakukan pada titik tengah foto sehingga kedua lapisan
  // (background blur dan gambar utama) berputar bersama.
  ctx.save()
  ctx.translate(side.x, side.y - oy)
  ctx.rotate((side.rotation * Math.PI) / 180)

  // LAPISAN 1: background yang diperbesar dan dibuat blur.
  ctx.save()
  ctx.filter = `blur(${side.blur}px)`
  ctx.drawImage(img, -bgW / 2, -bgH / 2, bgW, bgH)
  ctx.restore()

  // LAPISAN 2: gambar utama yang tajam.
  ctx.save()
  ctx.filter = 'none'
  ctx.drawImage(img, -fgW / 2, -fgH / 2, fgW, fgH)
  ctx.restore()
  ctx.restore()
}

function drawSide(
  ctx: CanvasRenderingContext2D,
  side: SideState,
  y: number,
  guide: boolean,
  label: string
) {
  const ox = 0
  const oy = y

  // =========================
  // AREA KIPAS
  // =========================
  ctx.save()

  kipasPath(ctx, ox, oy)
  ctx.clip()

  // Background putih
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, oy, BASE_WIDTH, SIDE_HEIGHT)

  // =========================
  // FOTO / DESAIN
  // =========================
  drawPhotoWithBlur(ctx, side, oy)

  ctx.restore()

  // =========================
  // OUTLINE KIPAS
  // =========================
  ctx.save()

  kipasPath(ctx, ox, oy)

  ctx.strokeStyle = KIPAS_OUTLINE_COLOR
  ctx.lineWidth = 3
  ctx.stroke()

  ctx.restore()

  // =========================
  // GUIDE EDITOR
  // =========================
  if (guide) {
    ctx.save()

    // Batas luar tambahan
    kipasPath(ctx, ox, oy)
    ctx.strokeStyle = '#64748b'
    ctx.lineWidth = 3
    ctx.stroke()

    // Safe-area guide, inset approximately 8 mm.
    ctx.beginPath()
    ctx.moveTo(38 * SCALE, oy + 8 * SCALE)
    ctx.lineTo(165 * SCALE, oy + 8 * SCALE)

    ctx.setLineDash([12, 10])
    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.setLineDash([])

    // Label DEPAN / BELAKANG
    ctx.fillStyle = 'rgba(255,255,255,.88)'
    ctx.fillRect(18, oy + 14, 110, 34)

    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 22px Arial'
    ctx.fillText(label, 28, oy + 38)

    ctx.restore()
  }
}

function drawCanvas(showGuides = true) {
  const canvas = canvasEl.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  ctx.clearRect(0, 0, BASE_WIDTH, BASE_HEIGHT)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT)
  drawSide(ctx, front.value, 0, showGuides, 'DEPAN')
  drawSide(ctx, back.value, SIDE_HEIGHT + GAP, showGuides, 'BELAKANG')
}

// Foto BELAKANG diberi posisi awal lebih rendah di dalam area kipas.
// Offset hanya untuk foto mentah yang baru di-upload/reset, bukan PNG hasil render.
const BACK_IMAGE_VERTICAL_OFFSET = Math.round(SIDE_HEIGHT * 0.92)

function resetSide(side: SideState, y: number) {
  side.zoom = 1
  side.x = BASE_WIDTH / 2
  side.y = y + SIDE_HEIGHT / 2 + (y > 0 ? BACK_IMAGE_VERTICAL_OFFSET : 0)
  side.blur = 24
  side.foregroundScale = 82
  side.backgroundZoom = 120
  side.rotation = 0
}

// Gambar dari endpoint desain tersimpan adalah PNG hasil render final,
// bukan foto mentah. Tampilkan 1:1 agar efek blur/zoom tidak diterapkan dua kali.
function resetRenderedSide(side: SideState, y: number) {
  side.zoom = 1
  side.x = BASE_WIDTH / 2
  side.y = y + SIDE_HEIGHT / 2
  side.blur = 0
  side.foregroundScale = 100
  side.backgroundZoom = 100
  side.rotation = 0
}

async function uploadSide(event: Event, which: 'front' | 'back') {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  clearMessages()
  if (isFinalized.value) return
  if (!file.type.startsWith('image/')) { errorMessage.value = 'File harus berupa gambar.'; input.value = ''; return }
  if (file.size > 15 * 1024 * 1024) { errorMessage.value = 'Ukuran gambar maksimal 15 MB.'; input.value = ''; return }
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const target = which === 'front' ? front.value : back.value
    target.image = image
    target.fileName = file.name
    resetSide(target, which === 'front' ? 0 : SIDE_HEIGHT + GAP)
    markDirty()
    drawCanvas()
  } catch {
    errorMessage.value = `Desain ${which === 'front' ? 'depan' : 'belakang'} gagal dimuat.`
  } finally {
    URL.revokeObjectURL(url)
    input.value = ''
  }
}

function clearSide(which: 'front' | 'back') {
  if (isFinalized.value) return
  const target = which === 'front' ? front.value : back.value
  target.image = null
  target.fileName = which === 'front' ? 'Belum ada desain depan' : 'Belum ada desain belakang'
  resetSide(target, which === 'front' ? 0 : SIDE_HEIGHT + GAP)
  markDirty()
  drawCanvas()
}

function markDirty() {
  if (activeGroup.value && !isFinalized.value) activeGroup.value.dirty = true
}

function getActiveSide() { return activeSide.value === 'front' ? front.value : back.value }
function onZoomInput() { if (!isEditorDisabled.value) { markDirty(); drawCanvas() } }
function resetActivePhoto() { if (!isEditorDisabled.value) { resetSide(getActiveSide(), activeSide.value === 'front' ? 0 : SIDE_HEIGHT + GAP); markDirty(); drawCanvas() } }

function getCanvasPoint(event: PointerEvent) {
  const canvas = canvasEl.value
  if (!canvas) return { x: 0, y: 0 }
  const rect = canvas.getBoundingClientRect()
  return { x: (event.clientX - rect.left) * BASE_WIDTH / rect.width, y: (event.clientY - rect.top) * BASE_HEIGHT / rect.height }
}
function pointInsideSide(point: {x:number,y:number}, y: number) {
  return point.y >= y && point.y <= y + SIDE_HEIGHT
}
function onPointerDown(event: PointerEvent) {
  if (isEditorDisabled.value) return
  const point = getCanvasPoint(event)
  if (pointInsideSide(point, 0) && hasFront.value) activeSide.value = 'front'
  else if (pointInsideSide(point, SIDE_HEIGHT + GAP) && hasBack.value) activeSide.value = 'back'
  else return
  dragging.value = true
  lastX = point.x
  lastY = point.y
  ;(event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  if (!dragging.value || isEditorDisabled.value) return
  const point = getCanvasPoint(event)
  const side = getActiveSide()
  side.x += point.x - lastX
  side.y += point.y - lastY
  lastX = point.x
  lastY = point.y
  markDirty()
  drawCanvas()
}
function stopDragging() { if (dragging.value) { dragging.value = false; drawCanvas() } }

function createGroup(number: number, quantity: number): DesignGroup {
  return { id: null, design_number: number, design_qty: quantity, saved: false, dirty: true, status: null, saved_at: null, image_endpoint: null }
}
function getNextGroupNumber() { return groups.value.length ? Math.max(...groups.value.map(g => g.design_number)) + 1 : 1 }
function maxQtyForGroup(group: DesignGroup) {
  const other = groups.value.filter(g => g.design_number !== group.design_number).reduce((t,g) => t + Number(g.design_qty || 0), 0)
  return Math.max(1, totalQty.value - other)
}
function updateGroupQty(group: DesignGroup, value: number) {
  if (isFinalized.value) return
  group.design_qty = Math.max(1, Math.min(Math.floor(Number(value) || 1), maxQtyForGroup(group)))
  group.dirty = true
}
async function addDesignGroup() {
  if (remainingQty.value < 1 || isFinalized.value) return
  const g = createGroup(getNextGroupNumber(), remainingQty.value)
  groups.value.push(g)
  activeGroupNumber.value = g.design_number
  clearEditor()
}
function clearEditor() {
  front.value = { image: null, fileName: 'Belum ada desain depan', zoom: 1, x: BASE_WIDTH/2, y: SIDE_HEIGHT/2, blur: 24, foregroundScale: 82, backgroundZoom: 120, rotation: 0 }
  back.value = { image: null, fileName: 'Belum ada desain belakang', zoom: 1, x: BASE_WIDTH/2, y: SIDE_HEIGHT + GAP + SIDE_HEIGHT/2, blur: 24, foregroundScale: 82, backgroundZoom: 120, rotation: 0 }
  activeSide.value = 'front'
  nextTick(() => drawCanvas())
}

async function selectGroup(number: number) {
  if (number === activeGroupNumber.value || saving.value || finalizing.value) return
  activeGroupNumber.value = number
  const group = groups.value.find(g => g.design_number === number)
  if (group?.saved && group.image_endpoint) await loadSavedGroup(group)
  else clearEditor()
}

async function loadSavedGroup(group: DesignGroup) {
  if (!group.image_endpoint) { clearEditor(); return }
  try {
    // Desain baru menyimpan file DEPAN dan BELAKANG secara terpisah.
    // Record lama tetap didukung dengan fallback ke PNG gabungan.
    const frontEndpoint = group.front_image_endpoint
    const backEndpoint = group.back_image_endpoint

    // Hanya gunakan file terpisah jika kedua URL benar-benar diberikan backend.
    // Endpoint image utama tanpa dukungan side=... adalah PNG gabungan.
    if (frontEndpoint && backEndpoint) {
      const [frontResponse, backResponse] = await Promise.all([
        api.get(frontEndpoint, { responseType: 'blob' }),
        api.get(backEndpoint, { responseType: 'blob' }),
      ])

      const frontUrl = URL.createObjectURL(frontResponse.data)
      const backUrl = URL.createObjectURL(backResponse.data)
      try {
        front.value.image = await loadImage(frontUrl)
        back.value.image = await loadImage(backUrl)
      } finally {
        URL.revokeObjectURL(frontUrl)
        URL.revokeObjectURL(backUrl)
      }

      const data = (group as any).design_data || {}
      // front_image/back_image dibuat oleh sideToBlob() sebagai PNG final.
      // Jangan terapkan ulang transform foto mentah yang tersimpan di design_data.
      resetRenderedSide(front.value, 0)
      resetRenderedSide(back.value, SIDE_HEIGHT + GAP)
      front.value.fileName = data.front?.file_name || `Desain ${group.design_number} - Depan`
      back.value.fileName = data.back?.file_name || `Desain ${group.design_number} - Belakang`
    } else {
      // Record lama hanya memiliki 1 PNG gabungan (DEPAN + BELAKANG).
      // Jangan memasukkan PNG gabungan langsung ke sisi DEPAN karena
      // hasilnya akan membuat desain BELAKANG ikut terlihat di area DEPAN.
      // Kita potong kembali PNG gabungan menjadi 2 image sisi.
      const response = await api.get(group.image_endpoint, { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      try {
        const combined = await loadImage(url)

        const cropSide = (sourceY: number): Promise<HTMLImageElement> =>
          new Promise((resolve, reject) => {
            const cropCanvas = document.createElement('canvas')
            cropCanvas.width = BASE_WIDTH
            cropCanvas.height = SIDE_HEIGHT
            const cropCtx = cropCanvas.getContext('2d')
            if (!cropCtx) {
              reject(new Error('Canvas crop tidak tersedia.'))
              return
            }

            cropCtx.fillStyle = '#ffffff'
            cropCtx.fillRect(0, 0, BASE_WIDTH, SIDE_HEIGHT)
            cropCtx.drawImage(
              combined,
              0, sourceY, BASE_WIDTH, SIDE_HEIGHT,
              0, 0, BASE_WIDTH, SIDE_HEIGHT
            )

            cropCanvas.toBlob(blob => {
              if (!blob) {
                reject(new Error('Gagal membuat crop desain.'))
                return
              }
              const cropUrl = URL.createObjectURL(blob)
              loadImage(cropUrl)
                .then(resolve)
                .catch(reject)
                .finally(() => URL.revokeObjectURL(cropUrl))
            }, 'image/png')
          })

        front.value.image = await cropSide(0)
        back.value.image = await cropSide(SIDE_HEIGHT + GAP)

        const data = (group as any).design_data || {}
        // PNG gabungan lama juga merupakan hasil render final.
        // Setelah dipotong per sisi, tampilkan 1:1 tanpa efek ulang.
        resetRenderedSide(front.value, 0)
        resetRenderedSide(back.value, SIDE_HEIGHT + GAP)
        front.value.fileName = data.front?.file_name || `Desain ${group.design_number} - Depan`
        back.value.fileName = data.back?.file_name || `Desain ${group.design_number} - Belakang`
      } finally {
        URL.revokeObjectURL(url)
      }
    }

    activeSide.value = 'front'
    drawCanvas()
  } catch (e) {
    console.error(e)
    errorMessage.value = 'Gagal memuat desain tersimpan.'
  }
}

function canvasToBlob(): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = canvasEl.value
    if (!canvas) return reject(new Error('Canvas tidak ditemukan.'))
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Gagal membuat PNG.')), 'image/png')
  })
}

function sideToBlob(side: SideState, y: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas')
    canvas.width = BASE_WIDTH
    canvas.height = SIDE_HEIGHT
    const ctx = canvas.getContext('2d')
    if (!ctx) return reject(new Error('Canvas sisi tidak ditemukan.'))
    ctx.clearRect(0, 0, BASE_WIDTH, SIDE_HEIGHT)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, BASE_WIDTH, SIDE_HEIGHT)

    ctx.save()
    kipasPath(ctx, 0, 0)
    ctx.clip()
    drawPhotoWithBlur(ctx, side, y)
    ctx.restore()

    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Gagal membuat gambar sisi.')), 'image/png')
  })
}

async function downloadDesign() {
  if (!hasBoth.value) { errorMessage.value = 'Upload desain DEPAN dan BELAKANG terlebih dahulu.'; return }
  try {
    drawCanvas(false)
    const blob = await canvasToBlob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `desain-kipas-${activeGroup.value?.design_number || 1}-${order.value?.order_number || orderId.value}.png`
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
  } catch (e:any) { errorMessage.value = e?.message || 'Gagal mengunduh desain.' }
  finally { drawCanvas(true) }
}

async function saveDesign() {
  const group = activeGroup.value
  if (!group) { errorMessage.value = 'Pilih kelompok desain terlebih dahulu.'; return }
  if (!hasBoth.value) { errorMessage.value = 'Desain DEPAN dan BELAKANG wajib diisi.'; return }
  if (group.design_qty < 1 || assignedQty.value > totalQty.value) { errorMessage.value = 'Jumlah PCS kelompok desain tidak valid.'; return }
  if (isFinalized.value) return
  saving.value = true; clearMessages()
  try {
    drawCanvas(false)
    const blob = await canvasToBlob()
    const file = new File([blob], `kipas-${group.design_number}.png`, { type: 'image/png' })

    // Simpan source DEPAN dan BELAKANG juga, supaya editor bisa direstore
    // setelah halaman ditutup / dibuka kembali.
    const frontBlob = await sideToBlob(front.value, 0)
    const backBlob = await sideToBlob(back.value, SIDE_HEIGHT + GAP)
    const frontFile = new File([frontBlob], `kipas-${group.design_number}-depan.png`, { type: 'image/png' })
    const backFile = new File([backBlob], `kipas-${group.design_number}-belakang.png`, { type: 'image/png' })

    const formData = new FormData()
    formData.append('design_number', String(group.design_number))
    formData.append('design_qty', String(group.design_qty))
    formData.append('design_image', file)
    formData.append('front_image', frontFile)
    formData.append('back_image', backFile)
    formData.append('design_data', JSON.stringify({
      product_type: 'KIPAS',
      width_mm: KIPAS_WIDTH_MM,
      height_mm: KIPAS_HEIGHT_MM,
      sides: 2,
      front: { width_mm: KIPAS_WIDTH_MM, height_mm: KIPAS_HEIGHT_MM, file_name: front.value.fileName, zoom: front.value.zoom, x: front.value.x, y: front.value.y, blur: front.value.blur, foreground_scale: front.value.foregroundScale, background_zoom: front.value.backgroundZoom, rotation: front.value.rotation },
      back: { width_mm: KIPAS_WIDTH_MM, height_mm: KIPAS_HEIGHT_MM, file_name: back.value.fileName, zoom: back.value.zoom, x: back.value.x, y: back.value.y, blur: back.value.blur, foreground_scale: back.value.foregroundScale, background_zoom: back.value.backgroundZoom, rotation: back.value.rotation },
      canvas_width: BASE_WIDTH,
      canvas_height: BASE_HEIGHT,
    }))
    const response = await api.post(endpoint.value, formData)
    if (!response.data?.success) throw new Error(response.data?.message || 'Gagal menyimpan desain.')
    const result = response.data.data
    group.id = result.id
    group.saved = true
    group.dirty = false
    group.status = 'draft'
    group.saved_at = result.saved_at
    group.image_endpoint = `${endpoint.value}/${result.id}/image`
    // Jangan membuat endpoint ?side=front/back secara manual.
    // Jika backend tidak menyediakan URL sisi terpisah, biarkan null agar
    // loadSavedGroup memotong PNG gabungan menjadi DEPAN dan BELAKANG.
    group.front_image_endpoint = result.front_image_endpoint || null
    group.back_image_endpoint = result.back_image_endpoint || null
    group.design_data = result.design_data ?? JSON.parse(formData.get('design_data') as string)
    if (item.value) item.value.design_status = 'proses_desain'
    successMessage.value = `Kelompok Desain ${group.design_number} berhasil disimpan sebagai draft.`
  } catch (e:any) {
    console.error('SAVE KIPAS DESIGN ERROR:', e)
    errorMessage.value = e?.response?.data?.message || e?.message || 'Gagal menyimpan desain.'
  } finally { saving.value = false; drawCanvas(true) }
}

async function finalizeDesign() {
  if (!canFinalize.value) { errorMessage.value = 'Pastikan DEPAN dan BELAKANG sudah diisi, seluruh PCS dialokasikan, dan semua kelompok sudah disimpan.'; return }
  if (!window.confirm(`Finalisasi ${groups.value.length} kelompok desain dengan total ${totalQty.value} PCS?`)) return
  finalizing.value = true; clearMessages()
  try {
    const response = await api.post(`${endpoint.value}/finalize`)
    if (!response.data?.success) throw new Error(response.data?.message || 'Gagal memfinalisasi desain.')
    if (item.value) { item.value.design_status = 'selesai'; item.value.production_status = 'menunggu_produksi' }
    groups.value.forEach(g => { g.status = 'selesai'; g.dirty = false })
    successMessage.value = 'Semua desain Kipas berhasil difinalisasi dan siap masuk produksi.'
  } catch (e:any) { errorMessage.value = e?.response?.data?.message || e?.message || 'Gagal memfinalisasi desain.' }
  finally { finalizing.value = false }
}

async function loadGroups() {
  const response = await api.get(endpoint.value)
  const data = response.data?.data
  groups.value = (data?.groups ?? []).map((g:any) => ({
    id: g.id ?? null,
    design_number: Number(g.design_number),
    design_qty: Number(g.design_qty ?? 1),
    saved: Boolean(g.saved), dirty: false,
    status: g.status ?? null,
    saved_at: g.saved_at ?? null,
    image_endpoint: g.image_endpoint ?? null,
    front_image_endpoint: g.front_image_endpoint ?? null,
    back_image_endpoint: g.back_image_endpoint ?? null,
    design_data: g.design_data ?? null,
  })).sort((a:DesignGroup,b:DesignGroup) => a.design_number - b.design_number)
  return data
}

async function loadOrder() {
  loading.value = true; clearMessages()
  try {
    if (!Number.isInteger(orderId.value) || orderId.value <= 0 || !Number.isInteger(itemId.value) || itemId.value <= 0) throw new Error('ID order atau ID item tidak valid.')
    const response = await api.get(`/ecommerce/orders/${orderId.value}`)
    const data = response.data?.data as EcommerceOrder
    if (!data) throw new Error('Data pesanan tidak ditemukan.')
    const found = data.items?.find(row => Number(row.id) === itemId.value)
    if (!found) throw new Error('Item tidak ditemukan pada pesanan ini.')
    order.value = data; item.value = found
    await loadGroups()
    loading.value = false
    await nextTick()
    if (!groups.value.length) {
      groups.value.push(createGroup(1, totalQty.value))
      activeGroupNumber.value = 1
      clearEditor()
    } else {
      // Jangan set activeGroupNumber lebih dulu.
      // selectGroup() memang sengaja return jika nomor yang dipilih
      // sama dengan activeGroupNumber. Saat halaman pertama kali dibuka,
      // kita harus membiarkan selectGroup() menjalankan loadSavedGroup().
      activeGroupNumber.value = null
      await selectGroup(groups.value[0].design_number)
    }
  } catch (e:any) {
    console.error('LOAD KIPAS STUDIO ERROR:', e)
    errorMessage.value = e?.response?.data?.message || e?.message || 'Gagal memuat Studio Kipas.'
  } finally { loading.value = false }
}

function goBack() { router.back() }

onMounted(loadOrder)
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:flex-row md:items-center md:justify-between">
      <div class="flex items-center gap-3">
        <button class="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50" @click="goBack">
          <ArrowLeft class="h-5 w-5" />
        </button>
        <div>
          <p class="text-sm text-slate-500">Production / Studio Desain</p>
          <h1 class="text-xl font-bold text-slate-900">Studio Desain KIPAS</h1>
          <p class="mt-1 text-sm text-slate-500">{{ order?.order_number || '-' }} · {{ productName }}</p>
        </div>
      </div>
      <span class="rounded-lg px-3 py-2 text-sm font-semibold" :class="isFinalized ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">
        {{ isFinalized ? 'Desain Selesai' : 'Proses Desain' }}
      </span>
    </div>

    <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-12 text-center">
      <div class="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800"></div>
      <p class="mt-4 text-sm text-slate-500">Memuat Studio Kipas...</p>
    </div>

    <template v-else-if="order && item">
      <div v-if="errorMessage" class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle class="h-5 w-5 shrink-0" /><span>{{ errorMessage }}</span></div>
      <div v-if="successMessage" class="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"><CheckCircle2 class="h-5 w-5 shrink-0" /><span>{{ successMessage }}</span></div>

      <section class="rounded-2xl border border-slate-200 bg-white p-5">
        <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 class="font-bold text-slate-900">Kelompok Desain KIPAS</h2>
            <p class="mt-1 text-sm text-slate-500">Satu kelompok berisi desain DEPAN + BELAKANG dalam satu file PNG.</p>
          </div>
          <button class="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40" :disabled="remainingQty < 1 || isFinalized || saving || finalizing" @click="addDesignGroup">Tambah Kelompok Desain</button>
        </div>
        <div class="mt-5 grid gap-3 sm:grid-cols-3">
          <div class="rounded-xl bg-slate-50 p-3"><p class="text-xs text-slate-500">Total Pesanan</p><p class="mt-1 text-xl font-bold">{{ totalQty }} PCS</p></div>
          <div class="rounded-xl bg-slate-50 p-3"><p class="text-xs text-slate-500">PCS Dialokasikan</p><p class="mt-1 text-xl font-bold">{{ assignedQty }} / {{ totalQty }}</p></div>
          <div class="rounded-xl bg-slate-50 p-3"><p class="text-xs text-slate-500">PCS Tersimpan</p><p class="mt-1 text-xl font-bold">{{ savedQty }} / {{ totalQty }}</p></div>
        </div>
        <div class="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-slate-800" :style="{ width: `${progressPercent}%` }"></div></div>
        <div v-if="groups.length" class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div v-for="group in groups" :key="group.design_number" class="rounded-xl border-2 p-3" :class="activeGroupNumber === group.design_number ? 'border-slate-900 bg-slate-50' : 'border-slate-200'">
            <button class="w-full text-left" :disabled="saving || finalizing" @click="selectGroup(group.design_number)">
              <div class="flex items-center justify-between"><span class="text-sm font-bold">Desain {{ group.design_number }}</span><CheckCircle2 v-if="group.saved && !group.dirty" class="h-4 w-4 text-emerald-600" /><AlertCircle v-else class="h-4 w-4 text-amber-500" /></div>
              <p class="mt-3 text-lg font-bold">{{ group.design_qty }} PCS</p>
              <span class="mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold" :class="group.saved && !group.dirty ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">{{ group.saved && !group.dirty ? 'Tersimpan' : 'Belum disimpan' }}</span>
            </button>
          </div>
        </div>
      </section>

      <template v-if="activeGroup">
        <div class="grid grid-cols-1 gap-5 2xl:grid-cols-[280px_minmax(0,1fr)_300px]">
          <aside class="space-y-4">
            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">1. Jumlah PCS Kelompok</h2>
              <input type="number" min="1" :max="maxQtyForGroup(activeGroup)" :value="activeGroup.design_qty" :disabled="isEditorDisabled" class="mt-3 w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-bold" @change="updateGroupQty(activeGroup, Number(($event.target as HTMLInputElement).value))" />
              <p class="mt-2 text-xs text-slate-500">Maksimal {{ maxQtyForGroup(activeGroup) }} PCS.</p>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-4">
  <h2 class="font-semibold">2. Desain DEPAN</h2>
  <label
    class="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-center hover:bg-slate-100"
    :class="{ 'pointer-events-none opacity-50': isEditorDisabled }"
  >
    <Upload class="h-5 w-5 text-slate-500" />
    <span class="mt-1 text-sm font-semibold">Upload Depan</span>
    <span class="mt-1 text-[11px] text-slate-500">PNG, JPG, WEBP · Maks 15 MB</span>
    <input
      type="file"
      accept="image/png,image/jpeg,image/webp"
      class="hidden"
      :disabled="isEditorDisabled"
      @change="uploadSide($event, 'front')"
    />
  </label>
  <p class="mt-2 break-all text-[11px] text-slate-500">{{ front.fileName }}</p>
  <button
    class="mt-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
    :disabled="isEditorDisabled || !hasFront"
    @click="clearSide('front')"
  >
    Hapus Desain Depan
  </button>
</section>

<section class="rounded-2xl border border-slate-200 bg-white p-4">
  <h2 class="font-semibold">3. Desain BELAKANG</h2>
  <label
    class="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-center hover:bg-slate-100"
    :class="{ 'pointer-events-none opacity-50': isEditorDisabled }"
  >
    <Upload class="h-5 w-5 text-slate-500" />
    <span class="mt-1 text-sm font-semibold">Upload Belakang</span>
    <span class="mt-1 text-[11px] text-slate-500">PNG, JPG, WEBP · Maks 15 MB</span>
    <input
      type="file"
      accept="image/png,image/jpeg,image/webp"
      class="hidden"
      :disabled="isEditorDisabled"
      @change="uploadSide($event, 'back')"
    />
  </label>
  <p class="mt-2 break-all text-[11px] text-slate-500">{{ back.fileName }}</p>
  <button
    class="mt-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
    :disabled="isEditorDisabled || !hasBack"
    @click="clearSide('back')"
  >
    Hapus Desain Belakang
  </button>
</section>

            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <div class="flex items-center gap-2"><ZoomIn class="h-4 w-4" /><h2 class="font-semibold">4. Atur Foto</h2></div>
              <div class="mt-4 flex justify-between text-sm"><span>Sisi aktif</span><strong>{{ activeSide === 'front' ? 'DEPAN' : 'BELAKANG' }}</strong></div>
              <input :value="getActiveSide().zoom" type="range" min="0.25" max="3" step="0.05" class="mt-3 w-full accent-slate-900" :disabled="isEditorDisabled || !(activeSide === 'front' ? hasFront : hasBack)" @input="getActiveSide().zoom = Number(($event.target as HTMLInputElement).value); onZoomInput()" />

              <div class="mt-5 border-t border-slate-100 pt-4">
                <div class="flex items-center justify-between text-sm">
                  <label class="font-semibold">Blur Background</label>
                  <strong>{{ getActiveSide().blur }} px</strong>
                </div>
                <input
                  v-model.number="getActiveSide().blur"
                  type="range"
                  min="0"
                  max="24"
                  step="1"
                  class="mt-3 w-full accent-slate-900"
                  :disabled="isEditorDisabled || !(activeSide === 'front' ? hasFront : hasBack)"
                  @input="onZoomInput"
                />

                <div class="mt-4 flex items-center justify-between text-sm">
                  <label class="font-semibold">Ukuran Gambar Utama</label>
                  <strong>{{ getActiveSide().foregroundScale }}%</strong>
                </div>
                <input
                  v-model.number="getActiveSide().foregroundScale"
                  type="range"
                  min="45"
                  max="100"
                  step="1"
                  class="mt-3 w-full accent-slate-900"
                  :disabled="isEditorDisabled || !(activeSide === 'front' ? hasFront : hasBack)"
                  @input="onZoomInput"
                />

                <div class="mt-4 flex items-center justify-between text-sm">
                  <label class="font-semibold">Zoom Background</label>
                  <strong>{{ getActiveSide().backgroundZoom }}%</strong>
                </div>
                <input
                  v-model.number="getActiveSide().backgroundZoom"
                  type="range"
                  min="100"
                  max="180"
                  step="1"
                  class="mt-3 w-full accent-slate-900"
                  :disabled="isEditorDisabled || !(activeSide === 'front' ? hasFront : hasBack)"
                  @input="onZoomInput"
                />
              </div>

              <div class="mt-4 border-t border-slate-100 pt-4">
                <div class="flex items-center justify-between text-sm">
                  <label class="font-semibold">Rotasi Gambar</label>
                  <strong>{{ getActiveSide().rotation }}°</strong>
                </div>
                <input
                  v-model.number="getActiveSide().rotation"
                  type="range"
                  min="-180"
                  max="180"
                  step="1"
                  class="mt-3 w-full accent-slate-900"
                  :disabled="isEditorDisabled || !(activeSide === 'front' ? hasFront : hasBack)"
                  @input="onZoomInput"
                />
                <div class="mt-2 flex justify-between text-xs text-slate-500">
                  <span>-180°</span><span>0°</span><span>180°</span>
                </div>
              </div>

              <button class="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm" :disabled="isEditorDisabled || !(activeSide === 'front' ? hasFront : hasBack)" @click="resetActivePhoto"><RotateCcw class="h-4 w-4" /> Reset Posisi & Blur</button>
            </section>
          </aside>

          <main class="min-w-0">
            <section class="rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div><h2 class="font-bold text-slate-900">Area Desain</h2><p class="mt-1 text-xs text-slate-500">Desain {{ activeGroup.design_number }} · {{ activeGroup.design_qty }} PCS · KIPAS 203.22 × 151.17 mm / sisi</p></div>
                <span class="rounded-lg px-3 py-2 text-xs font-semibold" :class="activeGroup.saved && !activeGroup.dirty ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">{{ activeGroup.saved && !activeGroup.dirty ? 'Draft Tersimpan' : 'Belum Disimpan' }}</span>
              </div>

              <div class="mt-5 flex min-h-[600px] items-center justify-center rounded-xl bg-slate-100 p-3 md:p-6">
                <div class="relative w-full max-w-[620px]">
                  <canvas ref="canvasEl" :width="BASE_WIDTH" :height="BASE_HEIGHT" class="block h-auto w-full touch-none rounded-lg bg-white shadow-lg" :class="{ 'opacity-70': isFinalized }" style="cursor: grab;" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="stopDragging" @pointercancel="stopDragging" @lostpointercapture="stopDragging"></canvas>
                </div>
              </div>

              <div class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3"><p class="text-xs leading-5 text-slate-600"><span class="font-semibold text-slate-800">Garis abu-abu:</span> batas luar KIPAS. <span class="ml-1 font-semibold text-red-600">Garis merah putus-putus:</span> panduan area aman. Panduan tidak masuk ke PNG. <span class="ml-1 font-semibold">DEPAN di atas, BELAKANG di bawah.</span></p></div>

              <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <button class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium" @click="drawCanvas(true)"><ImageIcon class="h-4 w-4" /> Refresh Preview</button>
                <button class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium disabled:opacity-40" :disabled="!hasBoth" @click="downloadDesign"><Download class="h-4 w-4" /> Unduh PNG</button>
                <button class="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium" @click="goBack"><ArrowLeft class="h-4 w-4" /> Kembali</button>
              </div>
            </section>
          </main>

          <aside class="space-y-4">
            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">Informasi Pesanan</h2>
              <dl class="mt-4 space-y-3 text-sm">
                <div><dt class="text-xs text-slate-500">Nomor Pesanan</dt><dd class="mt-1 font-semibold">{{ order.order_number }}</dd></div>
                <div><dt class="text-xs text-slate-500">Pelanggan</dt><dd class="mt-1 font-medium">{{ order.customer_name || '-' }}</dd></div>
                <div><dt class="text-xs text-slate-500">Marketplace</dt><dd class="mt-1 font-medium">{{ marketplaceName }}</dd></div>
                <div><dt class="text-xs text-slate-500">Produk</dt><dd class="mt-1 font-medium">{{ productName }}</dd></div>
                <div><dt class="text-xs text-slate-500">SKU</dt><dd class="mt-1 font-medium">{{ productSku }}</dd></div>
                <div><dt class="text-xs text-slate-500">Kategori</dt><dd class="mt-1 font-medium">{{ categoryName }}</dd></div>
                <div><dt class="text-xs text-slate-500">Total Order</dt><dd class="mt-1 text-lg font-bold">{{ totalQty }} PCS</dd></div>
              </dl>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">Simpan Desain {{ activeGroup.design_number }}</h2>
              <p class="mt-2 text-sm leading-5 text-slate-500">DEPAN + BELAKANG disimpan sebagai satu file PNG.</p>
              <button class="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold disabled:opacity-40" :disabled="!hasBoth" @click="downloadDesign"><Download class="h-4 w-4" /> Unduh Desain PNG</button>
              <button class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40" :disabled="!hasBoth || saving || isFinalized" @click="saveDesign"><Save class="h-4 w-4" /> {{ saving ? 'Menyimpan...' : 'Simpan Desain' }}</button>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 class="font-semibold">Finalisasi Semua Desain</h2>
              <div class="mt-4 space-y-3 rounded-xl bg-slate-50 p-3 text-sm">
                <div class="flex justify-between"><span class="text-slate-500">Alokasi PCS</span><strong>{{ assignedQty }} / {{ totalQty }}</strong></div>
                <div class="flex justify-between"><span class="text-slate-500">PCS tersimpan</span><strong>{{ savedQty }} / {{ totalQty }}</strong></div>
                <div class="flex justify-between"><span class="text-slate-500">Jumlah kelompok</span><strong>{{ groups.length }}</strong></div>
              </div>
              <button class="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white disabled:bg-slate-300" :disabled="!canFinalize" @click="finalizeDesign">
                <Lock v-if="isFinalized" class="h-4 w-4" /><CheckCheck v-else class="h-4 w-4" />
                {{ finalizing ? 'Memfinalisasi...' : isFinalized ? 'Desain Sudah Selesai' : 'Selesaikan Desain' }}
              </button>
            </section>
          </aside>
        </div>
      </template>
    </template>

    <div v-else-if="!loading && errorMessage" class="rounded-2xl border border-red-200 bg-red-50 p-6"><p class="font-semibold text-red-800">Studio Kipas tidak dapat dibuka</p><p class="mt-1 text-sm text-red-700">{{ errorMessage }}</p><button class="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white" @click="loadOrder">Coba Lagi</button></div>
  </div>
</template>
