<script setup lang="ts">
import { computed } from 'vue'
import {
  Bell,
  Menu,
} from 'lucide-vue-next'

import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const emit = defineEmits<{
  (e: 'toggle-sidebar'): void
}>()

const userName = computed(() => {
  return auth.user?.name || 'User'
})

const userEmail = computed(() => {
  return auth.user?.email || '-'
})

const userRole = computed(() => {
  const role = auth.user?.roles?.[0]

  if (!role) {
    return 'User'
  }

  const roleMap: Record<string, string> = {
    owner: 'Owner',
    hrd_pusat: 'HRD Pusat',
    hrd_area: 'HRD Area',
    finance_pusat: 'Finance Pusat',
    finance_area: 'Finance Area',
    admin_pusat: 'Admin Pusat',
    admin_assistant_area: 'Admin Assistant Area',
    admin_cabang: 'Admin Cabang',
    admin_editing: 'Admin Editing',
    admin_printing: 'Admin Printing',
    support: 'Support',
  }

  return roleMap[role] || role
})

const userInitial = computed(() => {
  return userName.value
    .trim()
    .charAt(0)
    .toUpperCase()
})
</script>

<template>
  <header
    class="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8"
  >

    <!-- LEFT -->
    <div class="flex min-w-0 items-center gap-3">

      <!-- MOBILE MENU -->
      <button
        type="button"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        @click="emit('toggle-sidebar')"
      >
        <Menu :size="22" />
      </button>


      <!-- TITLE -->
      <div class="min-w-0">

        <h1 class="truncate text-base font-bold text-slate-900 sm:text-lg">
          HCI Production
        </h1>

        <p class="truncate text-[11px] text-slate-500 sm:text-xs">
          Sistem Manajemen Produksi
        </p>

      </div>

    </div>


    <!-- RIGHT -->
    <div class="flex shrink-0 items-center gap-2 sm:gap-4">

      <!-- NOTIFICATION -->
      <button
        type="button"
        class="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
      >

        <Bell :size="20" />

        <span
          class="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500"
        />

      </button>


      <!-- USER LOGIN -->
      <div
        class="flex items-center gap-2 border-l border-slate-200 pl-2 sm:gap-3 sm:pl-4"
      >

        <!-- AVATAR -->
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white"
        >
          {{ userInitial }}
        </div>


        <!-- DATA USER -->
        <div
          class="hidden leading-tight sm:block"
        >

          <div class="max-w-[180px] truncate text-sm font-semibold text-slate-800">
            {{ userName }}
          </div>

          <div class="max-w-[180px] truncate text-xs text-slate-500">
            {{ userRole }}
          </div>

          <div class="max-w-[180px] truncate text-[10px] text-slate-400">
            {{ userEmail }}
          </div>

        </div>

      </div>

    </div>

  </header>
</template>