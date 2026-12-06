<script setup lang="ts">
interface PrintPiece {
  key?: string
  imageUrl: string

  orderNumber?: string
  resi?: string

  // Jumlah total item dalam pesanan
  orderItemQty?: number

  // Data lama tetap dipertahankan
  copyNumber?: number
  copyTotal?: number
  qty?: number
}

const props = defineProps<{
  piece: PrintPiece
}>()

const orderNumber = props.piece.orderNumber?.trim() || '-'
const resi = props.piece.resi?.trim() || '-'

const qty =
  Number(props.piece.orderItemQty) > 0
    ? Number(props.piece.orderItemQty)
    : 1
</script>

<template>
  <div class="print-page">

    <!-- GAMBAR PNG DARI KIPAS DESIGN -->
    <img
      class="print-image"
      :src="props.piece.imageUrl"
      alt="Kipas"
    />

    <!-- LABEL PALING BAWAH A4 -->
    <div class="print-label">

      <div class="print-label__row">
        <span class="label-value">{{ orderNumber }}</span> - 
        <span class="label-value">{{ resi }}</span> -
        <span class="label-value">{{ qty }}</span>
      </div>

    </div>

  </div>
</template>

<style scoped>
/*
|--------------------------------------------------------------------------
| A4
|--------------------------------------------------------------------------
*/

.print-page {
  width: 210mm;
  height: 297mm;

  margin: 0;
  padding: 0;

  position: relative;

  box-sizing: border-box;

  overflow: hidden;

  background: #fff;

  page-break-after: always;
  break-after: page;
}


/*
|--------------------------------------------------------------------------
| GAMBAR
|--------------------------------------------------------------------------
|
| PNG langsung dari KipasDesignView.
|
| Lebar 190mm.
| Tinggi otomatis mengikuti rasio PNG.
|
*/

.print-image {
  display: block;

  width: 202mm;
  height: auto;

  max-width: none;
  max-height: none;

  margin: 0;
  padding: 0;

  position: absolute;

  left: 50%;
  top: 3mm;

  transform: translateX(-50%);
}


/*
|--------------------------------------------------------------------------
| LABEL PALING BAWAH
|--------------------------------------------------------------------------
*/

.print-label {
  position: absolute;

  left: 50%;

  /*
   * Posisi dari bawah A4.
   */
  bottom: 4mm;

  transform: translateX(-50%);

  width: 190mm;

  display: flex;

  flex-direction: column;

  align-items: center;

  justify-content: center;

  text-align: center;

  font-family:
    Arial,
    Helvetica,
    sans-serif;

  color: #000;

  line-height: 1.15;

  box-sizing: border-box;

  padding: 0;

  /*
   * Pastikan label tidak ikut
   * memengaruhi posisi gambar.
   */
  z-index: 10;
}


/*
|--------------------------------------------------------------------------
| BARIS LABEL
|--------------------------------------------------------------------------
*/

.print-label__row {
  display: flex;

  align-items: center;

  justify-content: center;

  gap: 1mm;

  width: 100%;

  margin-bottom: 0mm;

  text-align: center;
}


/*
|--------------------------------------------------------------------------
| BARIS TERAKHIR
|--------------------------------------------------------------------------
*/

.print-label__row:last-child {
  margin-bottom: 0;
}


/*
|--------------------------------------------------------------------------
| JUDUL
|--------------------------------------------------------------------------
*/

.label-title {
  font-size: 4.2mm;

  font-weight: 900;

  white-space: nowrap;
}


/*
|--------------------------------------------------------------------------
| VALUE
|--------------------------------------------------------------------------
*/

.label-value {
  font-size: 4.2mm;

  font-weight: 900;

  white-space: nowrap;

  max-width: 150mm;

  overflow: hidden;

  text-overflow: ellipsis;
}


/*
|--------------------------------------------------------------------------
| PRINT
|--------------------------------------------------------------------------
*/

@media print {

  @page {
    size: A4 portrait;
    margin: 0;
  }

  html,
  body {
    width: 210mm !important;
    height: 297mm !important;

    margin: 0 !important;
    padding: 0 !important;
  }

  .print-page {
    width: 210mm !important;
    height: 297mm !important;

    margin: 0 !important;
    padding: 0 !important;

    position: relative !important;

    overflow: hidden !important;

    page-break-after: always !important;
    break-after: page !important;

    background: #fff !important;
  }

  /*
  |--------------------------------------------------------------------------
  | GAMBAR
  |--------------------------------------------------------------------------
  */

  .print-image {
    position: absolute !important;

    width: 202mm !important;
    height: auto !important;

    max-width: none !important;
    max-height: none !important;

    left: 50% !important;
    top: 3mm !important;

    transform: translateX(-50%) !important;

    margin: 0 !important;
    padding: 0 !important;

    print-color-adjust: exact !important;
    -webkit-print-color-adjust: exact !important;
  }

  /*
  |--------------------------------------------------------------------------
  | LABEL PALING BAWAH
  |--------------------------------------------------------------------------
  */

  .print-label {
    position: absolute !important;

    left: 50% !important;

    bottom: 8mm !important;

    transform: translateX(-50%) !important;

    width: 190mm !important;

    display: flex !important;

    flex-direction: column !important;

    align-items: center !important;

    justify-content: center !important;

    text-align: center !important;


    color: #000 !important;

    padding: 0 !important;

    z-index: 10 !important;
  }

  .print-label__row {
    justify-content: center !important;

    text-align: center !important;
  }

  .label-title,
  .label-value {
    text-align: center !important;
  }
}
</style>