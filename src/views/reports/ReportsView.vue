<script setup lang="ts">
import {
  BarChart3,
  ClipboardList,
  FileText,
  Package,
  RefreshCw,
  Wallet,
  Users,
} from 'lucide-vue-next'

import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const period = ref('bulan_ini')

const reports = [
  {
    title: 'Laporan Penjualan',
    description: 'Melihat ringkasan penjualan dan transaksi.',
    icon: BarChart3,
    path: '/reports/sales',
  },
  {
    title: 'Laporan Inventory',
    description: 'Melihat stok dan pergerakan barang.',
    icon: Package,
    path: '/inventory/reports',
  },
  {
    title: 'Laporan Keuangan',
    description: 'Melihat pemasukan, pengeluaran, dan transaksi.',
    icon: Wallet,
    path: '/finance/reports',
  },
  {
    title: 'Laporan Karyawan',
    description: 'Melihat data dan aktivitas karyawan.',
    icon: Users,
    path: '/hr/reports',
  },
]

const inventoryReports = [
  {
    title: 'Ringkasan Stok',
    description: 'Ringkasan stok barang saat ini.',
    icon: Package,
    path: '/inventory/reports/stock-summary',
  },
  {
    title: 'Kartu Stok',
    description: 'Riwayat pergerakan stok barang.',
    icon: ClipboardList,
    path: '/inventory/reports/stock-card',
  },
  {
    title: 'Transaksi Inventory',
    description: 'Laporan transaksi barang masuk dan keluar.',
    icon: RefreshCw,
    path: '/inventory/reports/transactions',
  },
  {
    title: 'Stock Opname',
    description: 'Laporan hasil pemeriksaan stok.',
    icon: FileText,
    path: '/inventory/reports/stock-opnames',
  },
]

function openReport(path: string) {
  router.push(path)
}
</script>

<template>
  <div class="space-y-5">

    <!-- HEADER -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-xl font-bold text-slate-900">
          Laporan
        </h1>

        <p class="mt-1 text-sm text-slate-500">
          Ringkasan dan laporan operasional HCI.
        </p>
      </div>

      <!-- PERIODE -->
      <select
        v-model="period"
        class="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-slate-400"
      >
        <option value="hari_ini">
          Hari ini
        </option>

        <option value="minggu_ini">
          Minggu ini
        </option>

        <option value="bulan_ini">
          Bulan ini
        </option>

        <option value="bulan_lalu">
          Bulan lalu
        </option>

        <option value="tahun_ini">
          Tahun ini
        </option>
      </select>
    </div>

    <!-- REPORT UTAMA -->
    <div>
      <p class="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
        Laporan Utama
      </p>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          v-for="report in reports"
          :key="report.title"
          type="button"
          class="group rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 hover:shadow-sm"
          @click="openReport(report.path)"
        >
          <div class="flex items-start justify-between gap-3">

            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"
            >
              <component
                :is="report.icon"
                class="h-4 w-4"
              />
            </div>

            <span class="text-xs text-slate-300 transition group-hover:text-slate-500">
              →
            </span>
          </div>

          <p class="mt-3 text-sm font-semibold text-slate-800">
            {{ report.title }}
          </p>

          <p class="mt-1 text-[11px] leading-4 text-slate-500">
            {{ report.description }}
          </p>
        </button>
      </div>
    </div>

    <!-- INVENTORY -->
    <div>
      <div class="mb-3 flex items-center justify-between">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Inventory
          </p>

          <p class="mt-1 text-[11px] text-slate-500">
            Laporan persediaan dan transaksi barang.
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          v-for="report in inventoryReports"
          :key="report.title"
          type="button"
          class="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 hover:bg-slate-50"
          @click="openReport(report.path)"
        >
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"
          >
            <component
              :is="report.icon"
              class="h-4 w-4"
            />
          </div>

          <div class="min-w-0 flex-1">
            <p class="text-xs font-semibold text-slate-800">
              {{ report.title }}
            </p>

            <p class="mt-1 text-[10px] leading-4 text-slate-400">
              {{ report.description }}
            </p>
          </div>

          <span class="text-xs text-slate-300">
            →
          </span>
        </button>
      </div>
    </div>

  </div>
</template>