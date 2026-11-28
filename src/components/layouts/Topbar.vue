<script setup lang="ts">
import { computed } from 'vue'
import {
  Bell,
  UserCircle,
} from 'lucide-vue-next'

import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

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
    class="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-8"
  >

    <!-- LEFT -->
    <div>
      <h1 class="text-lg font-bold text-slate-900">
        HCI Production
      </h1>

      <p class="text-xs text-slate-500">
        Sistem Manajemen Produksi
      </p>
    </div>


    <!-- RIGHT -->
    <div class="flex items-center gap-4">

      <!-- NOTIFICATION -->
      <button
        type="button"
        class="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
      >
        <Bell :size="20" />

        <span
          class="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500"
        />
      </button>


      <!-- USER LOGIN -->
      <div class="flex items-center gap-3 border-l border-slate-200 pl-4">

        <!-- AVATAR -->
        <div
          class="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white"
        >
          {{ userInitial }}
        </div>


        <!-- DATA USER -->
        <div class="leading-tight">

          <div class="text-sm font-semibold text-slate-800">
            {{ userName }}
          </div>

          <div class="text-xs text-slate-500">
            {{ userRole }}
          </div>

          <div class="text-[10px] text-slate-400">
            {{ userEmail }}
          </div>

        </div>

      </div>

    </div>

  </header>
</template>