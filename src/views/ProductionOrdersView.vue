<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const title = computed(() => {
  switch (route.path) {
    case '/orders/design-waiting':
      return 'Menunggu Desain'

    case '/orders/design-process':
      return 'Proses Desain'

    case '/orders/production-waiting':
      return 'Menunggu Produksi'

    case '/orders/production-process':
      return 'Proses Produksi'

    case '/orders/completed':
      return 'Selesai'

    default:
      return 'Semua Order'
  }
})
</script>

<template>
  <div>
    <div class="mb-8">
      <p class="text-sm font-medium text-slate-500">
        Order Produksi
      </p>

      <h2 class="mt-1 text-2xl font-bold text-slate-900">
        {{ title }}
      </h2>

      <p class="mt-2 text-sm text-slate-500">
        Daftar order produksi Home Custom Indonesia.
      </p>
    </div>

    <div class="rounded-2xl border border-slate-200 bg-white p-6">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-semibold text-slate-900">
            Data Order
          </h3>

          <p class="mt-1 text-sm text-slate-500">
            Data akan terhubung ke Laravel API.
          </p>
        </div>

        <div class="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">
          0 Order
        </div>
      </div>

      <div class="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center">
        <p class="text-sm text-slate-500">
          Belum ada order produksi.
        </p>
      </div>
    </div>
  </div>
</template>