<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'

type Ratio = 'original' | '1:1' | '4:3' | '16:9'
const input = ref<HTMLInputElement | null>(null)
const src = ref('')
const name = ref('gambar')
const img = ref<HTMLImageElement | null>(null)
const ratio = ref<Ratio>('original')
const blur = ref(24)
const scale = ref(82)
const dim = ref(0)
const bgZoom = ref(120)
const bgBrightness = ref(100)
const bgSaturation = ref(100)
const format = ref<'image/jpeg' | 'image/png'>('image/jpeg')
const error = ref('')
const busy = ref(false)
const hasImage = computed(() => !!src.value)

const previewStyle = computed(() => {
  const aspect =
    ratio.value === 'original' && img.value
      ? `${img.value.naturalWidth} / ${img.value.naturalHeight}`
      : ratio.value.replace(':', ' / ')

  return {
    width: '100%',
    maxWidth: ratio.value === '1:1' ? '560px' : '100%',
    aspectRatio: aspect,
    flex: 'none',
  }
})

function chooseFile() { input.value?.click() }
function onFile(event: Event) {
  const el = event.target as HTMLInputElement
  const file = el.files?.[0]
  error.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    error.value = 'Pilih file JPG, PNG, atau WebP.'
    el.value = ''
    return
  }
  if (src.value) URL.revokeObjectURL(src.value)
  src.value = URL.createObjectURL(file)
  name.value = file.name.replace(/\.[^.]+$/, '') || 'gambar'
  el.value = ''
}
function clearImage() {
  if (src.value) URL.revokeObjectURL(src.value)
  src.value = ''
  img.value = null
}
function dimensions(image: HTMLImageElement) {
  const w = image.naturalWidth, h = image.naturalHeight
  if (ratio.value === 'original') return { w, h }
  const [rw, rh] = ratio.value.split(':').map(Number)
  const r = rw / rh
  return w / h > r ? { w: Math.round(h * r), h } : { w, h: Math.round(w / r) }
}
function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number, zoom = 1) {
  const s = Math.max(w / image.naturalWidth, h / image.naturalHeight) * zoom
  const dw = image.naturalWidth * s, dh = image.naturalHeight * s
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
}
function download() {
  const image = img.value
  if (!image?.naturalWidth) { error.value = 'Gambar belum siap diproses.'; return }
  busy.value = true
  error.value = ''
  try {
    const { w, h } = dimensions(image)
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.')
    ctx.save()
    ctx.filter = `blur(${blur.value}px) brightness(${bgBrightness.value}%) saturate(${bgSaturation.value}%)`
    cover(ctx, image, -blur.value * 2, -blur.value * 2, w + blur.value * 4, h + blur.value * 4, bgZoom.value / 100)
    ctx.restore()
    if (dim.value) {
      ctx.fillStyle = `rgba(0,0,0,${dim.value / 100})`
      ctx.fillRect(0, 0, w, h)
    }
    const s = Math.min(w / image.naturalWidth, h / image.naturalHeight) * scale.value / 100
    const dw = image.naturalWidth * s, dh = image.naturalHeight * s
    ctx.filter = 'none'
    ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh)
    const url = canvas.toDataURL(format.value, format.value === 'image/jpeg' ? 0.94 : undefined)
    const a = document.createElement('a')
    a.href = url
    a.download = `${name.value}-blur.${format.value === 'image/png' ? 'png' : 'jpg'}`
    a.click()
  } catch (e) { error.value = e instanceof Error ? e.message : 'Gagal memproses gambar.' }
  finally { busy.value = false }
}
onBeforeUnmount(() => { if (src.value) URL.revokeObjectURL(src.value) })
</script>

<template>
  <main class="min-h-full bg-slate-50 p-4 sm:p-6">
    <div class="mx-auto max-w-7xl space-y-6">
      <header class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p class="mb-1 text-sm font-semibold text-indigo-600">Tools / Pengolahan Gambar</p>
          <h1 class="text-2xl font-bold text-slate-900">Blur Background</h1>
          <p class="mt-1 text-sm text-slate-500">Buat sisi luar gambar menjadi blur, sementara gambar utama tetap tajam.</p>
        </div>
        <div class="flex gap-2">
          <button v-if="hasImage" class="rounded-xl border bg-white px-4 py-2.5 text-sm font-semibold text-slate-700" @click="clearImage">Ganti gambar</button>
          <button :disabled="!hasImage || busy" class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40" @click="download">{{ busy ? 'Memproses...' : 'Unduh hasil' }}</button>
        </div>
      </header>

      <div class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div class="border-b border-slate-100 px-4 py-3">
            <h2 class="text-sm font-semibold text-slate-800">Preview gambar</h2>
            <p class="text-xs text-slate-500">Pratinjau hasil blur secara langsung.</p>
          </div>
          <div v-if="!hasImage" class="flex min-h-[430px] flex-col items-center justify-center p-8 text-center">
            <div class="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-indigo-50 text-4xl text-indigo-600">＋</div>
            <h3 class="text-lg font-semibold text-slate-800">Upload gambar terlebih dahulu</h3>
            <p class="mt-2 max-w-sm text-sm text-slate-500">Pilih foto atau desain dari komputer. Gambar diproses langsung di browser dan tidak dikirim ke server.</p>
            <button class="mt-5 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white" @click="chooseFile">Pilih gambar</button>
            <p class="mt-3 text-xs text-slate-400">JPG, PNG, atau WebP</p>
          </div>
          <div v-else class="bg-slate-100 p-3 sm:p-6">
            <div class="mx-auto flex min-h-[360px] max-w-4xl items-center justify-center overflow-hidden rounded-xl">
              <div
                class="relative mx-auto overflow-hidden"
                :style="previewStyle"
              >
                <img :src="src" alt="Background blur" class="absolute inset-0 h-full w-full object-cover" :style="{ transform: `scale(${bgZoom / 100})`, filter: `blur(${blur}px) brightness(${bgBrightness}%) saturate(${bgSaturation}%)` }">
                <div class="absolute inset-0 bg-black" :style="{ opacity: dim / 100 }"></div>
                <img :src="src" alt="Gambar utama" class="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 object-contain" :style="{ width: `${scale}%`, height: `${scale}%` }" @load="img = $event.target as HTMLImageElement">
              </div>
            </div>
            <p class="mt-3 text-center text-xs text-slate-500">Gambar utama tetap tajam, area di belakangnya dibuat blur.</p>
          </div>
          <input ref="input" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" @change="onFile">
        </section>

        <aside class="space-y-4 xl:sticky xl:top-6 xl:max-h-[calc(100vh-3rem)] xl:self-start xl:overflow-y-auto xl:pr-1">
          <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 class="font-semibold text-slate-900">Pengaturan</h2>
            <div class="mt-5 space-y-5">
              <div>
                <label class="mb-2 block text-sm font-medium text-slate-700">Rasio gambar</label>
                <div class="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
                  <button v-for="r in (['original','1:1','4:3','16:9'] as Ratio[])" :key="r" class="rounded-lg px-2 py-2 text-xs font-semibold" :class="ratio === r ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'" @click="ratio = r">{{ r === 'original' ? 'Asli' : r }}</button>
                </div>
              </div>
              <div>
                <div class="mb-2 flex justify-between"><label class="text-sm font-medium text-slate-700">Intensitas blur</label><span class="text-xs font-semibold text-indigo-600">{{ blur }} px</span></div>
                <input v-model.number="blur" type="range" min="0" max="60" class="w-full accent-indigo-600">
              </div>
              <div>
                <div class="mb-2 flex justify-between"><label class="text-sm font-medium text-slate-700">Ukuran gambar utama</label><span class="text-xs font-semibold text-indigo-600">{{ scale }}%</span></div>
                <input v-model.number="scale" type="range" min="45" max="100" class="w-full accent-indigo-600">
              </div>
              <div>
                <div class="mb-2 flex justify-between"><label class="text-sm font-medium text-slate-700">Gelapkan background</label><span class="text-xs font-semibold text-indigo-600">{{ dim }}%</span></div>
                <input v-model.number="dim" type="range" min="0" max="50" class="w-full accent-indigo-600">
              </div>
              <div>
                <div class="mb-2 flex justify-between"><label class="text-sm font-medium text-slate-700">Zoom background</label><span class="text-xs font-semibold text-indigo-600">{{ bgZoom }}%</span></div>
                <input v-model.number="bgZoom" type="range" min="100" max="180" class="w-full accent-indigo-600">
              </div>
              <div>
                <div class="mb-2 flex justify-between"><label class="text-sm font-medium text-slate-700">Kecerahan background</label><span class="text-xs font-semibold text-indigo-600">{{ bgBrightness }}%</span></div>
                <input v-model.number="bgBrightness" type="range" min="50" max="150" class="w-full accent-indigo-600">
              </div>
              <div>
                <div class="mb-2 flex justify-between"><label class="text-sm font-medium text-slate-700">Saturasi background</label><span class="text-xs font-semibold text-indigo-600">{{ bgSaturation }}%</span></div>
                <input v-model.number="bgSaturation" type="range" min="0" max="200" class="w-full accent-indigo-600">
              </div>
              <button
                type="button"
                class="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                @click="blur = 24; scale = 82; dim = 0; bgZoom = 120; bgBrightness = 100; bgSaturation = 100"
              >
                Reset pengaturan
              </button>
              <div>
                <label class="mb-2 block text-sm font-medium text-slate-700">Format unduhan</label>
                <div class="grid grid-cols-2 gap-2">
                  <button class="rounded-xl border px-3 py-2.5 text-sm font-semibold" :class="format === 'image/jpeg' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'" @click="format = 'image/jpeg'">JPG</button>
                  <button class="rounded-xl border px-3 py-2.5 text-sm font-semibold" :class="format === 'image/png' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'" @click="format = 'image/png'">PNG</button>
                </div>
              </div>
            </div>
            <p v-if="error" class="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{{ error }}</p>
            <button :disabled="!hasImage || busy" class="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40" @click="download">{{ busy ? 'Memproses...' : 'Unduh gambar' }}</button>
          </section>
          <div class="rounded-2xl border border-indigo-100 bg-indigo-50 p-4">
            <p class="text-sm font-semibold text-indigo-950">Privasi gambar</p>
            <p class="mt-1 text-xs leading-5 text-indigo-800">Gambar diproses di browser perangkat ini. File asli tidak dikirim atau disimpan ke database HCI.</p>
          </div>
        </aside>
      </div>
    </div>
  </main>
</template>
