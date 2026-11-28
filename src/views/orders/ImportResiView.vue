<script setup lang="ts">
import { ref, computed } from 'vue'
import {
  Upload,
  FileText,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  PackageCheck,
} from 'lucide-vue-next'

import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'

import api from '@/services/api'

GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url,
).toString()

interface ResiRow {
  page: number
  order_number: string
  resi: string
  courier: string
  status: 'READY' | 'MATCH' | 'NOT_FOUND' | 'ERROR'
  message?: string
}

const file = ref<File | null>(null)
const loading = ref(false)
const importing = ref(false)
const errorMessage = ref('')

const rows = ref<ResiRow[]>([])

const importedResult = ref<{
  total: number
  updated: number
  skipped: number
  errors: any[]
} | null>(null)

const fileInput = ref<HTMLInputElement | null>(null)

const totalRows = computed(() => rows.value.length)

const readyRows = computed(() =>
  rows.value.filter(
    (row) =>
      row.order_number &&
      row.resi &&
      row.status !== 'NOT_FOUND',
  ),
)

const matchedRows = computed(() =>
  rows.value.filter((row) => row.status === 'MATCH'),
)

const notFoundRows = computed(() =>
  rows.value.filter((row) => row.status === 'NOT_FOUND'),
)

const reset = () => {
  file.value = null
  rows.value = []
  errorMessage.value = ''
  importedResult.value = null

  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

const selectFile = () => {
  fileInput.value?.click()
}

const handleFile = async (event: Event) => {
  const target = event.target as HTMLInputElement

  if (!target.files || target.files.length === 0) {
    return
  }

  const selectedFile = target.files[0]

  if (
    selectedFile.type !== 'application/pdf' &&
    !selectedFile.name.toLowerCase().endsWith('.pdf')
  ) {
    errorMessage.value = 'File harus berupa PDF.'
    return
  }

  file.value = selectedFile
  errorMessage.value = ''
  importedResult.value = null

  await parsePdf(selectedFile)
}

/**
 * Normalisasi text PDF.
 *
 * Contoh PDF:
 *
 * Resi: SPXID06968980275B
 * ...
 * No.Pesanan: 26111126H7FNPE
 */
const normalizeText = (text: string) => {
  return text
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .trim()
}

/**
 * Ambil nomor pesanan berdasarkan LABEL:
 *
 * No.Pesanan:
 * No. Pesanan:
 * No Pesanan:
 *
 * BUKAN berdasarkan angka pertama yang ditemukan.
 */
const extractOrderNumber = (text: string) => {
  const patterns = [
    /No\.?\s*Pesanan\s*:\s*([A-Z0-9-]+)/i,
    /No\.?\s+Pesanan\s*:\s*([A-Z0-9-]+)/i,
    /No\s*Pesanan\s*:\s*([A-Z0-9-]+)/i,
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)

    if (match?.[1]) {
      return match[1].trim().toUpperCase()
    }
  }

  return ''
}

/**
 * Ambil resi berdasarkan LABEL:
 *
 * Resi:
 *
 * Ini penting supaya nomor HP seperti:
 * 6285691427701
 *
 * tidak pernah dianggap sebagai resi.
 */
const extractResi = (text: string) => {
  const patterns = [
    /Resi\s*:\s*([A-Z0-9-]+)/i,
    /No\.?\s*Resi\s*:\s*([A-Z0-9-]+)/i,
    /Nomor\s*Resi\s*:\s*([A-Z0-9-]+)/i,
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)

    if (match?.[1]) {
      return match[1].trim().toUpperCase()
    }
  }

  return ''
}

/**
 * Tentukan kurir dari nomor resi.
 */
const detectCourier = (resi: string) => {
  const value = resi.toUpperCase()

  if (value.startsWith('SPX')) {
    return 'SPX'
  }

  if (value.startsWith('JNE')) {
    return 'JNE'
  }

  if (value.startsWith('JT')) {
    return 'J&T'
  }

  if (value.startsWith('SICEPAT')) {
    return 'SiCepat'
  }

  if (value.startsWith('NINJA')) {
    return 'Ninja'
  }

  if (value.startsWith('ID')) {
    return 'ID Express'
  }

  return ''
}

/**
 * Validasi nomor pesanan.
 *
 * Nomor HP:
 * 6285691427701
 *
 * tidak akan diterima karena kita hanya memproses
 * value yang berasal dari field No.Pesanan.
 */
const isValidOrderNumber = (value: string) => {
  if (!value) {
    return false
  }

  return /^[A-Z0-9][A-Z0-9-]{5,50}$/i.test(value)
}

/**
 * Validasi nomor resi.
 */
const isValidResi = (value: string) => {
  if (!value) {
    return false
  }

  return /^[A-Z0-9][A-Z0-9-]{5,60}$/i.test(value)
}

/**
 * Parse 1 halaman PDF.
 */
const parsePage = async (
  pdf: any,
  pageNumber: number,
): Promise<ResiRow | null> => {
  const page = await pdf.getPage(pageNumber)

  const content = await page.getTextContent()

  const text = content.items
    .map((item: any) => item.str || '')
    .join(' ')

  const normalized = normalizeText(text)

  const orderNumber = extractOrderNumber(normalized)
  const resi = extractResi(normalized)

  /**
   * Kalau halaman tidak memiliki No.Pesanan dan Resi,
   * kemungkinan halaman tersebut bukan label resi.
   */
  if (!orderNumber && !resi) {
    return null
  }

  if (!orderNumber) {
    return {
      page: pageNumber,
      order_number: '',
      resi,
      courier: detectCourier(resi),
      status: 'ERROR',
      message: 'No.Pesanan tidak ditemukan.',
    }
  }

  if (!resi) {
    return {
      page: pageNumber,
      order_number: orderNumber,
      resi: '',
      courier: '',
      status: 'ERROR',
      message: 'Resi tidak ditemukan.',
    }
  }

  if (!isValidOrderNumber(orderNumber)) {
    return {
      page: pageNumber,
      order_number: orderNumber,
      resi,
      courier: detectCourier(resi),
      status: 'ERROR',
      message: 'Format No.Pesanan tidak valid.',
    }
  }

  if (!isValidResi(resi)) {
    return {
      page: pageNumber,
      order_number: orderNumber,
      resi,
      courier: detectCourier(resi),
      status: 'ERROR',
      message: 'Format resi tidak valid.',
    }
  }

  return {
    page: pageNumber,
    order_number: orderNumber,
    resi,
    courier: detectCourier(resi),
    status: 'READY',
  }
}

/**
 * Parse seluruh PDF.
 */
const parsePdf = async (pdfFile: File) => {
  loading.value = true
  errorMessage.value = ''
  rows.value = []

  try {
    const buffer = await pdfFile.arrayBuffer()

    const pdf = await getDocument({
      data: buffer,
    }).promise

    const parsedRows: ResiRow[] = []

    for (let page = 1; page <= pdf.numPages; page++) {
      const result = await parsePage(pdf, page)

      if (result) {
        parsedRows.push(result)
      }
    }

    /**
     * Hindari duplikat:
     * satu order + satu resi hanya sekali.
     */
    const uniqueRows = new Map<string, ResiRow>()

    for (const row of parsedRows) {
      const key = `${row.order_number}|${row.resi}`

      if (!uniqueRows.has(key)) {
        uniqueRows.set(key, row)
      }
    }

    rows.value = Array.from(uniqueRows.values())

    if (rows.value.length === 0) {
      errorMessage.value =
        'Tidak ditemukan No.Pesanan dan Resi pada PDF.'
    }
  } catch (error) {
    console.error(error)

    errorMessage.value =
      'PDF gagal dibaca. Pastikan file merupakan PDF resi Shopee yang memiliki teks.'
  } finally {
    loading.value = false
  }
}

/**
 * Import resi ke Laravel.
 *
 * Backend yang digunakan:
 * POST /ecommerce/orders/import-resi
 *
 * Backend akan mencari:
 * ecommerce_orders.order_number
 *
 * lalu meng-update:
 * resi
 * courier
 */
const importResi = async () => {
  errorMessage.value = ''
  importedResult.value = null

  const validRows = rows.value.filter(
    (row) =>
      row.order_number &&
      row.resi &&
      row.status !== 'ERROR',
  )

  if (validRows.length === 0) {
    errorMessage.value =
      'Tidak ada data resi yang valid untuk diimport.'
    return
  }

  // Pastikan PDF masih tersedia
  if (!file.value) {
    errorMessage.value =
      'File PDF tidak ditemukan. Silakan upload ulang PDF resi.'
    return
  }

  importing.value = true

  try {
    const formData = new FormData()

    // PDF asli yang diupload
    formData.append('pdf', file.value)

    // Data hasil pembacaan PDF
    validRows.forEach((row, index) => {
      formData.append(
        `rows[${index}][order_number]`,
        row.order_number,
      )

      formData.append(
        `rows[${index}][resi]`,
        row.resi,
      )

      formData.append(
        `rows[${index}][courier]`,
        row.courier || '',
      )

      formData.append(
        `rows[${index}][page]`,
        String(row.page || 1),
      )
    })

    const response = await api.post(
      '/ecommerce/orders/import-resi',
      formData,
    )

    const data = response.data

    importedResult.value = {
      total:
        data.summary?.total ??
        validRows.length,

      updated:
        data.summary?.updated ??
        0,

      skipped:
        data.summary?.skipped ??
        0,

      errors:
        data.errors ??
        [],
    }

    /**
     * Tandai hasil berdasarkan response backend.
     */
    const backendErrors = Array.isArray(data.errors)
      ? data.errors
      : []

    for (const row of rows.value) {
      const error = backendErrors.find(
        (item: any) =>
          String(item.order_number || '').toUpperCase() ===
          String(row.order_number || '').toUpperCase(),
      )

      if (error) {
        row.status = 'NOT_FOUND'
        row.message =
          error.message || 'Pesanan tidak ditemukan.'
      } else if (
        validRows.some(
          (item) =>
            item.order_number === row.order_number &&
            item.resi === row.resi,
        )
      ) {
        row.status = 'MATCH'
        row.message = 'Resi berhasil dihubungkan.'
      }
    }

  } catch (error: any) {
    console.error(
      'IMPORT RESI ERROR:',
      error?.response?.data || error
    )

    errorMessage.value =
      error?.response?.data?.message ||
      error?.message ||
      'Import resi gagal.'
  } finally {
    importing.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 p-6">

    <!-- HEADER -->
    <div class="mb-6 flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">
          Import Resi
        </h1>

        <p class="mt-1 text-sm text-slate-500">
          Import resi dari PDF Shopee dan hubungkan ke pesanan yang sudah ada.
        </p>
      </div>

      <button
        v-if="file || rows.length"
        type="button"
        class="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        @click="reset"
      >
        <RefreshCw :size="17" />
        Reset
      </button>
    </div>

    <!-- ERROR -->
    <div
      v-if="errorMessage"
      class="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >
      <XCircle class="mt-0.5 shrink-0" :size="20" />

      <div>
        <p class="font-semibold">
          Terjadi kesalahan
        </p>

        <p class="mt-1">
          {{ errorMessage }}
        </p>
      </div>
    </div>

    <!-- UPLOAD -->
    <div
      class="mb-6 rounded-2xl border border-slate-200 bg-white p-6 "
    >
      <div
        class="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 px-6 py-12 text-center transition hover:border-slate-400"
      >
        <div
          class="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100"
        >
          <FileText
            v-if="!loading"
            :size="28"
            class="text-slate-600"
          />

          <Loader2
            v-else
            :size="28"
            class="animate-spin text-slate-600"
          />
        </div>

        <h2 class="text-base font-semibold text-slate-900">
          {{ loading ? 'Membaca PDF...' : 'Upload PDF Resi' }}
        </h2>

        <p class="mt-1 max-w-md text-sm text-slate-500">
          Gunakan PDF resi Shopee Seller Centre.
          Sistem akan mengambil No.Pesanan dan Resi berdasarkan labelnya.
        </p>

        <input
          ref="fileInput"
          type="file"
          accept=".pdf,application/pdf"
          class="hidden"
          @change="handleFile"
        />

        <button
          type="button"
          :disabled="loading"
          class="mt-5 flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          @click="selectFile"
        >
          <Upload :size="17" />
          Pilih PDF
        </button>

        <p
          v-if="file"
          class="mt-4 text-xs text-slate-500"
        >
          File:
          <span class="font-medium text-slate-700">
            {{ file.name }}
          </span>
        </p>
      </div>
    </div>

    <!-- SUMMARY -->
    <div
      v-if="rows.length"
      class="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4"
    >
      <div
        class="rounded-xl border border-slate-200 bg-white p-4 "
      >
        <p class="text-xs font-medium uppercase tracking-wide text-slate-400">
          Total
        </p>

        <p class="mt-1 text-2xl font-bold text-slate-900">
          {{ totalRows }}
        </p>
      </div>

      <div
        class="rounded-xl border border-slate-200 bg-white p-4 "
      >
        <p class="text-xs font-medium uppercase tracking-wide text-slate-400">
          Siap Import
        </p>

        <p class="mt-1 text-2xl font-bold text-slate-900">
          {{ readyRows.length }}
        </p>
      </div>

      <div
        class="rounded-xl border border-slate-200 bg-white p-4 "
      >
        <p class="text-xs font-medium uppercase tracking-wide text-slate-400">
          Berhasil
        </p>

        <p class="mt-1 text-2xl font-bold text-green-600">
          {{ matchedRows.length }}
        </p>
      </div>

      <div
        class="rounded-xl border border-slate-200 bg-white p-4 "
      >
        <p class="text-xs font-medium uppercase tracking-wide text-slate-400">
          Tidak Ditemukan
        </p>

        <p class="mt-1 text-2xl font-bold text-red-600">
          {{ notFoundRows.length }}
        </p>
      </div>
    </div>

    <!-- PREVIEW -->
    <div
      v-if="rows.length"
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white "
    >
      <!-- TABLE HEADER -->
      <div
        class="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between"
      >
        <div>
          <h2 class="font-semibold text-slate-900">
            Preview Resi
          </h2>

          <p class="mt-1 text-xs text-slate-500">
            Data diambil berdasarkan label No.Pesanan dan Resi pada PDF.
          </p>
        </div>

        <button
          type="button"
          :disabled="importing || readyRows.length === 0"
          class="flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          @click="importResi"
        >
          <Loader2
            v-if="importing"
            :size="17"
            class="animate-spin"
          />

          <PackageCheck
            v-else
            :size="17"
          />

          {{ importing ? 'Mengimport...' : 'Import Resi' }}
        </button>
      </div>

      <!-- TABLE -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[900px] text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50">
              <th class="px-5 py-3 text-left font-semibold text-slate-600">
                #
              </th>

              <th class="px-5 py-3 text-left font-semibold text-slate-600">
                Halaman
              </th>

              <th class="px-5 py-3 text-left font-semibold text-slate-600">
                No. Pesanan
              </th>

              <th class="px-5 py-3 text-left font-semibold text-slate-600">
                Resi
              </th>

              <th class="px-5 py-3 text-left font-semibold text-slate-600">
                Kurir
              </th>

              <th class="px-5 py-3 text-left font-semibold text-slate-600">
                Status
              </th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="(row, index) in rows"
              :key="`${row.page}-${row.order_number}-${row.resi}`"
              class="border-b border-slate-100 last:border-0"
            >
              <td class="px-5 py-4 text-slate-500">
                {{ index + 1 }}
              </td>

              <td class="px-5 py-4 text-slate-500">
                {{ row.page }}
              </td>

              <td class="px-5 py-4">
                <span
                  class="font-mono text-sm font-semibold text-slate-900"
                >
                  {{ row.order_number || '-' }}
                </span>
              </td>

              <td class="px-5 py-4">
                <span
                  class="font-mono text-sm font-semibold text-slate-900"
                >
                  {{ row.resi || '-' }}
                </span>
              </td>

              <td class="px-5 py-4">
                <span
                  v-if="row.courier"
                  class="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700"
                >
                  {{ row.courier }}
                </span>

                <span v-else class="text-slate-400">
                  -
                </span>
              </td>

              <td class="px-5 py-4">
                <!-- READY -->
                <span
                  v-if="row.status === 'READY'"
                  class="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700"
                >
                  <CheckCircle2 :size="14" />
                  Siap Import
                </span>

                <!-- MATCH -->
                <span
                  v-else-if="row.status === 'MATCH'"
                  class="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700"
                >
                  <CheckCircle2 :size="14" />
                  Berhasil
                </span>

                <!-- NOT FOUND -->
                <span
                  v-else-if="row.status === 'NOT_FOUND'"
                  class="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"
                >
                  <XCircle :size="14" />
                  Tidak Ditemukan
                </span>

                <!-- ERROR -->
                <span
                  v-else
                  class="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700"
                >
                  <XCircle :size="14" />
                  {{ row.message || 'Error' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- RESULT -->
      <div
        v-if="importedResult"
        class="border-t border-slate-200 bg-slate-50 p-5"
      >
        <div class="flex items-start gap-3">
          <CheckCircle2
            class="mt-0.5 text-green-600"
            :size="20"
          />

          <div>
            <p class="font-semibold text-slate-900">
              Import resi selesai
            </p>

            <p class="mt-1 text-sm text-slate-600">
              Total:
              <strong>{{ importedResult.total }}</strong>
              &nbsp;|&nbsp;

              Berhasil:
              <strong class="text-green-600">
                {{ importedResult.updated }}
              </strong>

              &nbsp;|&nbsp;

              Dilewati:
              <strong class="text-red-600">
                {{ importedResult.skipped }}
              </strong>
            </p>
          </div>
        </div>
      </div>
    </div>

  </div>
</template>