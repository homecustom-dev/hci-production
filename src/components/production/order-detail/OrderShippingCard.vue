<script setup lang="ts">
import { Truck } from 'lucide-vue-next'
import type { EcommerceOrder } from './types'

defineProps<{
  order: EcommerceOrder
  isCancelled: boolean
}>()

const getResiPdfUrl = (order: EcommerceOrder) => {
  if (order.resi_pdf_url) return order.resi_pdf_url
  if (order.resi_pdf_path) {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'
    const baseUrl = apiUrl.replace(/\/api\/?$/, '')
    return `${baseUrl}/storage/${order.resi_pdf_path}`
  }
  return ''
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

const getStatusClass = (status: string) => {
  if (['dibatalkan', 'cancelled', 'canceled'].includes(status)) {
    return 'border-red-200 bg-red-50 text-red-700'
  }
  if (status === 'selesai') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (status === 'proses_produksi') return 'border-blue-200 bg-blue-50 text-blue-700'
  return 'border-slate-200 bg-slate-50 text-slate-700'
}
</script>

<template>
  <div class="rounded-2xl border border-slate-200 bg-white p-4">
    <div class="flex items-center gap-3">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100">
        <Truck class="h-4 w-4 text-slate-700" />
      </div>
      <div class="min-w-0">
        <p class="text-xs font-medium text-slate-500">Pengiriman</p>
        <p class="truncate font-semibold text-slate-900">{{ order.courier || 'Belum ditentukan' }}</p>
      </div>
    </div>

    <div class="mt-4 space-y-2 text-xs">
      <p class="text-slate-600">
        <span class="font-medium text-slate-800">Resi:</span>
        {{ order.resi || 'Belum ada resi' }}
      </p>
      <p class="text-slate-600">
        <span class="font-medium text-slate-800">Status:</span>
        <span class="ml-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold" :class="getStatusClass(order.production_status)">
          {{ formatStatus(order.production_status) }}
        </span>
      </p>
    </div>

    <div v-if="getResiPdfUrl(order)" class="mt-4 border-t border-slate-100 pt-3">
      <div class="flex items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-semibold text-slate-700">Resi / Shipping Label</p>
          <p v-if="order.resi_pdf_page" class="mt-1 text-[10px] text-slate-500">
            Halaman PDF: {{ order.resi_pdf_page }}
          </p>
        </div>

        <a
          v-if="!isCancelled"
          :href="getResiPdfUrl(order)"
          target="_blank"
          rel="noopener noreferrer"
          class="shrink-0 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
        >
          Lihat / Cetak Resi →
        </a>
      </div>
    </div>
  </div>
</template>
