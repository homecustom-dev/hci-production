<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import type { EcommerceOrder } from './types'

defineProps<{
  order: EcommerceOrder | null
  loading?: boolean
}>()

defineEmits<{
  (e: 'back'): void
}>()

const formatMarketplace = (value: string | null | undefined) => {
  if (!value) return '-'

  const marketplaces: Record<string, string> = {
    shopee: 'Shopee',
    tiktok_shop: 'TikTok Shop',
    tokopedia: 'Tokopedia',
    lazada: 'Lazada',
  }

  return marketplaces[value] ?? value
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

const getOrderStatusClass = (status: string) => {
  switch (status) {
    case 'dibatalkan':
    case 'cancelled':
    case 'canceled':
      return 'border-red-200 bg-red-50 text-red-700'

    case 'selesai':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700'

    case 'proses_produksi':
      return 'border-blue-200 bg-blue-50 text-blue-700'

    case 'menunggu_produksi':
      return 'border-purple-200 bg-purple-50 text-purple-700'

    case 'proses_desain':
      return 'border-blue-200 bg-blue-50 text-blue-700'

    case 'menunggu_desain':
      return 'border-amber-200 bg-amber-50 text-amber-700'

    default:
      return 'border-slate-200 bg-slate-50 text-slate-700'
  }
}
</script>

<template>
  <div
    class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:flex-row md:items-center md:justify-between"
  >
    <!-- LEFT -->
    <div class="flex items-center gap-4">
      <button
        type="button"
        class="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
        @click="$emit('back')"
      >
        <ArrowLeft class="h-5 w-5" />
      </button>

      <div>
        <p class="text-sm text-slate-500">
          Detail Order Produksi
        </p>

        <h1 class="mt-1 text-2xl font-bold text-slate-900">
          {{ order?.order_number ?? 'Memuat...' }}
        </h1>
      </div>
    </div>

    <!-- RIGHT -->
    <div
      v-if="order"
      class="flex flex-wrap items-center gap-2"
    >
      <!-- MARKETPLACE -->
      <span
        class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
      >
        {{ formatMarketplace(order.marketplace) }}
      </span>

      <!-- CURRENT ORDER STATUS -->
      <span
        class="rounded-full border px-3 py-1.5 text-xs font-semibold"
        :class="getOrderStatusClass(order.order_status)"
      >
        {{ formatStatus(order.order_status) }}
      </span>
    </div>
  </div>
</template>