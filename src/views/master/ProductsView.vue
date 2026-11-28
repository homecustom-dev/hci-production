<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Package,
  Filter,
  X,
} from 'lucide-vue-next'
import api from '@/services/api'

/* -------------------------------------------------------------------------- */
/* TYPES                                                                      */
/* -------------------------------------------------------------------------- */

interface ProductCategory {
  id: number
  name: string
  code: string
  description?: string | null
  status: boolean
  products_count?: number
}

interface Product {
  id: number
  category_id?: number | null
  store_id?: number | null
  marketplace?: string | null
  name: string
  sku?: string | null
  description?: string | null
  status: boolean
  category?: ProductCategory | null
  created_at?: string
  updated_at?: string
}

/* -------------------------------------------------------------------------- */
/* STATE                                                                      */
/* -------------------------------------------------------------------------- */

const products = ref<Product[]>([])
const categories = ref<ProductCategory[]>([])

const loading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const search = ref('')
const marketplaceFilter = ref('')
const categoryFilter = ref('')
const statusFilter = ref('')

const showModal = ref(false)
const editingProduct = ref<Product | null>(null)

/* -------------------------------------------------------------------------- */
/* FORM                                                                       */
/* -------------------------------------------------------------------------- */

const form = ref({
  category_id: '',
  store_id: '',
  marketplace: '',
  name: '',
  sku: '',
  description: '',
  status: true,
})

/* -------------------------------------------------------------------------- */
/* COMPUTED                                                                   */
/* -------------------------------------------------------------------------- */

const filteredProducts = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  return products.value.filter((product) => {
    const matchesSearch =
      keyword === '' ||
      product.name.toLowerCase().includes(keyword) ||
      String(product.sku ?? '').toLowerCase().includes(keyword)

    const matchesMarketplace =
      marketplaceFilter.value === '' ||
      product.marketplace === marketplaceFilter.value

    const matchesCategory =
      categoryFilter.value === '' ||
      String(product.category_id ?? '') === categoryFilter.value

    const matchesStatus =
      statusFilter.value === '' ||
      String(product.status) === statusFilter.value

    return (
      matchesSearch &&
      matchesMarketplace &&
      matchesCategory &&
      matchesStatus
    )
  })
})

const activeProductCount = computed(() => {
  return products.value.filter((product) => product.status).length
})

/* -------------------------------------------------------------------------- */
/* HELPERS                                                                    */
/* -------------------------------------------------------------------------- */

function showSuccess(message: string) {
  successMessage.value = message

  setTimeout(() => {
    successMessage.value = ''
  }, 3000)
}

function resetForm() {
  form.value = {
    category_id: '',
    store_id: '',
    marketplace: '',
    name: '',
    sku: '',
    description: '',
    status: true,
  }
}

function openCreateModal() {
  editingProduct.value = null
  resetForm()
  errorMessage.value = ''
  showModal.value = true
}

function openEditModal(product: Product) {
  editingProduct.value = product

  form.value = {
    category_id:
      product.category_id != null
        ? String(product.category_id)
        : '',

    store_id:
      product.store_id != null
        ? String(product.store_id)
        : '',

    marketplace: product.marketplace ?? '',
    name: product.name ?? '',
    sku: product.sku ?? '',
    description: product.description ?? '',
    status: product.status ?? true,
  }

  errorMessage.value = ''
  showModal.value = true
}

function closeModal() {
  if (saving.value) return

  showModal.value = false
  editingProduct.value = null
  resetForm()
}

/* -------------------------------------------------------------------------- */
/* LOAD CATEGORIES                                                            */
/* -------------------------------------------------------------------------- */

async function loadCategories() {
  try {
    const response = await api.get(
      '/ecommerce/product-categories'
    )

    if (response.data?.success) {
      categories.value = response.data.data ?? []
    } else {
      categories.value = []
    }
  } catch (error: any) {
    console.error(
      '[MASTER PRODUCTS] Gagal memuat kategori:',
      error
    )

    errorMessage.value =
      error?.response?.data?.message ||
      'Gagal memuat kategori produk.'
  }
}

/* -------------------------------------------------------------------------- */
/* LOAD PRODUCTS                                                              */
/* -------------------------------------------------------------------------- */

async function loadProducts() {
  loading.value = true
  errorMessage.value = ''

  try {
    const params: Record<string, string> = {}

    if (search.value.trim()) {
      params.search = search.value.trim()
    }

    if (marketplaceFilter.value) {
      params.marketplace = marketplaceFilter.value
    }

    if (categoryFilter.value) {
      params.category_id = categoryFilter.value
    }

    if (statusFilter.value !== '') {
      params.status = statusFilter.value
    }

    const response = await api.get(
      '/ecommerce/products',
      {
        params,
      }
    )

    if (response.data?.success) {
      products.value = response.data.data ?? []
    } else {
      products.value = []
      throw new Error(
        response.data?.message ||
          'Format response produk tidak dikenali.'
      )
    }
  } catch (error: any) {
    console.error(
      '[MASTER PRODUCTS] Gagal memuat produk:',
      error
    )

    if (error?.response?.status === 401) {
      errorMessage.value =
        'Sesi login tidak valid atau sudah berakhir.'
    } else if (error?.response?.status === 403) {
      errorMessage.value =
        'Akses ke data produk ditolak oleh server Laravel.'
    } else if (error?.response?.status === 404) {
      errorMessage.value =
        'Endpoint /api/ecommerce/products tidak ditemukan.'
    } else if (error?.response?.status >= 500) {
      errorMessage.value =
        error?.response?.data?.message ||
        'Laravel mengalami kesalahan saat mengambil data produk.'
    } else if (
      error?.message === 'Network Error'
    ) {
      errorMessage.value =
        'Tidak dapat terhubung ke server Laravel.'
    } else {
      errorMessage.value =
        error?.response?.data?.message ||
        error?.message ||
        'Gagal memuat data produk.'
    }
  } finally {
    loading.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* LOAD ALL                                                                   */
/* -------------------------------------------------------------------------- */

async function loadAll() {
  loading.value = true
  errorMessage.value = ''

  try {
    await Promise.all([
      loadCategories(),
      loadProducts(),
    ])
  } finally {
    loading.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* SAVE PRODUCT                                                               */
/* -------------------------------------------------------------------------- */

async function saveProduct() {
  if (!form.value.name.trim()) {
    errorMessage.value = 'Nama produk wajib diisi.'
    return
  }

  saving.value = true
  errorMessage.value = ''

  try {
    const payload = {
      category_id:
        form.value.category_id !== ''
          ? Number(form.value.category_id)
          : null,

      store_id:
        form.value.store_id !== ''
          ? Number(form.value.store_id)
          : null,

      marketplace:
        form.value.marketplace || null,

      name: form.value.name.trim(),

      sku:
        form.value.sku.trim() || null,

      description:
        form.value.description.trim() || null,

      status: form.value.status,
    }

    if (editingProduct.value) {
      await api.put(
        `/ecommerce/products/${editingProduct.value.id}`,
        payload
      )

      showSuccess('Produk berhasil diperbarui.')
    } else {
      await api.post(
        '/ecommerce/products',
        payload
      )

      showSuccess('Produk berhasil ditambahkan.')
    }

    closeModal()
    await loadProducts()
  } catch (error: any) {
    console.error(
      '[MASTER PRODUCTS] Gagal menyimpan produk:',
      error
    )

    if (error?.response?.status === 422) {
      const validationErrors =
        error?.response?.data?.errors

      if (validationErrors) {
        const firstError =
          Object.values(validationErrors)
            .flat()
            .at(0)

        errorMessage.value =
          String(firstError ?? 'Data produk tidak valid.')
      } else {
        errorMessage.value =
          error?.response?.data?.message ||
          'Data produk tidak valid.'
      }
    } else {
      errorMessage.value =
        error?.response?.data?.message ||
        error?.message ||
        'Gagal menyimpan produk.'
    }
  } finally {
    saving.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* DELETE PRODUCT                                                             */
/* -------------------------------------------------------------------------- */

async function deleteProduct(product: Product) {
  const confirmed = window.confirm(
    `Hapus produk "${product.name}"?`
  )

  if (!confirmed) return

  errorMessage.value = ''

  try {
    await api.delete(
      `/ecommerce/products/${product.id}`
    )

    showSuccess('Produk berhasil dihapus.')
    await loadProducts()
  } catch (error: any) {
    console.error(
      '[MASTER PRODUCTS] Gagal menghapus produk:',
      error
    )

    errorMessage.value =
      error?.response?.data?.message ||
      'Produk tidak dapat dihapus.'
  }
}

/* -------------------------------------------------------------------------- */
/* FORMATTERS                                                                 */
/* -------------------------------------------------------------------------- */

function formatMarketplace(
  marketplace?: string | null
): string {
  if (!marketplace) return '-'

  switch (marketplace.toLowerCase()) {
    case 'shopee':
      return 'Shopee'

    case 'tiktok_shop':
    case 'tiktok shop':
    case 'tiktok':
      return 'TikTok Shop'

    case 'tokopedia':
      return 'Tokopedia'

    case 'lazada':
      return 'Lazada'

    default:
      return marketplace
  }
}

/* -------------------------------------------------------------------------- */
/* LIFECYCLE                                                                  */
/* -------------------------------------------------------------------------- */

onMounted(() => {
  loadAll()
})
</script>

<template>
  <div class="space-y-6">

    <!-- HEADER -->
    <div
      class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
    >
      <div class="flex items-center gap-3">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white"
        >
          <Package :size="21" />
        </div>

        <div>
          <h1 class="text-2xl font-bold text-slate-900">
            Master Produk
          </h1>

          <p class="mt-1 text-sm text-slate-500">
            Kelola data produk yang digunakan dalam proses
            order dan produksi.
          </p>
        </div>
      </div>

      <div class="flex gap-2">
        <button
          type="button"
          :disabled="loading"
          @click="loadAll"
          class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700  transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            :size="16"
            :class="{ 'animate-spin': loading }"
          />

          Refresh
        </button>

        <button
          type="button"
          @click="openCreateModal"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white  transition hover:bg-slate-800"
        >
          <Plus :size="17" />
          Tambah Produk
        </button>
      </div>
    </div>

    <!-- SUCCESS -->
    <div
      v-if="successMessage"
      class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
    >
      {{ successMessage }}
    </div>

    <!-- ERROR -->
    <div
      v-if="errorMessage"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="font-semibold">
            Gagal memuat data
          </p>

          <p class="mt-1">
            {{ errorMessage }}
          </p>
        </div>

        <button
          type="button"
          @click="errorMessage = ''"
          class="text-red-400 hover:text-red-600"
        >
          <X :size="18" />
        </button>
      </div>
    </div>

    <!-- SUMMARY -->
    <div
      class="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <p class="text-sm text-slate-500">
          Total Produk
        </p>

        <p class="mt-2 text-2xl font-bold text-slate-900">
          {{ products.length }}
        </p>
      </div>

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <p class="text-sm text-slate-500">
          Produk Aktif
        </p>

        <p class="mt-2 text-2xl font-bold text-emerald-600">
          {{ activeProductCount }}
        </p>
      </div>

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <p class="text-sm text-slate-500">
          Kategori
        </p>

        <p class="mt-2 text-2xl font-bold text-blue-600">
          {{ categories.length }}
        </p>
      </div>
    </div>

    <!-- FILTER -->
    <div
      class="rounded-2xl border border-slate-200 bg-white p-5 "
    >
      <div
        class="flex flex-col gap-4 xl:flex-row xl:items-center"
      >

        <!-- SEARCH -->
        <div class="relative flex-1">
          <Search
            :size="19"
            class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            v-model="search"
            type="text"
            placeholder="Cari nama produk atau SKU..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
          />
        </div>

        <!-- MARKETPLACE -->
        <select
          v-model="marketplaceFilter"
          class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-slate-400"
        >
          <option value="">
            Semua Marketplace
          </option>

          <option value="shopee">
            Shopee
          </option>

          <option value="tiktok_shop">
            TikTok Shop
          </option>

          <option value="tokopedia">
            Tokopedia
          </option>

          <option value="lazada">
            Lazada
          </option>
        </select>

        <!-- CATEGORY -->
        <select
          v-model="categoryFilter"
          class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-slate-400"
        >
          <option value="">
            Semua Kategori
          </option>

          <option
            v-for="category in categories"
            :key="category.id"
            :value="String(category.id)"
          >
            {{ category.name }}
          </option>
        </select>

        <!-- STATUS -->
        <select
          v-model="statusFilter"
          class="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-slate-400"
        >
          <option value="">
            Semua Status
          </option>

          <option value="true">
            Aktif
          </option>

          <option value="false">
            Nonaktif
          </option>
        </select>

      </div>
    </div>

    <!-- TABLE -->
    <div
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white "
    >
      <div
        class="border-b border-slate-200 px-6 py-5"
      >
        <div
          class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 class="text-base font-bold text-slate-900">
              Daftar Produk
            </h2>

            <p class="mt-1 text-sm text-slate-500">
              {{ filteredProducts.length }} produk ditemukan
            </p>
          </div>

          <div
            v-if="loading"
            class="flex items-center gap-2 text-sm text-slate-500"
          >
            <RefreshCw
              :size="15"
              class="animate-spin"
            />

            Memuat data...
          </div>
        </div>
      </div>

      <!-- LOADING -->
      <div
        v-if="loading && products.length === 0"
        class="px-6 py-16 text-center"
      >
        <RefreshCw
          :size="35"
          class="mx-auto animate-spin text-slate-300"
        />

        <p class="mt-4 font-semibold text-slate-700">
          Memuat produk
        </p>

        <p class="mt-1 text-sm text-slate-400">
          Mengambil data dari server Laravel...
        </p>
      </div>

      <!-- TABLE -->
      <div
        v-else
        class="overflow-x-auto"
      >
        <table class="w-full min-w-[1100px]">
          <thead>
            <tr
              class="border-b border-slate-200 bg-slate-50"
            >
              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Produk
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                SKU
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Kategori
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Marketplace
              </th>

              <th
                class="px-5 py-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Status
              </th>

              <th
                class="px-5 py-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Aksi
              </th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="product in filteredProducts"
              :key="product.id"
              class="border-b border-slate-100 transition hover:bg-slate-50"
            >
              <!-- PRODUCT -->
              <td class="px-5 py-5">
                <div class="flex items-center gap-3">
                  <div
                    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100"
                  >
                    <Package
                      :size="18"
                      class="text-slate-500"
                    />
                  </div>

                  <div>
                    <div
                      class="font-semibold text-slate-800"
                    >
                      {{ product.name }}
                    </div>

                    <div
                      v-if="product.description"
                      class="mt-1 max-w-[300px] truncate text-xs text-slate-400"
                    >
                      {{ product.description }}
                    </div>
                  </div>
                </div>
              </td>

              <!-- SKU -->
              <td class="px-5 py-5">
                <span
                  class="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  {{ product.sku || '-' }}
                </span>
              </td>

              <!-- CATEGORY -->
              <td class="px-5 py-5">
                <span class="text-sm text-slate-700">
                  {{ product.category?.name || '-' }}
                </span>
              </td>

              <!-- MARKETPLACE -->
              <td class="px-5 py-5">
                <span class="text-sm text-slate-700">
                  {{
                    formatMarketplace(
                      product.marketplace
                    )
                  }}
                </span>
              </td>

              <!-- STATUS -->
              <td class="px-5 py-5 text-center">
                <span
                  v-if="product.status"
                  class="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                >
                  Aktif
                </span>

                <span
                  v-else
                  class="inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-500"
                >
                  Nonaktif
                </span>
              </td>

              <!-- ACTION -->
              <td class="px-5 py-5">
                <div
                  class="flex items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    @click="openEditModal(product)"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    <Pencil :size="14" />
                    Edit
                  </button>

                  <button
                    type="button"
                    @click="deleteProduct(product)"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 :size="14" />
                    Hapus
                  </button>
                </div>
              </td>
            </tr>

            <!-- EMPTY -->
            <tr
              v-if="
                !loading &&
                filteredProducts.length === 0
              "
            >
              <td
                colspan="6"
                class="px-6 py-16 text-center"
              >
                <Package
                  :size="40"
                  class="mx-auto text-slate-300"
                />

                <p
                  class="mt-3 font-semibold text-slate-700"
                >
                  Tidak ada produk
                </p>

                <p
                  class="mt-1 text-sm text-slate-400"
                >
                  Belum ada produk yang sesuai dengan
                  filter atau pencarian.
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- MODAL -->
    <div
      v-if="showModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      @click.self="closeModal"
    >
      <div
        class="w-full max-w-2xl rounded-2xl bg-white shadow-xl"
      >

        <!-- MODAL HEADER -->
        <div
          class="flex items-center justify-between border-b border-slate-200 px-6 py-5"
        >
          <div>
            <h2
              class="text-lg font-bold text-slate-900"
            >
              {{
                editingProduct
                  ? 'Edit Produk'
                  : 'Tambah Produk'
              }}
            </h2>

            <p
              class="mt-1 text-sm text-slate-500"
            >
              Isi informasi produk dengan lengkap.
            </p>
          </div>

          <button
            type="button"
            :disabled="saving"
            @click="closeModal"
            class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X :size="20" />
          </button>
        </div>

        <!-- MODAL BODY -->
        <form
          @submit.prevent="saveProduct"
          class="space-y-5 px-6 py-6"
        >

          <!-- NAME -->
          <div>
            <label
              class="mb-2 block text-sm font-semibold text-slate-700"
            >
              Nama Produk
              <span class="text-red-500">*</span>
            </label>

            <input
              v-model="form.name"
              type="text"
              required
              placeholder="Contoh: Pin Custom 44mm"
              class="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400"
            />
          </div>

          <!-- SKU -->
          <div>
            <label
              class="mb-2 block text-sm font-semibold text-slate-700"
            >
              SKU
            </label>

            <input
              v-model="form.sku"
              type="text"
              placeholder="Contoh: PIN-44"
              class="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400"
            />
          </div>

          <!-- CATEGORY + MARKETPLACE -->
          <div
            class="grid grid-cols-1 gap-4 md:grid-cols-2"
          >

            <!-- CATEGORY -->
            <div>
              <label
                class="mb-2 block text-sm font-semibold text-slate-700"
              >
                Kategori
              </label>

              <select
                v-model="form.category_id"
                class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-slate-400"
              >
                <option value="">
                  Tanpa Kategori
                </option>

                <option
                  v-for="category in categories"
                  :key="category.id"
                  :value="String(category.id)"
                >
                  {{ category.name }}
                </option>
              </select>
            </div>

            <!-- MARKETPLACE -->
            <div>
              <label
                class="mb-2 block text-sm font-semibold text-slate-700"
              >
                Marketplace
              </label>

              <select
                v-model="form.marketplace"
                class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-slate-400"
              >
                <option value="">
                  Tidak ditentukan
                </option>

                <option value="shopee">
                  Shopee
                </option>

                <option value="tiktok_shop">
                  TikTok Shop
                </option>

                <option value="tokopedia">
                  Tokopedia
                </option>

                <option value="lazada">
                  Lazada
                </option>
              </select>
            </div>

          </div>

          <!-- STORE ID -->
          <div>
            <label
              class="mb-2 block text-sm font-semibold text-slate-700"
            >
              Store ID
            </label>

            <input
              v-model="form.store_id"
              type="number"
              min="1"
              placeholder="Opsional"
              class="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400"
            />
          </div>

          <!-- DESCRIPTION -->
          <div>
            <label
              class="mb-2 block text-sm font-semibold text-slate-700"
            >
              Deskripsi
            </label>

            <textarea
              v-model="form.description"
              rows="4"
              placeholder="Deskripsi produk..."
              class="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400"
            ></textarea>
          </div>

          <!-- STATUS -->
          <div
            class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
          >
            <div>
              <p
                class="text-sm font-semibold text-slate-700"
              >
                Status Produk
              </p>

              <p
                class="mt-1 text-xs text-slate-400"
              >
                Produk aktif dapat digunakan dalam
                proses order.
              </p>
            </div>

            <label
              class="relative inline-flex cursor-pointer items-center"
            >
              <input
                v-model="form.status"
                type="checkbox"
                class="peer sr-only"
              />

              <div
                class="h-6 w-11 rounded-full bg-slate-300 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all peer-checked:bg-emerald-500 peer-checked:after:translate-x-full"
              ></div>
            </label>
          </div>

          <!-- ACTION -->
          <div
            class="flex justify-end gap-3 border-t border-slate-200 pt-5"
          >
            <button
              type="button"
              :disabled="saving"
              @click="closeModal"
              class="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>

            <button
              type="submit"
              :disabled="saving"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                v-if="saving"
                :size="15"
                class="animate-spin"
              />

              {{
                saving
                  ? 'Menyimpan...'
                  : editingProduct
                    ? 'Simpan Perubahan'
                    : 'Tambah Produk'
              }}
            </button>
          </div>

        </form>
      </div>
    </div>

  </div>
</template>