<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertCircle } from 'lucide-vue-next'
import api from '@/services/api'
import OrderDetailHeader from '@/components/production/order-detail/OrderDetailHeader.vue'
import OrderItems from '@/components/production/order-detail/OrderItems.vue'
import OrderCustomerCard from '@/components/production/order-detail/OrderCustomerCard.vue'
import OrderMarketplaceCard from '@/components/production/order-detail/OrderMarketplaceCard.vue'
import OrderShippingCard from '@/components/production/order-detail/OrderShippingCard.vue'
import OrderActivity from '@/components/production/order-detail/OrderActivity.vue'
import OrderSummary from '@/components/production/order-detail/OrderSummary.vue'
import type {
  ApiResponse,
  EcommerceOrder,
  OrderHistory,
} from '@/components/production/order-detail/types'

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const errorMessage = ref('')
const order = ref<EcommerceOrder | null>(null)

const histories = ref<OrderHistory[]>([])
const historyLoading = ref(false)
const historyError = ref('')

const orderId = computed(() => Number(route.params.id))

const isCancelledOrder = computed(() => {
  return (
    order.value?.order_status === 'dibatalkan' ||
    order.value?.production_status === 'dibatalkan'
  )
})

const goBack = () => router.back()

const loadOrder = async () => {
  loading.value = true
  errorMessage.value = ''

  try {
    const response = await api.get<ApiResponse>(
      `/ecommerce/orders/${orderId.value}`
    )

    if (!response.data?.success) {
      throw new Error(
        response.data?.message || 'Gagal mengambil detail pesanan.'
      )
    }

    order.value = response.data.data
  } catch (error: any) {
    console.error('[PRODUCTION ORDER DETAIL ERROR]', error)

    const status = error?.response?.status

    if (status === 404) {
      errorMessage.value = 'Pesanan tidak ditemukan.'
    } else if (status === 401) {
      errorMessage.value = 'Sesi login sudah berakhir.'
    } else if (status === 403) {
      errorMessage.value =
        'Anda tidak memiliki akses ke pesanan ini.'
    } else if (error?.message === 'Network Error') {
      errorMessage.value =
        'Tidak dapat terhubung ke server Laravel.'
    } else {
      errorMessage.value =
        error?.response?.data?.message ??
        error?.message ??
        'Gagal memuat detail pesanan.'
    }
  } finally {
    loading.value = false
  }
}

const loadHistory = async () => {
  historyLoading.value = true
  historyError.value = ''

  try {
    const response = await api.get<{
      success: boolean
      data: OrderHistory[]
    }>(
      `/ecommerce/orders/${orderId.value}/history`
    )

    histories.value = response.data?.success
      ? response.data.data ?? []
      : []
  } catch (error: any) {
    console.error('[ORDER HISTORY ERROR]', error)

    historyError.value =
      error?.response?.data?.message ||
      error?.message ||
      'Gagal memuat aktivitas pesanan.'
  } finally {
    historyLoading.value = false
  }
}

onMounted(async () => {
  await loadOrder()
  await loadHistory()
})
</script>

<template>
  <div class="space-y-6">
    <!-- HEADER -->
    <OrderDetailHeader
      :order="order"
      :loading="loading"
      @back="goBack"
    />

    <!-- CANCELLED ALERT -->
    <div
      v-if="order && isCancelledOrder"
      class="rounded-2xl border border-red-200 bg-red-50 p-5"
    >
      <div class="flex items-start gap-3">
        <div
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100"
        >
          <AlertCircle class="h-5 w-5 text-red-600" />
        </div>

        <div>
          <p class="font-bold text-red-800">
            Pesanan Dibatalkan
          </p>

          <p class="mt-1 text-sm text-red-700">
            Pesanan ini sudah dibatalkan dan tidak dapat diproses kembali.
          </p>

          <p
            v-if="order.notes"
            class="mt-3 whitespace-pre-line rounded-xl border border-red-200 bg-white/60 p-3 text-sm text-red-800"
          >
            {{ order.notes }}
          </p>
        </div>
      </div>
    </div>

    <!-- LOADING -->
    <div
      v-if="loading"
      class="rounded-2xl border border-slate-200 bg-white p-10 text-center"
    >
      <div
        class="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-700"
      ></div>

      <p class="mt-4 text-sm text-slate-500">
        Memuat detail pesanan...
      </p>
    </div>

    <!-- ERROR -->
    <div
      v-else-if="errorMessage"
      class="rounded-2xl border border-red-200 bg-red-50 p-6"
    >
      <div class="flex items-start gap-3">
        <AlertCircle class="mt-0.5 h-5 w-5 text-red-600" />

        <div>
          <p class="font-semibold text-red-800">
            Gagal memuat pesanan
          </p>

          <p class="mt-1 text-sm text-red-700">
            {{ errorMessage }}
          </p>

          <button
            type="button"
            class="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            @click="loadOrder"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    </div>

    <!-- DETAIL -->
    <template v-else-if="order">
      <div
        class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]"
      >
        <!-- LEFT -->
        <div class="min-w-0 space-y-6">
          <OrderItems
            :order="order"
            :is-cancelled="isCancelledOrder"
            @reload="loadOrder"
          />

          <OrderSummary :order="order" />
        </div>

        <!-- RIGHT -->
        <aside
          class="min-w-0 space-y-4 lg:sticky lg:top-5"
        >
          <!-- CUSTOMER -->
          <OrderCustomerCard :order="order" />

          <!-- MARKETPLACE -->
          <OrderMarketplaceCard :order="order" />

          <!-- SHIPPING -->
          <OrderShippingCard
            :order="order"
            :is-cancelled="isCancelledOrder"
          />

          <!-- ACTIVITY / HISTORY -->
          <OrderActivity
            :histories="histories"
            :loading="historyLoading"
            :error="historyError"
            @reload="loadHistory"
          />
        </aside>
      </div>
    </template>
  </div>
</template>