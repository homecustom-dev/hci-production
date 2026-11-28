<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useAuthStore } from '@/stores/auth'

import {
  LayoutDashboard,
  Package,
  Palette,
  Factory,
  BarChart3,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock3,
  CheckCircle2,
  Settings,
  Menu,
  X,
  Upload,
  Boxes,
  Tags,
  LogOut,
} from 'lucide-vue-next'


/*
|--------------------------------------------------------------------------
| ROUTER & AUTH
|--------------------------------------------------------------------------
*/

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()


/*
|--------------------------------------------------------------------------
| SIDEBAR STATE
|--------------------------------------------------------------------------
*/

const sidebarOpen = ref(true)


/*
|--------------------------------------------------------------------------
| SUBMENU STATE
|--------------------------------------------------------------------------
*/

const orderOpen = ref(true)
const masterProductOpen = ref(false)
const designOpen = ref(false)
const productionOpen = ref(false)


/*
|--------------------------------------------------------------------------
| PERMISSION HELPER
|--------------------------------------------------------------------------
*/

const can = (permission: string): boolean => {
  return auth.hasPermission(permission)
}


/*
|--------------------------------------------------------------------------
| MENU ACCESS
|--------------------------------------------------------------------------
*/

/**
 * Dashboard
 */
const canDashboard = computed(() => {
  return can('dashboard.view')
})


/**
 * Master Produk
 */
const canMasterProduct = computed(() => {
  return can('inventory.view')
})


/**
 * Order
 */
const canOrder = computed(() => {
  return can('sales.view')
})


/**
 * Import Pesanan
 */
const canImportOrders = computed(() => {
  return can('sales.view')
})


/**
 * Import Resi
 */
const canImportResi = computed(() => {
  return can('sales.update')
})


/**
 * Studio Design
 *
 * Admin Editing boleh.
 * Admin Printing tidak boleh.
 */
const canDesign = computed(() => {

  return (
    can('sales.view') &&
    auth.hasRole('admin_editing') ||
    auth.hasRole('owner')
  )

})


/**
 * Produksi
 *
 * Admin Editing tidak boleh.
 * Admin Printing boleh jika punya permission.
 */
const canProduction = computed(() => {

  return (
    can('sales.view') &&
    !auth.hasRole('admin_editing')
  )

})


/**
 * Proses Produksi
 */
const canProductionProcess = computed(() => {

  return (
    can('sales.update') &&
    !auth.hasRole('admin_editing')
  )

})


/**
 * Laporan
 */
const canReports = computed(() => {

  return can('reports.view')

})


/*
|--------------------------------------------------------------------------
| NAVIGATION
|--------------------------------------------------------------------------
*/

const go = (path: string) => {

  router.push(path)

}


/*
|--------------------------------------------------------------------------
| ACTIVE STATE
|--------------------------------------------------------------------------
*/

const isActive = (path: string) => {

  if (path === '/') {
    return route.path === '/'
  }

  return route.path === path

}


/*
|--------------------------------------------------------------------------
| ORDER ACTIVE
|--------------------------------------------------------------------------
*/

const isOrderActive = computed(() => {

  return (
    route.path.startsWith('/orders') ||
    route.path === '/import-orders' ||
    route.path === '/import-resi'
  )

})


/*
|--------------------------------------------------------------------------
| MASTER PRODUCT ACTIVE
|--------------------------------------------------------------------------
*/

const isMasterProductActive = computed(() => {

  return (
    route.path === '/master/products' ||
    route.path === '/master/product-categories'
  )

})


/*
|--------------------------------------------------------------------------
| DESIGN ACTIVE
|--------------------------------------------------------------------------
*/

const isDesignActive = computed(() => {

  return route.path.startsWith('/design')

})


/*
|--------------------------------------------------------------------------
| PRODUCTION ACTIVE
|--------------------------------------------------------------------------
*/

const isProductionActive = computed(() => {

  return route.path.startsWith('/production')

})


/*
|--------------------------------------------------------------------------
| TOGGLE SIDEBAR
|--------------------------------------------------------------------------
*/

const toggleSidebar = () => {

  sidebarOpen.value = !sidebarOpen.value

}


/*
|--------------------------------------------------------------------------
| TOGGLE ORDER
|--------------------------------------------------------------------------
*/

const toggleOrder = () => {

  orderOpen.value = !orderOpen.value

}


/*
|--------------------------------------------------------------------------
| TOGGLE MASTER PRODUCT
|--------------------------------------------------------------------------
*/

const toggleMasterProduct = () => {

  masterProductOpen.value =
    !masterProductOpen.value

}


/*
|--------------------------------------------------------------------------
| TOGGLE DESIGN
|--------------------------------------------------------------------------
*/

const toggleDesign = () => {

  designOpen.value =
    !designOpen.value

}


/*
|--------------------------------------------------------------------------
| TOGGLE PRODUCTION
|--------------------------------------------------------------------------
*/

const toggleProduction = () => {

  productionOpen.value =
    !productionOpen.value

}


/*
|--------------------------------------------------------------------------
| LOGOUT
|--------------------------------------------------------------------------
*/

const handleLogout = async () => {

  try {

    await auth.logout()

    await router.push({
      name: 'login',
    })

  } catch (error) {

    console.error(
      '[AUTH] Logout gagal:',
      error
    )

  }

}

</script>


<template>

  <aside
    class="fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200 bg-white transition-all duration-300"
    :class="
      sidebarOpen
        ? 'w-72'
        : 'w-20'
    "
  >

    <!-- ===================================================== -->
    <!-- HEADER -->
    <!-- ===================================================== -->

    <div
      class="flex h-20 items-center border-b border-slate-200"
      :class="
        sidebarOpen
          ? 'justify-between px-5'
          : 'justify-center px-3'
      "
    >

      <!-- LOGO -->

      <div
        v-if="sidebarOpen"
        class="flex items-center gap-3"
      >

        <div
          class="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white"
        >
          HC
        </div>

        <div>

          <div class="text-sm font-bold text-slate-900">
            Home Custom
          </div>

          <div class="text-xs text-slate-500">
            Production
          </div>

        </div>

      </div>


      <!-- LOGO COLLAPSED -->

      <div
        v-else
        class="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white"
      >
        HC
      </div>


      <!-- TOGGLE -->

      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        @click="toggleSidebar"
      >

        <X
          v-if="sidebarOpen"
          :size="20"
        />

        <Menu
          v-else
          :size="20"
        />

      </button>

    </div>


    <!-- ===================================================== -->
    <!-- MENU -->
    <!-- ===================================================== -->

    <nav class="flex-1 overflow-y-auto px-3 py-5">


      <!-- ================================================= -->
      <!-- DASHBOARD -->
      <!-- ================================================= -->

      <button
        v-if="canDashboard"
        type="button"
        class="mb-2 flex w-full items-center rounded-lg transition"
        :class="[
          isActive('/')
            ? 'bg-slate-900 text-white'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',

          sidebarOpen
            ? 'gap-3 px-3 py-2.5'
            : 'justify-center px-2 py-3'
        ]"
        @click="go('/')"
      >

        <LayoutDashboard :size="20" />

        <span
          v-if="sidebarOpen"
          class="text-sm font-medium"
        >
          Dashboard
        </span>

      </button>


      <!-- ================================================= -->
      <!-- MASTER PRODUK -->
      <!-- ================================================= -->

      <div
        v-if="canMasterProduct"
        class="mt-2"
      >

        <button
          type="button"
          class="flex w-full items-center rounded-lg transition"
          :class="[
            isMasterProductActive
              ? 'text-slate-900'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',

            sidebarOpen
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleMasterProduct"
        >

          <div
            class="flex items-center"
            :class="
              sidebarOpen
                ? 'gap-3'
                : 'justify-center'
            "
          >

            <Boxes :size="20" />

            <span
              v-if="sidebarOpen"
              class="text-sm font-medium"
            >
              Master Produk
            </span>

          </div>


          <ChevronDown
            v-if="
              sidebarOpen &&
              masterProductOpen
            "
            :size="17"
          />

          <ChevronRight
            v-if="
              sidebarOpen &&
              !masterProductOpen
            "
            :size="17"
          />

        </button>


        <!-- SUBMENU -->

        <div
          v-if="
            sidebarOpen &&
            masterProductOpen
          "
          class="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3"
        >

          <!-- MASTER PRODUK -->

          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/master/products')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/master/products')"
          >

            <Boxes :size="17" />

            <span>
              Master Produk
            </span>

          </button>


          <!-- KATEGORI PRODUK -->

          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/master/product-categories')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/master/product-categories')"
          >

            <Tags :size="17" />

            <span>
              Kategori Produk
            </span>

          </button>

        </div>

      </div>


      <!-- ================================================= -->
      <!-- ORDER -->
      <!-- ================================================= -->

      <div
        v-if="canOrder"
        class="mt-2"
      >

        <button
          type="button"
          class="flex w-full items-center rounded-lg transition"
          :class="[
            isOrderActive
              ? 'text-slate-900'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',

            sidebarOpen
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleOrder"
        >

          <div
            class="flex items-center"
            :class="
              sidebarOpen
                ? 'gap-3'
                : 'justify-center'
            "
          >

            <Package :size="20" />

            <span
              v-if="sidebarOpen"
              class="text-sm font-medium"
            >
              Order
            </span>

          </div>


          <ChevronDown
            v-if="
              sidebarOpen &&
              orderOpen
            "
            :size="17"
          />

          <ChevronRight
            v-if="
              sidebarOpen &&
              !orderOpen
            "
            :size="17"
          />

        </button>


        <!-- SUBMENU ORDER -->

        <div
          v-if="
            sidebarOpen &&
            orderOpen
          "
          class="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3"
        >

          <!-- IMPORT PESANAN -->

          <button
            v-if="canImportOrders"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/import-orders')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/import-orders')"
          >

            <Upload :size="17" />

            <span>
              Import Pesanan
            </span>

          </button>


          <!-- IMPORT RESI -->

          <button
            v-if="canImportResi"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/import-resi')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/import-resi')"
          >

            <Upload :size="17" />

            <span>
              Import Resi
            </span>

          </button>


          <!-- SEMUA PESANAN -->

          <button
            v-if="can('sales.view')"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/orders')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/orders')"
          >

            <ClipboardList :size="17" />

            <span>
              Semua Pesanan
            </span>

          </button>


          <!-- MENUNGGU DESAIN -->

          <button
            v-if="can('sales.view')"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/orders/design-waiting')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/orders/design-waiting')"
          >

            <Clock3 :size="17" />

            <span>
              Menunggu Desain
            </span>

          </button>


          <!-- MENUNGGU PRODUKSI -->

          <button
            v-if="can('sales.view')"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/orders/production-waiting')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/orders/production-waiting')"
          >

            <Clock3 :size="17" />

            <span>
              Menunggu Produksi
            </span>

          </button>

        </div>

      </div>


      <!-- ================================================= -->
      <!-- STUDIO DESIGN -->
      <!-- ================================================= -->

      <div
        v-if="canDesign"
        class="mt-2"
      >

        <button
          type="button"
          class="flex w-full items-center rounded-lg transition"
          :class="[
            isDesignActive
              ? 'text-slate-900'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',

            sidebarOpen
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleDesign"
        >

          <div
            class="flex items-center"
            :class="
              sidebarOpen
                ? 'gap-3'
                : 'justify-center'
            "
          >

            <Palette :size="20" />

            <span
              v-if="sidebarOpen"
              class="text-sm font-medium"
            >
              Studio Design
            </span>

          </div>


          <ChevronDown
            v-if="
              sidebarOpen &&
              designOpen
            "
            :size="17"
          />

          <ChevronRight
            v-if="
              sidebarOpen &&
              !designOpen
            "
            :size="17"
          />

        </button>


        <!-- SUBMENU DESIGN -->

        <div
          v-if="
            sidebarOpen &&
            designOpen
          "
          class="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3"
        >

          <!-- ANTRIAN DESAIN -->

          <button
            v-if="can('sales.view')"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/design/queue')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/design/queue')"
          >

            <ClipboardList :size="17" />

            <span>
              Antrian Desain
            </span>

          </button>


          <!-- PROSES DESAIN -->

          <button
            v-if="can('sales.update')"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/design/process')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/design/process')"
          >

            <Palette :size="17" />

            <span>
              Proses Desain
            </span>

          </button>


          <!-- SELESAI DESAIN -->

          <button
            v-if="can('sales.view')"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/design/results')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/design/results')"
          >

            <CheckCircle2 :size="17" />

            <span>
              Selesai Desain
            </span>

          </button>

        </div>

      </div>


      <!-- ================================================= -->
      <!-- PRODUKSI -->
      <!-- ================================================= -->

      <div
        v-if="canProduction"
        class="mt-2"
      >

        <button
          type="button"
          class="flex w-full items-center rounded-lg transition"
          :class="[
            isProductionActive
              ? 'text-slate-900'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',

            sidebarOpen
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleProduction"
        >

          <div
            class="flex items-center"
            :class="
              sidebarOpen
                ? 'gap-3'
                : 'justify-center'
            "
          >

            <Factory :size="20" />

            <span
              v-if="sidebarOpen"
              class="text-sm font-medium"
            >
              Produksi
            </span>

          </div>


          <ChevronDown
            v-if="
              sidebarOpen &&
              productionOpen
            "
            :size="17"
          />

          <ChevronRight
            v-if="
              sidebarOpen &&
              !productionOpen
            "
            :size="17"
          />

        </button>


        <!-- SUBMENU PRODUKSI -->

        <div
          v-if="
            sidebarOpen &&
            productionOpen
          "
          class="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3"
        >

          <!-- ANTRIAN PRODUKSI -->

          <button
            v-if="can('sales.view')"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/production/queue')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/production/queue')"
          >

            <ClipboardList :size="17" />

            <span>
              Antrian Produksi
            </span>

          </button>


          <!-- PROSES PRODUKSI -->

          <button
            v-if="canProductionProcess"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/production/process')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/production/process')"
          >

            <Factory :size="17" />

            <span>
              Proses Produksi
            </span>

          </button>


          <!-- SELESAI PRODUKSI -->

          <button
            v-if="can('sales.view')"
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/production/completed')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/production/completed')"
          >

            <CheckCircle2 :size="17" />

            <span>
              Selesai Produksi
            </span>

          </button>

        </div>

      </div>


      <!-- ================================================= -->
      <!-- LAPORAN PRODUKSI -->
      <!-- ================================================= -->

      <button
        v-if="canReports"
        type="button"
        class="mt-2 flex w-full items-center rounded-lg transition"
        :class="[
          isActive('/reports')
            ? 'bg-slate-900 text-white'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',

          sidebarOpen
            ? 'gap-3 px-3 py-2.5'
            : 'justify-center px-2 py-3'
        ]"
        @click="go('/reports')"
      >

        <BarChart3 :size="20" />

        <span
          v-if="sidebarOpen"
          class="text-sm font-medium"
        >
          Laporan Produksi
        </span>

      </button>

    </nav>


    <!-- ===================================================== -->
    <!-- FOOTER -->
    <!-- ===================================================== -->

    <div class="border-t border-slate-200 p-3">

      <!-- PENGATURAN -->

      <button
        type="button"
        class="flex w-full items-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        :class="
          sidebarOpen
            ? 'gap-3 px-3 py-2.5'
            : 'justify-center px-2 py-3'
        "
        @click="go('/settings')"
      >

        <Settings :size="20" />

        <span
          v-if="sidebarOpen"
          class="text-sm font-medium"
        >
          Pengaturan
        </span>

      </button>


      <!-- LOGOUT -->

      <button
        type="button"
        class="mt-1 flex w-full items-center rounded-lg text-red-600 transition hover:bg-red-50 hover:text-red-700"
        :class="
          sidebarOpen
            ? 'gap-3 px-3 py-2.5'
            : 'justify-center px-2 py-3'
        "
        @click="handleLogout"
      >

        <LogOut :size="20" />

        <span
          v-if="sidebarOpen"
          class="text-sm font-medium"
        >
          Logout
        </span>

      </button>

    </div>

  </aside>

</template>