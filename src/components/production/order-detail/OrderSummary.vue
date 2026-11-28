<script setup lang="ts">
import type { EcommerceOrder } from './types'

defineProps<{ order: EcommerceOrder }>()

const formatCurrency = (value: string | number | null | undefined) => {
  const number = Number(value ?? 0)
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(number)
}
</script>

<template>
  <div v-if="order.items && order.items.length > 0" class="flex justify-end">
    <div class="w-full rounded-2xl border border-slate-200 bg-white p-5 md:w-96">
      <div class="flex items-center justify-between">
        <span class="text-sm text-slate-500">Total Item</span>
        <span class="font-semibold text-slate-900">{{ order.items.length }}</span>
      </div>

      <div class="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
        <span class="font-semibold text-slate-900">Total Pesanan</span>
        <span class="text-xl font-bold text-slate-900">
          {{ formatCurrency(order.items.reduce((total, item) => total + Number(item.total_price || 0), 0)) }}
        </span>
      </div>
    </div>
  </div>
</template>
