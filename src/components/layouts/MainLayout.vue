<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { RouterView } from 'vue-router'

import Sidebar from '@/components/layouts/Sidebar.vue'
import Topbar from '@/components/layouts/Topbar.vue'

const sidebarOpen = ref(true)
const mobileSidebarOpen = ref(false)

const isMobile = ref(false)

const checkMobile = () => {
  isMobile.value = window.innerWidth < 1024

  // Saat masuk desktop, tutup drawer mobile
  if (!isMobile.value) {
    mobileSidebarOpen.value = false
  }
}

const toggleSidebar = () => {
  if (isMobile.value) {
    mobileSidebarOpen.value = !mobileSidebarOpen.value
    return
  }

  sidebarOpen.value = !sidebarOpen.value
}

const closeMobileSidebar = () => {
  mobileSidebarOpen.value = false
}

onMounted(() => {
  checkMobile()
  window.addEventListener('resize', checkMobile)
})

onUnmounted(() => {
  window.removeEventListener('resize', checkMobile)
})
</script>

<template>
  <div class="min-h-screen bg-slate-50">

    <!-- MOBILE OVERLAY -->
    <div
      v-if="mobileSidebarOpen"
      class="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
      @click="closeMobileSidebar"
    />

    <!-- SIDEBAR -->
    <Sidebar
      :open="sidebarOpen"
      :mobile-open="mobileSidebarOpen"
      @toggle="toggleSidebar"
      @close="closeMobileSidebar"
    />

    <!-- MAIN -->
    <main
      class="min-h-screen w-full transition-all duration-300"
      :class="[
        sidebarOpen
          ? 'lg:ml-72 lg:w-[calc(100%-18rem)]'
          : 'lg:ml-20 lg:w-[calc(100%-5rem)]'
      ]"
    >

      <!-- TOPBAR -->
      <Topbar
        @toggle-sidebar="toggleSidebar"
      />

      <!-- CONTENT -->
      <section
        class="w-full min-w-0 p-4 sm:p-5 lg:p-6"
      >
        <RouterView />
      </section>

    </main>

  </div>
</template>