<script setup lang="ts">
import { Store } from 'lucide-vue-next'
import type { EcommerceOrder } from './types'

defineProps<{ order: EcommerceOrder }>()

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

const formatDate = (value: string | null | undefined) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
</script>

<template>
  <div class="rounded-2xl border border-slate-200 bg-white p-4">
    <div class="flex items-center gap-3">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100">
        <Store class="h-4 w-4 text-slate-700" />
      </div>
      <div class="min-w-0">
        <p class="text-xs font-medium text-slate-500">Toko / Marketplace</p>
        <p class="truncate font-semibold text-slate-900">{{ order.store_name || '-' }}</p>
      </div>
    </div>

    <div class="mt-4 space-y-2 text-xs">
      <p class="text-slate-600">
        <span class="font-medium text-slate-800">Marketplace:</span>
        {{ formatMarketplace(order.marketplace) }}
      </p>
      <p class="text-slate-600">
        <span class="font-medium text-slate-800">Tanggal Order:</span>
        {{ formatDate(order.ordered_at) }}
      </p>
    </div>
  </div>
</template>
