<script setup lang="ts">
interface ShippingPdfPage {
  key: string
  orderId: number
  orderNumber: string
  resi: string
  courier: string
  pageNumber: number
  imageUrl: string
  loading: boolean
  error: string
}

defineProps<{
  shipping: ShippingPdfPage
}>()
</script>

<template>
  <div class="shipping-item">
    <div v-if="shipping.loading" class="shipping-loading">
      Memuat resi...
    </div>

    <div v-else-if="shipping.imageUrl" class="shipping-content">
      <img
        :src="shipping.imageUrl"
        :alt="`Resi ${shipping.orderNumber}`"
        class="shipping-image"
      />
    </div>

    <div v-else class="shipping-error">
      {{ shipping.error || 'PDF resi tidak tersedia' }}
    </div>
  </div>
</template>

<style scoped>
.shipping-item {
  width: 110mm;
  height: 80mm;

  flex: 0 0 110mm;

  overflow: hidden;

  display: flex;
  align-items: center;
  justify-content: center;

  break-inside: avoid;
  page-break-inside: avoid;
}

.shipping-content {
  width: 100%;
  height: 100%;

  display: flex;
  align-items: center;
  justify-content: center;

  overflow: hidden;

  padding: 0;
}

.shipping-image {
  width: 76mm;
  height: 110mm;

  max-width: none;
  max-height: none;

  object-fit: contain;

  display: block;

  transform: rotate(90deg);
  transform-origin: center center;

  flex-shrink: 0;

  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}

.shipping-loading,
.shipping-error {
  width: 100%;
  height: 100%;

  display: flex;
  align-items: center;
  justify-content: center;

  padding: 2mm;

  font-size: 7pt;
  color: #64748b;

  text-align: center;
}

@media print {
  .shipping-item {
    width: 110mm !important;
    height: 80mm !important;
    flex: 0 0 110mm !important;

    overflow: hidden !important;

    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }

  .shipping-content {
    width: 100% !important;
    height: 100% !important;

    display: flex !important;
    align-items: center !important;
    justify-content: center !important;

    overflow: hidden !important;
    padding: 0 !important;
  }

  .shipping-image {
    width: 76mm !important;
    height: 110mm !important;

    max-width: none !important;
    max-height: none !important;

    object-fit: contain !important;

    display: block !important;

    transform: rotate(90deg) !important;
    transform-origin: center center !important;

    print-color-adjust: exact !important;
    -webkit-print-color-adjust: exact !important;
  }
}
</style>