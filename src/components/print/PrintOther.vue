<script setup lang="ts">
interface PrintPiece {
  key: string
  imageUrl: string
  widthMm: number
  heightMm: number
  orderNumber: string
  qty: number
  copyTotal: number
  x: number
  y: number
}

defineProps<{ piece: PrintPiece }>()
</script>

<template>
  <div
    class="print-piece print-other"
    :style="{
      left: `${piece.x}mm`,
      top: `${piece.y}mm`,
      width: `${piece.widthMm}mm`,
    }"
  >
    <img
      :src="piece.imageUrl"
      :alt="piece.orderNumber"
      :style="{
        width: `${piece.widthMm}mm`,
        height: `${piece.heightMm}mm`,
      }"
    />
    <div class="print-piece-label">
      <strong>{{ piece.orderNumber }} - {{ piece.copyTotal }}</strong>
    </div>
  </div>
</template>

<style>
.print-other {
  position: absolute;
  overflow: visible;
  font-family: Arial, sans-serif;
}

.print-other img {
  display: block;
  max-width: none;
  object-fit: contain;
}

.print-other .print-piece-label {
  margin: 0;
  padding: 0;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
}

.print-other .print-piece-label strong {
  display: block;
  font-size: 5.2pt;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media print {
  .print-other {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .print-other img {
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
}
</style>
