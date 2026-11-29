<script setup lang="ts">
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Package,
  PackageCheck,
  Printer,
  ShoppingCart,
  Truck,
  AlertCircle,
} from 'lucide-vue-next'

const stats = [
  {
    title: 'Order Masuk',
    value: '0',
    description: 'Order hari ini',
    icon: ShoppingCart,
    iconClass: 'bg-blue-50 text-blue-600',
  },
  {
    title: 'Menunggu Produksi',
    value: '0',
    description: 'Belum diproses',
    icon: Clock3,
    iconClass: 'bg-amber-50 text-amber-600',
  },
  {
    title: 'Sedang Produksi',
    value: '0',
    description: 'Sedang dikerjakan',
    icon: Printer,
    iconClass: 'bg-purple-50 text-purple-600',
  },
  {
    title: 'Selesai Produksi',
    value: '0',
    description: 'Siap dipacking',
    icon: CheckCircle2,
    iconClass: 'bg-emerald-50 text-emerald-600',
  },
]

const quickMenus = [
  {
    title: 'Order Produksi',
    description: 'Kelola order yang masuk',
    icon: ShoppingCart,
    path: '/production/orders',
  },
  {
    title: 'Proses Produksi',
    description: 'Kerjakan order produksi',
    icon: Printer,
    path: '/production/process',
  },
  {
    title: 'Packing',
    description: 'Kelola proses packing',
    icon: Package,
    path: '/production/packing',
  },
  {
    title: 'Pengiriman',
    description: 'Kelola order siap kirim',
    icon: Truck,
    path: '/production/shipping',
  },
]
</script>

<template>
  <div class="space-y-6">

    <!-- HEADER -->
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">
        Dashboard Produksi
      </h1>

      <p class="mt-1 text-sm text-slate-500">
        Pantau aktivitas produksi HCI hari ini.
      </p>
    </div>

    <!-- RINGKASAN PRODUKSI -->
    <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <div
        v-for="item in stats"
        :key="item.title"
        class="rounded-xl border border-slate-200 bg-white p-4"
      >
        <div class="flex items-start justify-between gap-2">
          <div
            :class="[
              'flex h-9 w-9 items-center justify-center rounded-lg',
              item.iconClass,
            ]"
          >
            <component
              :is="item.icon"
              class="h-4.5 w-4.5"
            />
          </div>
        </div>

        <div class="mt-4">
          <p class="text-2xl font-bold text-slate-900">
            {{ item.value }}
          </p>

          <p class="mt-0.5 text-xs font-semibold text-slate-700">
            {{ item.title }}
          </p>

          <p class="mt-1 text-[10px] text-slate-400">
            {{ item.description }}
          </p>
        </div>
      </div>
    </div>

    <!-- PROSES PRODUKSI -->
    <div class="grid grid-cols-1 gap-4 xl:grid-cols-3">

      <!-- ALUR PRODUKSI -->
      <div
        class="rounded-xl border border-slate-200 bg-white xl:col-span-2"
      >
        <div
          class="flex items-center justify-between border-b border-slate-100 px-4 py-3"
        >
          <div>
            <h2 class="text-sm font-bold text-slate-800">
              Alur Produksi
            </h2>

            <p class="mt-0.5 text-[11px] text-slate-400">
              Status order hari ini
            </p>
          </div>

          <span
            class="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-500"
          >
            Hari Ini
          </span>
        </div>

        <div class="p-4">

          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">

            <div class="rounded-lg bg-slate-50 p-3">
              <div class="flex items-center gap-2">
                <ShoppingCart class="h-4 w-4 text-blue-500" />

                <span class="text-[10px] font-semibold text-slate-500">
                  Order
                </span>
              </div>

              <p class="mt-2 text-xl font-bold text-slate-800">
                0
              </p>
            </div>

            <div class="rounded-lg bg-slate-50 p-3">
              <div class="flex items-center gap-2">
                <Printer class="h-4 w-4 text-purple-500" />

                <span class="text-[10px] font-semibold text-slate-500">
                  Produksi
                </span>
              </div>

              <p class="mt-2 text-xl font-bold text-slate-800">
                0
              </p>
            </div>

            <div class="rounded-lg bg-slate-50 p-3">
              <div class="flex items-center gap-2">
                <PackageCheck class="h-4 w-4 text-emerald-500" />

                <span class="text-[10px] font-semibold text-slate-500">
                  Packing
                </span>
              </div>

              <p class="mt-2 text-xl font-bold text-slate-800">
                0
              </p>
            </div>

            <div class="rounded-lg bg-slate-50 p-3">
              <div class="flex items-center gap-2">
                <Truck class="h-4 w-4 text-indigo-500" />

                <span class="text-[10px] font-semibold text-slate-500">
                  Kirim
                </span>
              </div>

              <p class="mt-2 text-xl font-bold text-slate-800">
                0
              </p>
            </div>

          </div>

          <!-- PROGRESS -->
          <div class="mt-5">
            <div class="mb-2 flex items-center justify-between">
              <span class="text-[10px] font-medium text-slate-500">
                Progress produksi
              </span>

              <span class="text-[10px] font-bold text-slate-700">
                0%
              </span>
            </div>

            <div class="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full w-0 rounded-full bg-slate-800"
              />
            </div>
          </div>

        </div>
      </div>

      <!-- KENDALA -->
      <div
        class="rounded-xl border border-slate-200 bg-white"
      >
        <div
          class="flex items-center justify-between border-b border-slate-100 px-4 py-3"
        >
          <div>
            <h2 class="text-sm font-bold text-slate-800">
              Perlu Perhatian
            </h2>

            <p class="mt-0.5 text-[11px] text-slate-400">
              Order yang membutuhkan tindakan
            </p>
          </div>

          <AlertCircle class="h-4 w-4 text-slate-400" />
        </div>

        <div class="p-4">

          <div
            class="flex min-h-[150px] items-center justify-center rounded-lg border border-dashed border-slate-200"
          >
            <div class="text-center">
              <CheckCircle2
                class="mx-auto h-7 w-7 text-emerald-500"
              />

              <p class="mt-2 text-xs font-semibold text-slate-600">
                Tidak ada kendala
              </p>

              <p class="mt-1 text-[10px] text-slate-400">
                Semua proses berjalan normal.
              </p>
            </div>
          </div>

        </div>
      </div>

    </div>

    <!-- MENU CEPAT -->
    <section>

      <div class="mb-3">
        <h2 class="text-sm font-bold text-slate-800">
          Akses Cepat
        </h2>

        <p class="mt-1 text-[11px] text-slate-400">
          Buka bagian produksi yang ingin dikerjakan.
        </p>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <RouterLink
          v-for="item in quickMenus"
          :key="item.title"
          :to="item.path"
          class="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm"
        >
          <div class="flex items-center gap-3">

            <div
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"
            >
              <component
                :is="item.icon"
                class="h-5 w-5"
              />
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-bold text-slate-800">
                  {{ item.title }}
                </p>

                <ArrowRight
                  class="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-600"
                />
              </div>

              <p class="mt-1 text-[10px] text-slate-400">
                {{ item.description }}
              </p>
            </div>

          </div>
        </RouterLink>

      </div>

    </section>

    <!-- PRODUKSI PRODUK -->
    <section
      class="rounded-xl border border-slate-200 bg-white"
    >
      <div class="border-b border-slate-100 px-4 py-3">
        <h2 class="text-sm font-bold text-slate-800">
          Produk Produksi
        </h2>

        <p class="mt-0.5 text-[11px] text-slate-400">
          Ringkasan produk yang sedang dikerjakan.
        </p>
      </div>

      <div class="grid grid-cols-2 divide-x divide-slate-100 sm:grid-cols-4">

        <div class="px-4 py-4">
          <p class="text-[10px] text-slate-400">
            Kipas
          </p>

          <p class="mt-1 text-lg font-bold text-slate-800">
            0
          </p>

          <p class="text-[10px] text-slate-400">
            pcs
          </p>
        </div>

        <div class="px-4 py-4">
          <p class="text-[10px] text-slate-400">
            Pin
          </p>

          <p class="mt-1 text-lg font-bold text-slate-800">
            0
          </p>

          <p class="text-[10px] text-slate-400">
            pcs
          </p>
        </div>

        <div class="px-4 py-4">
          <p class="text-[10px] text-slate-400">
            Ganci
          </p>

          <p class="mt-1 text-lg font-bold text-slate-800">
            0
          </p>

          <p class="text-[10px] text-slate-400">
            pcs
          </p>
        </div>

        <div class="px-4 py-4">
          <p class="text-[10px] text-slate-400">
            Produk Lain
          </p>

          <p class="mt-1 text-lg font-bold text-slate-800">
            0
          </p>

          <p class="text-[10px] text-slate-400">
            pcs
          </p>
        </div>

      </div>
    </section>

  </div>
</template>