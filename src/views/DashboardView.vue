<template>
  <div>
    <div class="mb-8">
      <p class="text-sm font-medium text-slate-500">
        Overview
      </p>

      <h2 class="mt-1 text-2xl font-bold text-slate-900">
        Dashboard Production
      </h2>

      <p class="mt-2 text-sm text-slate-500">
        Pantau order, desain, dan proses produksi Home Custom Indonesia.
      </p>
    </div>

    <div class="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-2xl border border-slate-200 bg-white p-5">
        <p class="text-sm text-slate-500">Semua Order</p>
        <p class="mt-3 text-3xl font-bold text-slate-900">0</p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-5">
        <p class="text-sm text-slate-500">Menunggu Desain</p>
        <p class="mt-3 text-3xl font-bold text-amber-600">0</p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-5">
        <p class="text-sm text-slate-500">Proses Produksi</p>
        <p class="mt-3 text-3xl font-bold text-blue-600">0</p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-5">
        <p class="text-sm text-slate-500">Selesai</p>
        <p class="mt-3 text-3xl font-bold text-emerald-600">0</p>
      </div>
    </div>

    <div class="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
      <h3 class="font-semibold text-slate-900">
        Order Produksi Terbaru
      </h3>

      <div class="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center">
        <p class="text-sm text-slate-500">
          Belum ada order produksi.
        </p>
      </div>
    </div>
  </div>
</template>