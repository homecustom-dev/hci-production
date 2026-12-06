<script setup lang="ts">
interface PrintPiece {
  key: string
  imageUrl: string
  frontImageUrl?: string
  backImageUrl?: string
  sideWidthMm?: number
  widthMm: number
  heightMm: number
  shape?: string
  orderNumber: string
  copyTotal: number
  x: number
  y: number
}

const props = defineProps<{ piece: PrintPiece }>()
</script>

<template>
  <div
    class="print-piece print-ganci"
    :style="{
      left: `${piece.x}mm`,
      top: `${piece.y}mm`,
      width: `${piece.widthMm}mm`,
    }"
  >
    <div class="ganci-pair">
      <div
        class="ganci-side"
        :class="{ 'ganci-circle': piece.shape === 'circle' }"
        :style="{
          width: `${piece.sideWidthMm || piece.widthMm / 2}mm`,
          height: `${piece.heightMm}mm`,
        }"
      >
        <img :src="piece.frontImageUrl || piece.imageUrl" :alt="`${piece.orderNumber} - DEPAN`" />
      </div>

      <div
        class="ganci-side"
        :class="{ 'ganci-circle': piece.shape === 'circle' }"
        :style="{
          width: `${piece.sideWidthMm || piece.widthMm / 2}mm`,
          height: `${piece.heightMm}mm`,
        }"
      >
        <img :src="piece.backImageUrl || piece.imageUrl" :alt="`${piece.orderNumber} - BELAKANG`" />
      </div>
    </div>

    <div class="print-piece-label">
      <strong>{{ piece.orderNumber }} - {{ piece.copyTotal }}</strong>
    </div>
  </div>
</template>

<style>
.print-ganci {
  position: absolute;
  overflow: visible;
  font-family: Arial, sans-serif;
}

.print-ganci .ganci-pair {
  display: flex;
  align-items: flex-start;
  gap: 2mm;
}

.print-ganci .ganci-side {
  box-sizing: border-box;
  flex: 0 0 auto;
  overflow: hidden;
  border: 0.25mm dashed #111;
  background: transparent;
}

.print-ganci .ganci-side.ganci-circle {
  border-radius: 50%;
}

.print-ganci .ganci-side img {
  display: block;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: contain;
}

.print-ganci .print-piece-label {
  width: 100%;
  margin: 0;
  padding: 0;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
}

.print-ganci .print-piece-label strong {
  display: block;
  font-size: 5.2pt;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media print {
  .print-ganci,
  .print-ganci .ganci-side {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .print-ganci img {
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
}
</style>
