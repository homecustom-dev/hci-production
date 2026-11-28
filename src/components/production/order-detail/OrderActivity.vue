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
  // Prioritaskan master activity type dari backend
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
    return 'bg-red-50 text-red-600'
  }

  if (
    activity.includes('completed') ||
    history.new_status === 'selesai'
  ) {
    return 'bg-emerald-50 text-emerald-600'
  }

  if (activity.includes('started')) {
    return 'bg-blue-50 text-blue-600'
  }

  if (activity.includes('imported')) {
    return 'bg-violet-50 text-violet-600'
  }

  if (activity.includes('created')) {
    return 'bg-slate-100 text-slate-600'
  }

  return 'bg-slate-100 text-slate-500'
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
  <div
    class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
  >
    <!-- HEADER -->
    <div
      class="flex items-center justify-between border-b border-slate-100 px-5 py-4"
    >
      <div>
        <p class="text-sm font-bold text-slate-900">
          Aktivitas
        </p>

        <p class="mt-0.5 text-xs text-slate-500">
          Riwayat proses pesanan
        </p>
      </div>

      <span
        class="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-slate-100 px-2 text-[11px] font-bold text-slate-600"
      >
        {{ histories.length }}
      </span>
    </div>

    <!-- CONTENT -->
    <div class="p-5">

      <!-- LOADING -->
      <div
        v-if="loading"
        class="flex min-h-[120px] items-center justify-center"
      >
        <div class="text-center">
          <div
            class="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700"
          ></div>

          <p class="mt-3 text-xs text-slate-500">
            Memuat aktivitas...
          </p>
        </div>
      </div>

      <!-- ERROR -->
      <div
        v-else-if="error"
        class="rounded-xl border border-red-100 bg-red-50 p-4"
      >
        <div class="flex items-start gap-3">
          <XCircle class="mt-0.5 h-4 w-4 shrink-0 text-red-500" />

          <div class="min-w-0">
            <p class="text-xs font-semibold text-red-700">
              Gagal memuat aktivitas
            </p>

            <p class="mt-1 text-[11px] leading-4 text-red-600">
              {{ error }}
            </p>

            <button
              type="button"
              class="mt-3 text-[11px] font-bold text-red-700 hover:underline"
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
        class="flex min-h-[120px] flex-col items-center justify-center text-center"
      >
        <div
          class="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100"
        >
          <CircleDot class="h-5 w-5 text-slate-400" />
        </div>

        <p class="mt-3 text-xs font-semibold text-slate-600">
          Belum ada aktivitas
        </p>

        <p class="mt-1 text-[11px] text-slate-400">
          Riwayat proses pesanan akan muncul di sini.
        </p>
      </div>

      <!-- ACTIVITY LIST -->
      <div
        v-else
        class="max-h-[560px] space-y-3 overflow-y-auto pr-1"
      >
        <div
          v-for="history in histories"
          :key="history.id"
          class="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-slate-200 hover:bg-slate-50"
        >
          <!-- TOP -->
          <div class="flex items-start gap-3">

            <!-- ICON -->
            <div
              :class="[
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                getHistoryIconClass(history),
              ]"
            >
              <component
                :is="getHistoryIcon(history)"
                class="h-4 w-4"
              />
            </div>

            <!-- TITLE -->
            <div class="min-w-0 flex-1">
              <div
                class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1"
              >
                <p
                  class="text-xs font-bold leading-4 text-slate-800"
                >
                  {{ formatHistoryActivity(history) }}
                </p>

                <span
                  class="shrink-0 text-[10px] font-medium text-slate-400"
                >
                  {{ formatHistoryDate(history.created_at) }}
                </span>
              </div>

              <!-- USER -->
              <div
                v-if="history.user?.name"
                class="mt-2 flex items-center gap-1.5"
              >
                <UserCheck class="h-3 w-3 text-slate-400" />

                <span
                  class="text-[10px] font-medium text-slate-500"
                >
                  {{ history.user.name }}
                </span>
              </div>
            </div>
          </div>

          <!-- DESCRIPTION -->
          <p
            v-if="history.description"
            class="mt-3 border-t border-slate-100 pt-3 text-[11px] leading-4 text-slate-500"
          >
            {{ history.description }}
          </p>

          <!-- PRODUCT -->
          <div
            v-if="history.item?.product_name"
            class="mt-2 rounded-lg bg-white px-2.5 py-2"
          >
            <p
              class="truncate text-[10px] font-medium text-slate-500"
            >
              {{ history.item.product_name }}
            </p>
          </div>

          <!-- CANCEL REASON -->
          <div
            v-if="history.cancel_reason"
            class="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2"
          >
            <p class="text-[10px] leading-4 text-red-600">
              <span class="font-bold">
                Alasan:
              </span>

              {{ formatStatus(history.cancel_reason) }}
            </p>

            <p
              v-if="history.cancel_note"
              class="mt-1.5 whitespace-pre-line text-[10px] leading-4 text-red-700"
            >
              {{ history.cancel_note }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>