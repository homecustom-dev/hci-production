<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Factory,
  Package,
  Palette,
  Search,
} from 'lucide-vue-next'
import api from '@/services/api'
import type { EcommerceOrder, ProductItem, ProductCategory } from './types'

defineProps<{
  order: EcommerceOrder
  isCancelled: boolean
}>()

const emit = defineEmits<{
  (e: 'reload'): void
}>()

const router = useRouter()
const relinkingItemId = ref<number | null>(null)

const formatCurrency = (value: string | number | null | undefined) => {
  const number = Number(value ?? 0)
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(number)
}

const formatStatus = (value: string | null | undefined) => {
  if (!value) return '-'
  const statuses: Record<string, string> = {
    menunggu_desain: 'Menunggu Desain',
    proses_desain: 'Proses Desain',
    selesai_desain: 'Selesai Desain',
    menunggu_produksi: 'Menunggu Produksi',
    proses_produksi: 'Proses Produksi',
    selesai: 'Selesai',
    belum_dikirim: 'Belum Dikirim',
    sudah_dikirim: 'Sudah Dikirim',
    belum_produksi: 'Belum Produksi',
    dibatalkan: 'Dibatalkan',
    cancelled: 'Dibatalkan',
    canceled: 'Dibatalkan',
  }
  return statuses[value] ?? value.replaceAll('_', ' ')
}

const getDesignStatusClass = (status: string) => {
  switch (status) {
    case 'menunggu_desain': return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'proses_desain': return 'bg-blue-50 text-blue-700 border-blue-200'
    case 'selesai':
    case 'selesai_desain': return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'dibatalkan':
    case 'cancelled':
    case 'canceled': return 'bg-red-50 text-red-700 border-red-200'
    default: return 'bg-slate-50 text-slate-600 border-slate-200'
  }
}

const getProductionStatusClass = (status: string) => {
  switch (status) {
    case 'belum_produksi':
    case 'menunggu_produksi': return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'proses_produksi': return 'bg-blue-50 text-blue-700 border-blue-200'
    case 'selesai': return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'dibatalkan':
    case 'cancelled':
    case 'canceled': return 'bg-red-50 text-red-700 border-red-200'
    default: return 'bg-slate-50 text-slate-600 border-slate-200'
  }
}

const getProductName = (item: ProductItem) => item.product?.name || item.product?.product_name || item.product_name || '-'
const getProductSku = (item: ProductItem) => item.product?.sku || item.product_sku || ''
const getCategory = (item: ProductItem): ProductCategory | null => item.category || item.product?.category || null
const getCategoryName = (item: ProductItem) => getCategory(item)?.name || 'Kategori belum ditentukan'
const getCategoryCode = (item: ProductItem) => (getCategory(item)?.code || '').trim().toUpperCase()

const normalizeCategoryCode = (code: string) => code.trim().toUpperCase().replaceAll('-', '_').replaceAll(' ', '_')

const getDesignRoute = (item: ProductItem) => {
  const categoryCode = normalizeCategoryCode(getCategoryCode(item))

  if (categoryCode === 'PIN' || categoryCode === 'PINS' || categoryCode === 'PIN_CUSTOM') {
    return `/design/pin/${item.ecommerce_order_id}?item=${item.id}`
  }
  if (categoryCode === 'KIPAS' || categoryCode === 'KIPAS_KERANG') {
    return `/design/kipas/${item.ecommerce_order_id}?item=${item.id}`
  }
  if (categoryCode === 'GANCI' || categoryCode === 'GANTUNGAN_KUNCI' || categoryCode === 'GANTUNGAN_KUNCI_CUSTOM') {
    return `/design/ganci/${item.ecommerce_order_id}?item=${item.id}`
  }
  return ''
}

const canDesign = (item: ProductItem, isCancelled: boolean) => !isCancelled && Boolean(getDesignRoute(item))

const getDesignButtonLabel = (item: ProductItem) => {
  switch (item.design_status) {
    case 'menunggu_desain': return 'Mulai Design'
    case 'proses_desain': return 'Lanjut Design'
    case 'selesai':
    case 'selesai_desain': return 'Edit Design'
    default: return 'Mulai Design'
  }
}

const openDesign = (item: ProductItem) => {
  const routePath = getDesignRoute(item)
  if (routePath) router.push(routePath)
}

const relinkProduct = async (item: ProductItem) => {
  if (relinkingItemId.value) return
  relinkingItemId.value = item.id

  try {
    const response = await api.post(`/ecommerce/orders/${item.ecommerce_order_id}/items/${item.id}/relink-product`)
    if (!response.data?.success) {
      throw new Error(response.data?.message || 'Master Produk tidak berhasil dihubungkan.')
    }
    emit('reload')
  } catch (error: any) {
    console.error('[RELINK MASTER PRODUCT ERROR]', error?.response?.data || error)
    if (error?.response?.status === 404) {
      alert(`Master Produk tidak ditemukan.\n\nNama Produk:\n${item.product_name}\n\nSKU:\n${item.product_sku || '-'}`)
    } else {
      alert(error?.response?.data?.message || error?.message || 'Gagal menghubungkan Master Produk.')
    }
  } finally {
    relinkingItemId.value = null
  }
}

</script>

<template>
  <div class="rounded-2xl border border-slate-200 bg-white">
    <div class="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
      <div>
        <div class="flex items-center gap-2">
          <Package class="h-5 w-5 text-slate-700" />
          <h2 class="text-lg font-bold text-slate-900">Item Pesanan</h2>
        </div>
        <p class="mt-1 text-sm text-slate-500">Setiap produk memiliki proses desain dan produksi masing-masing.</p>
      </div>
      <div class="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
        {{ order.items?.length ?? 0 }} Item
      </div>
    </div>

    <div v-if="!order.items || order.items.length === 0" class="p-10 text-center">
      <Package class="mx-auto h-10 w-10 text-slate-300" />
      <p class="mt-3 font-semibold text-slate-700">Belum ada item produk</p>
      <p class="mt-1 text-sm text-slate-500">Data item belum tersimpan pada pesanan ini.</p>
    </div>

    <div v-else class="divide-y divide-slate-200">
      <div v-for="item in order.items" :key="item.id" class="p-5 transition hover:bg-slate-50/50">
        <div class="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div class="min-w-0 flex-1">
            <div class="flex items-start gap-4">
              <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Package class="h-6 w-6" />
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-base font-bold text-slate-900">{{ getProductName(item) }}</h3>
                  <span v-if="getProductSku(item)" class="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                    SKU: {{ getProductSku(item) }}
                  </span>
                </div>

                <div class="mt-2 flex flex-wrap items-center gap-2">
                  <span class="rounded-full border px-2.5 py-1 text-xs font-medium" :class="getCategory(item) ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'">
                    {{ getCategoryName(item) }}
                  </span>

                  <span v-if="getCategoryCode(item)" class="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {{ getCategoryCode(item) }}
                  </span>

                  <span class="rounded-full border px-2.5 py-1 text-xs font-semibold" :class="isCancelled ? 'bg-red-50 text-red-700 border-red-200' : getDesignStatusClass(item.design_status)">
                    <Palette class="mr-1 inline h-3.5 w-3.5" />
                    Desain: {{ isCancelled ? 'Dibatalkan' : formatStatus(item.design_status) }}
                  </span>

                  <span class="rounded-full border px-2.5 py-1 text-xs font-semibold" :class="isCancelled ? 'bg-red-50 text-red-700 border-red-200' : getProductionStatusClass(item.production_status)">
                    <Factory class="mr-1 inline h-3.5 w-3.5" />
                    Produksi: {{ isCancelled ? 'Dibatalkan' : formatStatus(item.production_status) }}
                  </span>
                </div>

                <div v-if="item.product" class="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                    <div>
                      <span class="text-emerald-600">Master Produk</span>
                      <p class="mt-0.5 font-semibold text-emerald-900">{{ item.product.name || item.product.product_name || '-' }}</p>
                    </div>
                    <div>
                      <span class="text-emerald-600">SKU</span>
                      <p class="mt-0.5 font-semibold text-emerald-900">{{ item.product.sku || item.product_sku || '-' }}</p>
                    </div>
                    <div>
                      <span class="text-emerald-600">Kategori</span>
                      <p class="mt-0.5 font-semibold text-emerald-900">{{ item.category?.name || item.product.category?.name || '-' }}</p>
                    </div>
                    <div class="flex items-center gap-1.5 text-emerald-700">
                      <CheckCircle2 class="h-4 w-4" />
                      <span class="font-semibold">Terhubung</span>
                    </div>
                  </div>
                </div>

                <div v-else class="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div class="flex items-center gap-2">
                        <Search class="h-4 w-4 text-amber-600" />
                        <p class="text-xs font-semibold text-amber-800">Master Produk belum terhubung</p>
                      </div>
                      <p class="mt-1 text-xs leading-5 text-amber-700">Produk ini sudah masuk ke order, tetapi belum terhubung dengan Master Produk.</p>
                    </div>

                    <button
                      v-if="!isCancelled"
                      type="button"
                      :disabled="relinkingItemId === item.id"
                      class="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                      @click="relinkProduct(item)"
                    >
                      <Search v-if="relinkingItemId !== item.id" class="h-4 w-4" />
                      <span v-else class="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                      {{ relinkingItemId === item.id ? 'Mencari Master Produk...' : 'Cari Master Produk' }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="mt-5 grid gap-3 sm:grid-cols-3">
              <div class="rounded-xl bg-slate-50 p-3">
                <p class="text-xs text-slate-500">Jumlah</p>
                <p class="mt-1 font-bold text-slate-900">{{ item.qty }} pcs</p>
              </div>
              <div class="rounded-xl bg-slate-50 p-3">
                <p class="text-xs text-slate-500">Harga</p>
                <p class="mt-1 font-bold text-slate-900">{{ formatCurrency(item.price) }}</p>
              </div>
              <div class="rounded-xl bg-slate-50 p-3">
                <p class="text-xs text-slate-500">Total</p>
                <p class="mt-1 font-bold text-slate-900">{{ formatCurrency(item.total_price) }}</p>
              </div>
            </div>

            <div v-if="item.notes" class="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p class="text-xs font-semibold text-amber-800">Catatan</p>
              <p class="mt-1 whitespace-pre-line text-sm text-amber-700">{{ item.notes }}</p>
            </div>
          </div>

          <div v-if="!isCancelled" class="flex shrink-0 flex-col gap-2 xl:w-52">
            <button
              v-if="canDesign(item, isCancelled)"
              type="button"
              class="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
              @click="openDesign(item)"
            >
              <Palette class="h-4 w-4" />
              {{ getDesignButtonLabel(item) }}
            </button>

            <div v-else class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center">
              <AlertCircle class="mx-auto h-5 w-5 text-amber-600" />
              <p class="mt-1 text-xs font-semibold text-amber-800">Kategori belum ditentukan</p>
              <p class="mt-1 text-[11px] leading-4 text-amber-700">Hubungkan produk dengan Master Produk terlebih dahulu.</p>
            </div>

            <button type="button" class="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              <ExternalLink class="h-4 w-4" />
              Detail Item
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
