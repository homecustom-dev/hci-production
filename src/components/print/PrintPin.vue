<script setup lang="ts">
interface PrintPinPiece {
  key: string
  imageUrl: string
  widthMm: number
  heightMm: number
  orderNumber: string
  copyTotal: number
  x: number
  y: number
}

defineProps<{
  piece: PrintPinPiece
}>()
</script>

<template>
  <div
    class="print-piece"
    :style="{
      left: `${piece.x}mm`,
      top: `${piece.y}mm`,
      width: `${piece.widthMm}mm`
    }"
  >
    <img
      :src="piece.imageUrl"
      :alt="piece.orderNumber"
      :style="{
        width: `${piece.widthMm}mm`,
        height: `${piece.heightMm}mm`
      }"
    />

    <div class="print-piece-label">
      <strong>
        {{ piece.orderNumber }} - {{ piece.copyTotal }}
      </strong>
    </div>
  </div>
</template>

<style scoped>
.print-piece {
  position: absolute;

  display: flex;
  flex-direction: column;
  align-items: stretch;

  overflow: visible;

  font-family: Arial, sans-serif;

  margin: 0;
  padding: 0;
}

.print-piece-label {
  margin: 0;
  padding: 0;

  min-height: 0;
  height: auto;

  display: block;

  overflow: hidden;

  border: 0;

  line-height: 1;

  white-space: nowrap;
}

.print-piece-label strong {
  display: block;

  margin: 0;
  padding: 0;

  overflow: hidden;

  font-size: 8pt;
  line-height: 1;

  white-space: nowrap;
  text-overflow: ellipsis;
}

.print-piece img {
  display: block;

  max-width: none;

  object-fit: contain;

  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}

@media print {
  .print-piece {
    position: absolute !important;

    margin: 0 !important;
    padding: 0 !important;

    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }

  .print-piece img {
    display: block !important;

    max-width: none !important;

    print-color-adjust: exact !important;
    -webkit-print-color-adjust: exact !important;
  }
}
</style>