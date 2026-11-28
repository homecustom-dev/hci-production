<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Layers3,
  X,
  Package,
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
  created_at?: string
  updated_at?: string
}

/* -------------------------------------------------------------------------- */
/* STATE                                                                      */
/* -------------------------------------------------------------------------- */

const categories = ref<ProductCategory[]>([])

const loading = ref(false)
const saving = ref(false)

const errorMessage = ref('')
const successMessage = ref('')

const search = ref('')
const statusFilter = ref('')

const showModal = ref(false)
const editingCategory = ref<ProductCategory | null>(null)

/* -------------------------------------------------------------------------- */
/* FORM                                                                       */
/* -------------------------------------------------------------------------- */

const form = ref({
  name: '',
  code: '',
  description: '',
  status: true,
})

/* -------------------------------------------------------------------------- */
/* COMPUTED                                                                   */
/* -------------------------------------------------------------------------- */

const filteredCategories = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  return categories.value.filter((category) => {
    const matchesSearch =
      keyword === '' ||
      String(category.name ?? '')
        .toLowerCase()
        .includes(keyword) ||
      String(category.code ?? '')
        .toLowerCase()
        .includes(keyword)

    const matchesStatus =
      statusFilter.value === '' ||
      String(category.status) === statusFilter.value

    return matchesSearch && matchesStatus
  })
})

const activeCategoryCount = computed(() => {
  return categories.value.filter(
    (category) => category.status
  ).length
})

const totalProductsMapped = computed(() => {
  return categories.value.reduce(
    (total, category) =>
      total + Number(category.products_count ?? 0),
    0
  )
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
    name: '',
    code: '',
    description: '',
    status: true,
  }
}

/**
 * Normalisasi nama kategori.
 */
function normalizeName(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
}

/**
 * Normalisasi kode kategori.
 */
function normalizeCode(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
}

/* -------------------------------------------------------------------------- */
/* MODAL                                                                      */
/* -------------------------------------------------------------------------- */

function openCreateModal() {
  editingCategory.value = null

  resetForm()

  errorMessage.value = ''

  showModal.value = true
}

function openEditModal(category: ProductCategory) {
  /*
   * Simpan ID kategori yang sedang diedit.
   */
  editingCategory.value = {
    ...category,
  }

  /*
   * Isi form dari data kategori yang dipilih.
   */
  form.value = {
    name: normalizeName(category.name),
    code: normalizeCode(category.code),
    description: category.description ?? '',
    status: Boolean(category.status),
  }

  errorMessage.value = ''

  showModal.value = true
}

function closeModal() {
  if (saving.value) {
    return
  }

  showModal.value = false

  editingCategory.value = null

  resetForm()
}

/* -------------------------------------------------------------------------- */
/* LOAD DATA                                                                  */
/* -------------------------------------------------------------------------- */

async function loadCategories() {
  loading.value = true
  errorMessage.value = ''

  try {
    const params: Record<string, string> = {}

    if (search.value.trim()) {
      params.search = search.value.trim()
    }

    if (statusFilter.value !== '') {
      params.status = statusFilter.value
    }

    const response = await api.get(
      '/ecommerce/product-categories',
      {
        params,
      }
    )

    if (response.data?.success) {
      categories.value =
        response.data.data ?? []
    } else {
      categories.value = []

      throw new Error(
        response.data?.message ||
          'Format response kategori tidak dikenali.'
      )
    }
  } catch (error: any) {
    console.error(
      '[MASTER CATEGORY] Gagal memuat kategori:',
      error
    )

    if (error?.response?.status === 401) {
      errorMessage.value =
        'Sesi login tidak valid atau sudah berakhir.'
    } else if (error?.response?.status === 403) {
      errorMessage.value =
        'Akses ke data kategori ditolak oleh server Laravel.'
    } else if (error?.response?.status === 404) {
      errorMessage.value =
        'Endpoint /api/ecommerce/product-categories tidak ditemukan.'
    } else if (error?.response?.status >= 500) {
      errorMessage.value =
        error?.response?.data?.message ||
        'Laravel mengalami kesalahan saat mengambil data kategori.'
    } else if (
      error?.message === 'Network Error'
    ) {
      errorMessage.value =
        'Tidak dapat terhubung ke server Laravel.'
    } else {
      errorMessage.value =
        error?.response?.data?.message ||
        error?.message ||
        'Gagal memuat data kategori.'
    }
  } finally {
    loading.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* SAVE CATEGORY                                                              */
/* -------------------------------------------------------------------------- */

async function saveCategory() {
  const name = normalizeName(form.value.name)
  const code = normalizeCode(form.value.code)

  if (!name) {
    errorMessage.value =
      'Nama kategori wajib diisi.'

    return
  }

  if (!code) {
    errorMessage.value =
      'Kode kategori wajib diisi.'

    return
  }

  saving.value = true
  errorMessage.value = ''

  try {
    const payload = {
      name: name,
      code: code,
      description:
        form.value.description.trim() || null,
      status: Boolean(form.value.status),
    }

    /*
     * EDIT
     */
    if (editingCategory.value) {
      await api.put(
        `/ecommerce/product-categories/${editingCategory.value.id}`,
        payload
      )

      showSuccess(
        'Kategori berhasil diperbarui.'
      )
    }

    /*
     * CREATE
     */
    else {
      await api.post(
        '/ecommerce/product-categories',
        payload
      )

      showSuccess(
        'Kategori berhasil ditambahkan.'
      )
    }

    closeModal()

    await loadCategories()
  } catch (error: any) {
    console.error(
      '[MASTER CATEGORY] Gagal menyimpan kategori:',
      error
    )

    console.error(
      '[MASTER CATEGORY] Response:',
      error?.response?.data
    )

    /*
     * VALIDATION ERROR
     */
    if (error?.response?.status === 422) {
      const validationErrors =
        error?.response?.data?.errors

      if (validationErrors) {
        const firstError =
          Object.values(validationErrors)
            .flat()
            .at(0)

        errorMessage.value =
          String(
            firstError ??
              error?.response?.data?.message ??
              'Data kategori tidak valid.'
          )
      } else {
        errorMessage.value =
          error?.response?.data?.message ||
          'Data kategori tidak valid.'
      }
    }

    /*
     * SERVER ERROR
     */
    else if (
      error?.response?.status >= 500
    ) {
      errorMessage.value =
        error?.response?.data?.message ||
        'Laravel mengalami kesalahan pada server.'
    }

    /*
     * NETWORK ERROR
     */
    else if (
      error?.message === 'Network Error'
    ) {
      errorMessage.value =
        'Tidak dapat terhubung ke server Laravel.'
    }

    /*
     * OTHER ERROR
     */
    else {
      errorMessage.value =
        error?.response?.data?.message ||
        error?.message ||
        'Gagal menyimpan kategori.'
    }
  } finally {
    saving.value = false
  }
}

/* -------------------------------------------------------------------------- */
/* DELETE CATEGORY                                                            */
/* -------------------------------------------------------------------------- */

async function deleteCategory(
  category: ProductCategory
) {
  const productCount =
    Number(category.products_count ?? 0)

  let confirmMessage =
    `Hapus kategori "${category.name}"?`

  if (productCount > 0) {
    confirmMessage =
      `Kategori "${category.name}" masih digunakan oleh ${productCount} produk.\n\n` +
      `Jika kategori dihapus, kategori pada produk tersebut akan dikosongkan (NULL).\n\n` +
      `Data produk dan pesanan TIDAK akan dihapus.\n\n` +
      `Lanjutkan hapus kategori?`
  }

  const confirmed =
    window.confirm(confirmMessage)

  if (!confirmed) {
    return
  }

  errorMessage.value = ''

  try {
    await api.delete(
      `/ecommerce/product-categories/${category.id}`
    )

    showSuccess(
      'Kategori berhasil dihapus.'
    )

    await loadCategories()
  } catch (error: any) {
    console.error(
      '[MASTER CATEGORY] Gagal menghapus kategori:',
      error
    )

    console.error(
      '[MASTER CATEGORY] Response:',
      error?.response?.data
    )

    errorMessage.value =
      error?.response?.data?.message ||
      'Kategori tidak dapat dihapus.'
  }
}

/* -------------------------------------------------------------------------- */
/* LIFECYCLE                                                                  */
/* -------------------------------------------------------------------------- */

onMounted(() => {
  loadCategories()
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
          <Layers3 :size="21" />
        </div>

        <div>
          <h1
            class="text-2xl font-bold text-slate-900"
          >
            Kategori Produk
          </h1>

          <p
            class="mt-1 text-sm text-slate-500"
          >
            Kelola kategori produk yang digunakan
            dalam sistem produksi dan order.
          </p>
        </div>

      </div>

      <div class="flex gap-2">

        <button
          type="button"
          :disabled="loading"
          @click="loadCategories"
          class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700  transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            :size="16"
            :class="{
              'animate-spin': loading,
            }"
          />

          Refresh
        </button>

        <button
          type="button"
          @click="openCreateModal"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white  transition hover:bg-slate-800"
        >
          <Plus :size="17" />
          Tambah Kategori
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
      <div
        class="flex items-start justify-between gap-3"
      >

        <div>
          <p class="font-semibold">
            Gagal memproses data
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
          Total Kategori
        </p>

        <p
          class="mt-2 text-2xl font-bold text-slate-900"
        >
          {{ categories.length }}
        </p>
      </div>

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <p class="text-sm text-slate-500">
          Kategori Aktif
        </p>

        <p
          class="mt-2 text-2xl font-bold text-emerald-600"
        >
          {{ activeCategoryCount }}
        </p>
      </div>

      <div
        class="rounded-2xl border border-slate-200 bg-white p-5 "
      >
        <p class="text-sm text-slate-500">
          Produk Terhubung
        </p>

        <p
          class="mt-2 text-2xl font-bold text-blue-600"
        >
          {{ totalProductsMapped }}
        </p>
      </div>

    </div>

    <!-- FILTER -->
    <div
      class="rounded-2xl border border-slate-200 bg-white p-5 "
    >
      <div
        class="flex flex-col gap-4 md:flex-row md:items-center"
      >

        <div class="relative flex-1">

          <Search
            :size="19"
            class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            v-model="search"
            type="text"
            placeholder="Cari nama kategori atau kode..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
          />

        </div>

        <select
          v-model="statusFilter"
          class="min-w-[180px] rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-slate-400"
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

            <h2
              class="text-base font-bold text-slate-900"
            >
              Daftar Kategori Produk
            </h2>

            <p
              class="mt-1 text-sm text-slate-500"
            >
              {{ filteredCategories.length }}
              kategori ditemukan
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
        v-if="
          loading &&
          categories.length === 0
        "
        class="px-6 py-16 text-center"
      >

        <RefreshCw
          :size="35"
          class="mx-auto animate-spin text-slate-300"
        />

        <p
          class="mt-4 font-semibold text-slate-700"
        >
          Memuat kategori
        </p>

        <p
          class="mt-1 text-sm text-slate-400"
        >
          Mengambil data dari server Laravel...
        </p>

      </div>

      <!-- TABLE -->
      <div
        v-else
        class="overflow-x-auto"
      >

        <table
          class="w-full min-w-[900px]"
        >

          <thead>

            <tr
              class="border-b border-slate-200 bg-slate-50"
            >

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Kategori
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Kode
              </th>

              <th
                class="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Deskripsi
              </th>

              <th
                class="px-5 py-4 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Produk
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
              v-for="category in filteredCategories"
              :key="category.id"
              class="border-b border-slate-100 transition hover:bg-slate-50"
            >

              <!-- CATEGORY -->
              <td class="px-5 py-5">

                <div
                  class="flex items-center gap-3"
                >

                  <div
                    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100"
                  >
                    <Layers3
                      :size="18"
                      class="text-slate-500"
                    />
                  </div>

                  <div>

                    <div
                      class="font-semibold text-slate-800"
                    >
                      {{ category.name }}
                    </div>

                    <div
                      class="mt-1 text-xs text-slate-400"
                    >
                      ID #{{ category.id }}
                    </div>

                  </div>

                </div>

              </td>

              <!-- CODE -->
              <td class="px-5 py-5">

                <span
                  class="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700"
                >
                  {{ category.code }}
                </span>

              </td>

              <!-- DESCRIPTION -->
              <td class="px-5 py-5">

                <span
                  class="block max-w-[300px] text-sm text-slate-600"
                >
                  {{
                    category.description ||
                    '-'
                  }}
                </span>

              </td>

              <!-- PRODUCTS -->
              <td
                class="px-5 py-5 text-center"
              >

                <span
                  class="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"
                >

                  <Package :size="13" />

                  {{
                    category.products_count ??
                    0
                  }}

                </span>

              </td>

              <!-- STATUS -->
              <td
                class="px-5 py-5 text-center"
              >

                <span
                  v-if="category.status"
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
                    @click="
                      openEditModal(category)
                    "
                    class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >

                    <Pencil :size="14" />

                    Edit

                  </button>

                  <button
                    type="button"
                    @click="
                      deleteCategory(category)
                    "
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
                filteredCategories.length === 0
              "
            >

              <td
                colspan="6"
                class="px-6 py-16 text-center"
              >

                <Layers3
                  :size="40"
                  class="mx-auto text-slate-300"
                />

                <p
                  class="mt-3 font-semibold text-slate-700"
                >
                  Tidak ada kategori
                </p>

                <p
                  class="mt-1 text-sm text-slate-400"
                >
                  Belum ada kategori yang sesuai
                  dengan pencarian atau filter.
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
        class="w-full max-w-xl rounded-2xl bg-white shadow-xl"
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
                editingCategory
                  ? 'Edit Kategori'
                  : 'Tambah Kategori'
              }}
            </h2>

            <p
              class="mt-1 text-sm text-slate-500"
            >
              Isi data kategori produk.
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

        <!-- FORM -->
        <form
          @submit.prevent="saveCategory"
          class="space-y-5 px-6 py-6"
        >

          <!-- NAME -->
          <div>

            <label
              class="mb-2 block text-sm font-semibold text-slate-700"
            >
              Nama Kategori
              <span class="text-red-500">
                *
              </span>
            </label>

            <input
              v-model="form.name"
              type="text"
              required
              maxlength="100"
              placeholder="Contoh: PIN CUSTOM"
              class="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm uppercase outline-none transition focus:border-slate-400"
            />

          </div>

          <!-- CODE -->
          <div>

            <label
              class="mb-2 block text-sm font-semibold text-slate-700"
            >
              Kode Kategori
              <span class="text-red-500">
                *
              </span>
            </label>

            <input
              v-model="form.code"
              type="text"
              required
              maxlength="50"
              placeholder="Contoh: PIN"
              class="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm uppercase outline-none transition focus:border-slate-400"
            />

            <p
              class="mt-1.5 text-xs text-slate-400"
            >
              Kode harus unik.
            </p>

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
              placeholder="Deskripsi kategori..."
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
                Status Kategori
              </p>

              <p
                class="mt-1 text-xs text-slate-400"
              >
                Kategori aktif dapat digunakan
                pada produk.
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
              class="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>

            <button
              type="submit"
              :disabled="saving"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >

              <RefreshCw
                v-if="saving"
                :size="15"
                class="animate-spin"
              />

              {{
                saving
                  ? 'Menyimpan...'
                  : editingCategory
                    ? 'Simpan Perubahan'
                    : 'Tambah Kategori'
              }}

            </button>

          </div>

        </form>

      </div>

    </div>

  </div>
</template>