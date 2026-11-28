<script setup lang="ts">
import PrintGanci from './PrintGanci.vue'
import PrintKipas from './PrintKipas.vue'
import PrintOther from './PrintOther.vue'
import PrintPin from './PrintPin.vue'
import PrintShippingLabel from './PrintShippingLabel.vue'

interface PrintPiece {
  key: string
  imageUrl: string
  widthMm: number
  heightMm: number
  resi: string
  courier: string
  orderNumber: string
  product: string
  sku: string
  category: string
  designNumber: number | string
  copyNumber: number
  copyTotal: number
  qty: number
  x: number
  y: number
}

interface ShippingPdfPage {
  key: string
  orderId: number
  orderNumber: string
  resi: string
  courier: string
  page: number
  pdfUrl: string
  imageUrl: string
  loading: boolean
  error: string
}

interface PrintPage {
  number: number
  pieces: PrintPiece[]
  shipping: ShippingPdfPage[]
}

defineProps<{ page: PrintPage }>()

function pieceComponent(piece: PrintPiece) {
  const value = `${piece.category} ${piece.product} ${piece.sku}`.toUpperCase()

  if (value.includes('KIPAS')) return PrintKipas
  if (value.includes('GANCI') || value.includes('GANTUNGAN')) return PrintGanci
  if (value.includes('PIN')) return PrintPin

  return PrintOther
}
</script>

<template>
  <section class="print-page">
    <div class="shipping-strip">
      <PrintShippingLabel
        v-for="(shipping, index) in page.shipping"
        :key="shipping.key"
        :shipping="shipping"
        :index="index"
      />
    </div>

    <div class="pieces-layer">
      <component
        :is="pieceComponent(piece)"
        v-for="piece in page.pieces"
        :key="piece.key"
        :piece="piece"
      />
    </div>
  </section>
</template>

<style>
.print-page {
  position: relative;
  display: block;
  width: 210mm;
  min-width: 210mm;
  max-width: 210mm;
  height: 297mm;
  min-height: 297mm;
  max-height: 297mm;
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  overflow: hidden;
  background: #fff;
  color: #0f172a;
  box-shadow: 0 8px 30px rgba(15, 23, 42, 0.12);
}

.pieces-layer {
  position: absolute;
  inset: 0;
  width: 210mm;
  height: 297mm;
  overflow: hidden;
}

.shipping-strip {
  position: absolute;
  top: 5mm;
  left: 5mm;
  right: auto;
  width: 200mm;

  display: block;
  overflow: hidden;
  font-family: Arial, sans-serif;
}

@media print {
  .print-page {
    position: relative !important;
    display: block !important;
    width: 210mm !important;
    min-width: 210mm !important;
    max-width: 210mm !important;
    height: 297mm !important;
    min-height: 297mm !important;
    max-height: 297mm !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    break-after: page;
    page-break-after: always;
  }

  .print-page:last-child {
    break-after: auto;
    page-break-after: auto;
  }

  .shipping-strip {
    display: block !important;
    position: absolute !important;
    top: 5mm !important;
    left: 5mm !important;
    right: auto !important;
    width: 200mm !important;
    height: 82mm !important;
    overflow: hidden !important;
  }
}
</style>
