<script setup lang="ts">
import { MapPin, User } from 'lucide-vue-next'
import type { EcommerceOrder } from './types'

defineProps<{ order: EcommerceOrder }>()
</script>

<template>
  <div class="rounded-2xl border border-slate-200 bg-white p-4">
    <div class="flex items-center gap-3">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100">
        <User class="h-4 w-4 text-slate-700" />
      </div>
      <div class="min-w-0">
        <p class="text-xs font-medium text-slate-500">Pelanggan</p>
        <p class="truncate font-semibold text-slate-900">{{ order.customer_name || '-' }}</p>
      </div>
    </div>

    <div class="mt-4 space-y-2 text-xs">
      <p class="text-slate-600">
        <span class="font-medium text-slate-800">Telepon:</span>
        {{ order.customer_phone || '-' }}
      </p>
      <div class="flex gap-2 text-slate-600">
        <MapPin class="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span class="leading-5">{{ order.customer_address || '-' }}</span>
      </div>
    </div>
  </div>
</template>
