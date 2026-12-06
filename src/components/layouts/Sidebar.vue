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
  Wrench,
} from 'lucide-vue-next'


/*
|--------------------------------------------------------------------------
| PROPS & EMITS
|--------------------------------------------------------------------------
*/

const props = defineProps<{
  open: boolean
  mobileOpen: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle'): void
  (e: 'close'): void
}>()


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
| SUBMENU STATE
|--------------------------------------------------------------------------
*/

const orderOpen = ref(true)
const masterProductOpen = ref(false)
const designOpen = ref(false)
const productionOpen = ref(false)
const toolsOpen = ref(true)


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

const canDashboard = computed(() => {
  return can('dashboard.view')
})

const canMasterProduct = computed(() => {
  return can('inventory.view')
})


// =====================================================
// ORDER
// =====================================================

const canOrder = computed(() => {
  return can('sales.view')
})

const canImportOrders = computed(() => {
  return can('sales.view')
})

const canImportResi = computed(() => {
  return can('sales.view')
})


// =====================================================
// DESIGN / ADMIN EDITING
// =====================================================

const canDesign = computed(() => {
  return can('design.view')
})

const canDesignProcess = computed(() => {
  return can('design.update')
})


// =====================================================
// PRODUCTION / ADMIN PRINTING
// =====================================================

const canProduction = computed(() => {
  return can('production.view')
})

const canProductionProcess = computed(() => {
  return can('production.update')
})


/*
|--------------------------------------------------------------------------
| NAVIGATION
|--------------------------------------------------------------------------
*/

const go = (path: string) => {
  // Tutup sidebar langsung agar klik terasa responsif
  emit('close')

  // Tidak perlu menunggu navigasi selesai
  if (route.path === path) return

  router.push(path).catch((error) => {
    console.error('[SIDEBAR] Navigasi gagal:', error)
  })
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


const isOrderActive = computed(() => {
  return (
    route.path.startsWith('/orders') ||
    route.path === '/import-orders' ||
    route.path === '/import-resi'
  )
})


const isMasterProductActive = computed(() => {
  return (
    route.path === '/master/products' ||
    route.path === '/master/product-categories'
  )
})


const isDesignActive = computed(() => {
  return route.path.startsWith('/design')
})


const isProductionActive = computed(() => {
  return route.path.startsWith('/production')
})

const isToolsActive = computed(() => {
  return route.path.startsWith('/tools')
})


/*
|--------------------------------------------------------------------------
| TOGGLE
|--------------------------------------------------------------------------
*/

const toggleSidebar = () => {
  emit('toggle')
}

const toggleOrder = () => {
  orderOpen.value = !orderOpen.value
}

const toggleMasterProduct = () => {
  masterProductOpen.value =
    !masterProductOpen.value
}

const toggleDesign = () => {
  designOpen.value =
    !designOpen.value
}

const toggleProduction = () => {
  productionOpen.value =
    !productionOpen.value
}

const toggleTools = () => {
  toolsOpen.value = !toolsOpen.value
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

  <!-- ===================================================== -->
  <!-- MOBILE OVERLAY -->
  <!-- ===================================================== -->

  <div
    v-if="mobileOpen"
    class="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[1px] lg:hidden"
    @click="emit('close')"
  />


  <!-- ===================================================== -->
  <!-- SIDEBAR -->
  <!-- ===================================================== -->

  <aside
    class="fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200 bg-white transition-all duration-300"
    :class="[
      /* DESKTOP */
      open
        ? 'lg:w-72'
        : 'lg:w-20',

      /* MOBILE */
      mobileOpen
        ? 'translate-x-0 w-72'
        : '-translate-x-full w-72',

      /* DESKTOP SELALU TERLIHAT */
      'lg:translate-x-0'
    ]"
  >

    <!-- ===================================================== -->
    <!-- HEADER -->
    <!-- ===================================================== -->

    <div
      class="flex h-20 shrink-0 items-center border-b border-slate-200"
      :class="
        open
          ? 'justify-between px-5'
          : 'justify-center px-3'
      "
    >

      <!-- LOGO OPEN -->

      <div
        v-if="open"
        class="flex min-w-0 items-center gap-3"
      >

        <div
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white"
        >
          HC
        </div>

        <div class="min-w-0">

          <div class="truncate text-sm font-bold text-slate-900">
            Home Custom
          </div>

          <div class="truncate text-xs text-slate-500">
            Production
          </div>

        </div>

      </div>


      <!-- LOGO COLLAPSED -->

      <div
        v-else
        class="hidden h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white lg:flex"
      >
        HC
      </div>


      <!-- DESKTOP TOGGLE -->

      <button
        type="button"
        class="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 lg:flex"
        @click="toggleSidebar"
      >

        <X
          v-if="open"
          :size="20"
        />

        <Menu
          v-else
          :size="20"
        />

      </button>


      <!-- MOBILE CLOSE -->

      <button
        type="button"
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        @click="emit('close')"
      >
        <X :size="20" />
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

          open
            ? 'gap-3 px-3 py-2.5'
            : 'justify-center px-2 py-3'
        ]"
        @click="go('/')"
      >

        <LayoutDashboard :size="20" />

        <span
          v-if="open"
          class="text-sm font-medium"
        >
          Dashboard
        </span>

      </button>


      <!-- KATEGORI MENU OPERASIONAL -->
      <div class="mb-2 mt-5 px-3">
        <p
          v-if="open"
          class="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"
        >
          Operasional
        </p>
        <div v-else class="mx-auto h-px w-8 bg-slate-200"></div>
      </div>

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

            open
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleMasterProduct"
        >

          <div
            class="flex items-center"
            :class="
              open
                ? 'gap-3'
                : 'justify-center'
            "
          >

            <Boxes :size="20" />

            <span
              v-if="open"
              class="text-sm font-medium"
            >
              Master Produk
            </span>

          </div>


          <ChevronDown
            v-if="
              open &&
              masterProductOpen
            "
            :size="17"
          />

          <ChevronRight
            v-if="
              open &&
              !masterProductOpen
            "
            :size="17"
          />

        </button>


        <!-- SUBMENU -->

        <div
          v-if="
            open &&
            masterProductOpen
          "
          class="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3"
        >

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

            open
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleOrder"
        >

          <div
            class="flex items-center"
            :class="
              open
                ? 'gap-3'
                : 'justify-center'
            "
          >

            <Package :size="20" />

            <span
              v-if="open"
              class="text-sm font-medium"
            >
              Order
            </span>

          </div>


          <ChevronDown
            v-if="
              open &&
              orderOpen
            "
            :size="17"
          />

          <ChevronRight
            v-if="
              open &&
              !orderOpen
            "
            :size="17"
          />

        </button>


        <!-- SUBMENU ORDER -->

        <div
          v-if="
            open &&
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
      <!-- STUDIO DESIGN / ADMIN EDITING -->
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

            open
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleDesign"
        >

          <div
            class="flex items-center"
            :class="
              open
                ? 'gap-3'
                : 'justify-center'
            "
          >

            <Palette :size="20" />

            <span
              v-if="open"
              class="text-sm font-medium"
            >
              Studio Design
            </span>

          </div>


          <ChevronDown
            v-if="
              open &&
              designOpen
            "
            :size="17"
          />

          <ChevronRight
            v-if="
              open &&
              !designOpen
            "
            :size="17"
          />

        </button>


        <!-- SUBMENU DESIGN -->

        <div
          v-if="
            open &&
            designOpen
          "
          class="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3"
        >

          <!-- ANTRIAN DESAIN -->

          <button
            v-if="can('design.view')"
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
            v-if="canDesignProcess"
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
            v-if="can('design.view')"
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
      <!-- PRODUKSI / ADMIN PRINTING -->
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

            open
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleProduction"
        >

          <div
            class="flex items-center"
            :class="
              open
                ? 'gap-3'
                : 'justify-center'
            "
          >

            <Factory :size="20" />

            <span
              v-if="open"
              class="text-sm font-medium"
            >
              Produksi
            </span>

          </div>


          <ChevronDown
            v-if="
              open &&
              productionOpen
            "
            :size="17"
          />

          <ChevronRight
            v-if="
              open &&
              !productionOpen
            "
            :size="17"
          />

        </button>


        <!-- SUBMENU PRODUKSI -->

        <div
          v-if="
            open &&
            productionOpen
          "
          class="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3"
        >

          <!-- ANTRIAN PRODUKSI -->

          <button
            v-if="can('production.view')"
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
            v-if="can('production.view')"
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


      <!-- PEMISAH MENU OPERASIONAL DAN UTILITAS -->
      <div class="mb-2 mt-6 border-t border-slate-100 px-3 pt-4">
        <p
          v-if="open"
          class="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"
        >
          Lainnya
        </p>
        <div v-else class="mx-auto h-px w-8 bg-slate-200"></div>
      </div>

      <!-- ================================================= -->
      <!-- TOOLS -->
      <!-- ================================================= -->

      <div class="mt-2">

        <button
          type="button"
          class="flex w-full items-center rounded-lg transition"
          :class="[
            isToolsActive
              ? 'text-slate-900'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',

            open
              ? 'justify-between px-3 py-2.5'
              : 'justify-center px-2 py-3'
          ]"
          @click="toggleTools"
        >

          <div
            class="flex items-center"
            :class="open ? 'gap-3' : 'justify-center'"
          >
            <Wrench :size="20" />

            <span
              v-if="open"
              class="text-sm font-medium"
            >
              Tools
            </span>
          </div>

          <ChevronDown
            v-if="open && toolsOpen"
            :size="17"
          />

          <ChevronRight
            v-if="open && !toolsOpen"
            :size="17"
          />

        </button>

        <div
          v-if="open && toolsOpen"
          class="mt-1 ml-4 space-y-1 border-l border-slate-200 pl-3"
        >

          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            :class="
              isActive('/tools/blur')
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            "
            @click="go('/tools/blur')"
          >

            <Wrench :size="17" />

            <span>
              Blur Background
            </span>

          </button>

        </div>

      </div>

    </nav>


    <!-- ===================================================== -->
    <!-- FOOTER -->
    <!-- ===================================================== -->

    <div class="shrink-0 border-t border-slate-200 p-3">

      <!-- PENGATURAN -->

      <button
        type="button"
        class="flex w-full items-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        :class="
          open
            ? 'gap-3 px-3 py-2.5'
            : 'justify-center px-2 py-3'
        "
        @click="go('/settings')"
      >

        <Settings :size="20" />

        <span
          v-if="open"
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
          open
            ? 'gap-3 px-3 py-2.5'
            : 'justify-center px-2 py-3'
        "
        @click="handleLogout"
      >

        <LogOut :size="20" />

        <span
          v-if="open"
          class="text-sm font-medium"
        >
          Logout
        </span>

      </button>

    </div>

  </aside>

</template>