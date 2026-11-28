<script setup lang="ts">
import { ref } from 'vue'
import { RouterView } from 'vue-router'
import Sidebar from '@/components/layouts/Sidebar.vue'
import Topbar from '@/components/layouts/Topbar.vue'

const sidebarOpen = ref(true)

const toggleSidebar = () => {
  sidebarOpen.value = !sidebarOpen.value
}
</script>

<template>
  <div class="min-h-screen bg-slate-50">

    <Sidebar
      :open="sidebarOpen"
      @toggle="toggleSidebar"
    />

    <main
      class="min-h-screen transition-all duration-300"
      :class="sidebarOpen ? 'ml-72' : 'ml-20'"
    >

      <Topbar />

      <section class="p-6">
        <RouterView />
      </section>

    </main>

  </div>
</template>