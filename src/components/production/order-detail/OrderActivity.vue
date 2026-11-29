<script setup lang="ts">
import {
  CheckCircle2,
  CircleDot,
  Clock3,
  UserCheck,
  XCircle,
} from 'lucide-vue-next'
import type { OrderHistory } from './types'

defineProps<{
  histories: OrderHistory[]
  loading: boolean
  error: string
}>()

defineEmits<{
  (e: 'reload'): void
}>()

const formatStatus = (value: string | null | undefined) => {
  if (!value) return '-'

  const statuses: Record<string, string> = {
    customer_membatalkan: 'Customer membatalkan',
    tidak_dibayar: 'Tidak dibayar',
    salah_order: 'Salah order',
    stok_tidak_tersedia: 'Stok tidak tersedia',
    marketplace_membatalkan: 'Marketplace membatalkan',
    duplikat_order: 'Duplikat order',
    lainnya: 'Lainnya',
    dibatalkan: 'Dibatalkan',
    selesai: 'Selesai',
  }

  return statuses[value] ?? value.replaceAll('_', ' ')
}

const formatHistoryActivity = (history: OrderHistory) => {
  if (history.activityType?.name) {
    return history.activityType.name
  }

  const labels: Record<string, string> = {
    order_created: 'Order dibuat',
    order_imported: 'Order diimport',
    design_started: 'Desain dimulai',
    design_completed: 'Desain selesai',
    design_status_changed: 'Status desain berubah',
    production_started: 'Produksi dimulai',
    production_completed: 'Produksi selesai',
    production_status_changed: 'Status produksi berubah',
    order_cancelled: 'Order dibatalkan',
  }

  return labels[history.activity] ?? formatStatus(history.new_status)
}

const getHistoryIcon = (history: OrderHistory) => {
  const activity =
    history.activityType?.activity ?? history.activity ?? ''

  if (
    activity === 'order_cancelled' ||
    history.new_status === 'dibatalkan'
  ) {
    return XCircle
  }

  if (
    activity.includes('completed') ||
    history.new_status === 'selesai'
  ) {
    return CheckCircle2
  }

  if (activity.includes('started')) {
    return Clock3
  }

  return CircleDot
}

const getHistoryIconClass = (history: OrderHistory) => {
  const activity =
    history.activityType?.activity ?? history.activity ?? ''

  if (
    activity === 'order_cancelled' ||
    history.new_status === 'dibatalkan'
  ) {
    return 'text-red-500'
  }

  if (
    activity.includes('completed') ||
    history.new_status === 'selesai'
  ) {
    return 'text-emerald-500'
  }

  if (activity.includes('started')) {
    return 'text-blue-500'
  }

  if (activity.includes('imported')) {
    return 'text-violet-500'
  }

  return 'text-slate-400'
}

const formatHistoryDate = (value: string) => {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
</script>

<template>
  <div class="rounded-xl border border-slate-200 bg-white">

    <!-- HEADER -->
    <div
      class="flex items-center justify-between border-b border-slate-200 px-4 py-3"
    >
      <div>
        <p class="text-sm font-semibold text-slate-900">
          Aktivitas
        </p>

        <p class="text-[11px] text-slate-500">
          Riwayat proses pesanan
        </p>
      </div>

      <span
        class="text-xs font-semibold text-slate-500"
      >
        {{ histories.length }}
      </span>
    </div>

    <!-- LOADING -->
    <div
      v-if="loading"
      class="flex min-h-[120px] items-center justify-center"
    >
      <div class="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-slate-600"></div>
    </div>

    <!-- ERROR -->
    <div
      v-else-if="error"
      class="px-4 py-5"
    >
      <div class="flex items-start gap-2.5">
        <XCircle class="mt-0.5 h-4 w-4 shrink-0 text-red-500" />

        <div>
          <p class="text-xs font-semibold text-red-600">
            Gagal memuat aktivitas
          </p>

          <p class="mt-1 text-[11px] leading-4 text-slate-500">
            {{ error }}
          </p>

          <button
            type="button"
            class="mt-2 text-[11px] font-semibold text-red-600 hover:underline"
            @click="$emit('reload')"
          >
            Coba lagi
          </button>
        </div>
      </div>
    </div>

    <!-- EMPTY -->
    <div
      v-else-if="histories.length === 0"
      class="flex min-h-[120px] flex-col items-center justify-center px-4 text-center"
    >
      <CircleDot class="h-5 w-5 text-slate-300" />

      <p class="mt-2 text-xs font-medium text-slate-500">
        Belum ada aktivitas
      </p>

      <p class="mt-1 text-[11px] text-slate-400">
        Riwayat proses pesanan akan muncul di sini.
      </p>
    </div>

    <!-- LIST -->
    <div
      v-else
      class="max-h-[560px] divide-y divide-slate-100 overflow-y-auto"
    >
      <div
        v-for="history in histories"
        :key="history.id"
        class="px-4 py-3.5"
      >

        <!-- MAIN -->
        <div class="flex items-start gap-3">

          <!-- ICON -->
          <component
            :is="getHistoryIcon(history)"
            :class="[
              'mt-0.5 h-4 w-4 shrink-0',
              getHistoryIconClass(history),
            ]"
          />

          <!-- CONTENT -->
          <div class="min-w-0 flex-1">

            <!-- TITLE + DATE -->
            <div
              class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1"
            >
              <p class="text-xs font-semibold text-slate-800">
                {{ formatHistoryActivity(history) }}
              </p>

              <span class="text-[10px] text-slate-400">
                {{ formatHistoryDate(history.created_at) }}
              </span>
            </div>

            <!-- USER -->
            <div
              v-if="history.user?.name"
              class="mt-1 flex items-center gap-1"
            >
              <UserCheck class="h-3 w-3 text-slate-300" />

              <span class="text-[10px] text-slate-500">
                {{ history.user.name }}
              </span>
            </div>

            <!-- DESCRIPTION -->
            <p
              v-if="history.description"
              class="mt-2 text-[11px] leading-4 text-slate-500"
            >
              {{ history.description }}
            </p>

            <!-- PRODUCT -->
            <p
              v-if="history.item?.product_name"
              class="mt-1 text-[10px] text-slate-400"
            >
              {{ history.item.product_name }}
            </p>

            <!-- CANCEL -->
            <div
              v-if="history.cancel_reason"
              class="mt-2 border-l-2 border-red-200 pl-2.5"
            >
              <p class="text-[10px] leading-4 text-red-600">
                <span class="font-semibold">
                  Alasan:
                </span>
                {{ formatStatus(history.cancel_reason) }}
              </p>

              <p
                v-if="history.cancel_note"
                class="mt-1 whitespace-pre-line text-[10px] leading-4 text-red-500"
              >
                {{ history.cancel_note }}
              </p>
            </div>

          </div>
        </div>
      </div>
    </div>

  </div>
</template>