import { createRouter, createWebHistory } from 'vue-router'

import LoginView from '@/views/auth/LoginView.vue'
import MainLayout from '@/components/layouts/MainLayout.vue'

import { useAuthStore } from '@/stores/auth'


const routes = [

  // =====================================================
  // LOGIN
  // =====================================================

  {
    path: '/login',
    name: 'login',
    component: LoginView,

    meta: {
      guest: true,
    },
  },


  // =====================================================
  // MAIN APPLICATION
  // =====================================================

  {
    path: '/',
    component: MainLayout,

    meta: {
      requiresAuth: true,
    },

    children: [

      // =================================================
      // DASHBOARD
      // =================================================

      {
        path: '',
        name: 'dashboard',
        component: () =>
          import('@/views/DashboardView.vue'),

        meta: {
          permission: 'dashboard.view',
        },
      },


      // =================================================
      // MASTER PRODUCTS
      // =================================================

      {
        path: '/master/products',
        name: 'master-products',
        component: () =>
          import('@/views/master/ProductsView.vue'),

        meta: {
          permission: 'inventory.view',
        },
      },


      // =================================================
      // MASTER PRODUCT CATEGORIES
      // =================================================

      {
        path: '/master/product-categories',
        name: 'master-product-categories',
        component: () =>
          import('@/views/master/ProductCategoriesView.vue'),

        meta: {
          permission: 'inventory.view',
        },
      },


      // =================================================
      // IMPORT ORDERS
      // =================================================

      {
        path: '/import-orders',
        name: 'import-orders',
        component: () =>
          import('@/views/orders/ImportOrdersView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      // =================================================
      // IMPORT RESI
      // =================================================

      {
        path: '/import-resi',
        name: 'import-resi',
        component: () =>
          import('@/views/orders/ImportResiView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      // =================================================
      // ORDER PRODUKSI
      // =================================================

      {
        path: 'orders',
        name: 'orders',
        component: () =>
          import('@/views/orders/ProductionOrdersView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      {
        path: 'orders/design-waiting',
        name: 'orders-design-waiting',
        component: () =>
          import('@/views/orders/ProductionOrdersView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      {
        path: 'orders/design-process',
        name: 'orders-design-process',
        component: () =>
          import('@/views/orders/ProductionOrdersView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      {
        path: 'orders/production-waiting',
        name: 'orders-production-waiting',
        component: () =>
          import('@/views/orders/ProductionOrdersView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      {
        path: 'orders/production-process',
        name: 'orders-production-process',
        component: () =>
          import('@/views/orders/ProductionOrdersView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      {
        path: 'orders/completed',
        name: 'orders-completed',
        component: () =>
          import('@/views/orders/ProductionOrdersView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      // =================================================
      // DETAIL ORDER
      // =================================================

      {
        path: 'orders/:id',
        name: 'production-order-detail',
        component: () =>
          import('@/views/orders/ProductionOrderDetailView.vue'),

        meta: {
          permission: 'sales.view',
        },
      },


      // =================================================
      // DESAIN
      // ADMIN EDITING
      // =================================================

      {
        path: 'design/queue',
        name: 'design-queue',
        component: () =>
          import('@/views/design/DesignQueueView.vue'),

        meta: {
          permission: 'design.view',
        },
      },


      {
        path: 'design/process',
        name: 'design-process',
        component: () =>
          import('@/views/design/DesignProcessView.vue'),

        meta: {
          permission: 'design.update',
        },
      },


      {
        path: 'design/results',
        name: 'design-results',
        component: () =>
          import('@/views/design/DesignResultView.vue'),

        meta: {
          permission: 'design.view',
        },
      },


      // =================================================
      // DESIGN PIN
      // =================================================

      {
        path: '/design/pin/:id',
        name: 'design-pin',
        component: () =>
          import('@/views/design/PinDesignView.vue'),

        meta: {
          requiresAuth: true,
          permission: 'design.update',
        },
      },


      // =================================================
      // DESIGN KIPAS
      // =================================================

      {
        path: '/design/kipas/:id',
        name: 'design-kipas',
        component: () =>
          import('@/views/design/KipasDesignView.vue'),

        meta: {
          requiresAuth: true,
          permission: 'design.update',
        },
      },


      // =================================================
      // DESIGN GANCI
      // =================================================

      {
        path: '/design/ganci/:id',
        name: 'design-ganci',
        component: () =>
          import('@/views/design/GanciDesignView.vue'),

        meta: {
          requiresAuth: true,
          permission: 'design.update',
        },
      },


      // =================================================
      // PRODUKSI
      // ADMIN PRINTING
      // =================================================

      {
        path: 'production/queue',
        name: 'production-queue',
        component: () =>
          import('@/views/production/ProductionQueueView.vue'),

        meta: {
          permission: 'production.view',
        },
      },


      {
        path: 'production/process',
        name: 'production-process',
        component: () =>
          import('@/views/production/ProductionProcessView.vue'),

        meta: {
          permission: 'production.update',
        },
      },


      {
        path: 'production/completed',
        name: 'production-completed',
        component: () =>
          import('@/views/production/ProductionCompletedView.vue'),

        meta: {
          permission: 'production.view',
        },
      },




      // =================================================
// TOOLS
// =================================================

{
  path: 'tools/blur',
  name: 'tools-blur',
  component: () =>
    import('@/views/tools/BlurImageView.vue'),
},


    ],
  },

]


// =====================================================
// ROUTER
// =====================================================

const router = createRouter({

  history: createWebHistory(import.meta.env.BASE_URL),

  routes,

})


// =====================================================
// AUTH GUARD
// =====================================================

router.beforeEach(async (to) => {

  const auth = useAuthStore()


  // ===================================================
  // LOGIN / GUEST
  // ===================================================

  if (to.meta.guest) {

    // Kalau sudah login,
    // jangan boleh kembali ke halaman login.

    if (auth.isAuthenticated) {

      return {
        name: 'dashboard',
      }

    }

    return true

  }


  // ===================================================
  // WAJIB LOGIN
  // ===================================================

  if (to.meta.requiresAuth) {

    // Kalau state auth belum pernah di-load,
    // cek session Laravel.

    if (!auth.initialized) {

      await auth.fetchUser()

    }


    // Tidak ada session

    if (!auth.isAuthenticated) {

      console.log(
        '[AUTH GUARD] Belum login'
      )

      return {
        name: 'login',

        query: {
          redirect: to.fullPath,
        },

      }

    }


    console.log(
      '[AUTH GUARD] Session valid'
    )

  }


  // ===================================================
  // CEK PERMISSION
  // ===================================================

  const permission =
    to.meta.permission as string | undefined


  if (permission) {

    if (!auth.hasPermission(permission)) {

      console.warn(
        '[AUTH GUARD] Permission ditolak:',
        permission
      )

      return {
        name: 'dashboard',
      }

    }

  }


  return true

})


export default router