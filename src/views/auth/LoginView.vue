<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

const email = ref('')
const password = ref('')
const showPassword = ref(false)

const loading = ref(false)
const errorMessage = ref('')

const handleLogin = async () => {
  errorMessage.value = ''

  if (!email.value || !password.value) {
    errorMessage.value = 'Email dan password wajib diisi.'
    return
  }

  loading.value = true

  try {
    console.log('[LOGIN] Memulai login...')

    const user = await auth.login(
      email.value,
      password.value
    )

    console.log('[LOGIN] Login berhasil:', user)
    console.log('[LOGIN] Role:', user.roles)
    console.log('[LOGIN] Permission:', user.permissions)

    const redirect =
      router.currentRoute.value.query.redirect

    if (
      typeof redirect === 'string' &&
      redirect !== '/login'
    ) {
      await router.push(redirect)
    } else {
      await router.push('/')
    }

  } catch (error: any) {
    console.error('[LOGIN] Login gagal:', error)

    const status = error?.response?.status
    const data = error?.response?.data

    if (!error.response) {
      errorMessage.value =
        'Tidak dapat terhubung ke server Laravel.'
    }

    else if (status === 422) {
      errorMessage.value =
        data?.errors?.email?.[0] ||
        data?.message ||
        'Email, password salah, atau akun tidak aktif.'
    }

    else if (status === 401) {
      errorMessage.value =
        data?.message ||
        'Email atau password salah.'
    }

    else if (status === 419) {
      errorMessage.value =
        'CSRF token tidak valid. Silakan refresh halaman dan coba lagi.'
    }

    else {
      errorMessage.value =
        data?.message ||
        `Login gagal. Status: ${status}`
    }

  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div
    class="min-h-screen bg-slate-100 flex items-center justify-center px-4"
  >

    <div class="w-full max-w-md">

      <!-- LOGO / HEADER -->
      <div class="text-center mb-7">

        <div
          class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20"
        >
          <span class="text-xl font-bold">
            HCI
          </span>
        </div>

        <h1
          class="text-2xl font-bold text-slate-900"
        >
          HCI Production
        </h1>

        <p
          class="mt-2 text-sm text-slate-500"
        >
          Silakan login untuk masuk ke sistem produksi
        </p>

      </div>

      <!-- LOGIN CARD -->
      <div
        class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >

        <form
          @submit.prevent="handleLogin"
          class="space-y-5"
        >

          <!-- EMAIL -->
          <div>

            <label
              class="mb-2 block text-sm font-medium text-slate-700"
            >
              Email
            </label>

            <input
              v-model="email"
              type="email"
              autocomplete="email"
              placeholder="Masukkan email"
              :disabled="loading"
              class="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
            />

          </div>

          <!-- PASSWORD -->
          <div>

            <label
              class="mb-2 block text-sm font-medium text-slate-700"
            >
              Password
            </label>

            <div class="relative">

              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="Masukkan password"
                :disabled="loading"
                class="w-full rounded-xl border border-slate-300 px-4 py-3 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
              />

              <!-- EYE -->
              <button
                type="button"
                tabindex="-1"
                :disabled="loading"
                @click="showPassword = !showPassword"
                class="absolute right-0 top-0 flex h-full w-12 items-center justify-center text-slate-400 hover:text-slate-600"
                :aria-label="
                  showPassword
                    ? 'Sembunyikan password'
                    : 'Tampilkan password'
                "
              >

                <!-- EYE OPEN -->
                <svg
                  v-if="!showPassword"
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M2.25 12s3.75-6.75 9.75-6.75S21.75 12 21.75 12 18 18.75 12 18.75 2.25 12 2.25 12Z"
                  />

                  <circle
                    cx="12"
                    cy="12"
                    r="3"
                  />
                </svg>

                <!-- EYE CLOSED -->
                <svg
                  v-else
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M3 3l18 18"
                  />

                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M10.58 10.58a2 2 0 0 0 2.83 2.83"
                  />

                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M9.88 5.08A9.8 9.8 0 0 1 12 4.75c6 0 9.75 7.25 9.75 7.25a17.7 17.7 0 0 1-3.1 3.93"
                  />

                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M6.61 6.61C3.86 8.42 2.25 12 2.25 12s3.75 7.25 9.75 7.25c1.74 0 3.3-.47 4.65-1.13"
                  />
                </svg>

              </button>

            </div>

          </div>

          <!-- ERROR -->
          <div
            v-if="errorMessage"
            class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
          >
            {{ errorMessage }}
          </div>

          <!-- LOGIN BUTTON -->
          <button
            type="submit"
            :disabled="loading"
            class="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >

            <span v-if="loading">
              Memproses login...
            </span>

            <span v-else>
              Login
            </span>

          </button>

        </form>

      </div>

      <!-- FOOTER -->
      <div class="mt-5 text-center text-xs text-slate-400">
        Home Custom Indonesia · Production
      </div>

    </div>

  </div>
</template>