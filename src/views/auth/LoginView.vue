<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

const email = ref('')
const password = ref('')

const loading = ref(false)
const errorMessage = ref('')


const handleLogin = async () => {

  errorMessage.value = ''


  if (!email.value || !password.value) {

    errorMessage.value =
      'Email dan password wajib diisi.'

    return

  }


  loading.value = true


  try {

    console.log('[LOGIN] Memulai login...')


    const user =
      await auth.login(
        email.value,
        password.value
      )


    console.log(
      '[LOGIN] Login berhasil:',
      user
    )


    console.log(
      '[LOGIN] Role:',
      user.roles
    )


    console.log(
      '[LOGIN] Permission:',
      user.permissions
    )


    // ================================================
    // CEK REDIRECT
    // ================================================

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

    console.error(
      '[LOGIN] Login gagal:',
      error
    )


    const status =
      error?.response?.status


    const data =
      error?.response?.data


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

  }

  finally {

    loading.value = false

  }

}

</script>

<template>

  <div
    class="min-h-screen bg-slate-100 flex items-center justify-center px-4"
  >

    <div class="w-full max-w-md">

      <!-- HEADER -->

      <div class="text-center mb-8">

        <div
          class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white font-bold text-xl"
        >
          HCI
        </div>

        <h1
          class="text-2xl font-bold text-slate-900"
        >
          HCI Production
        </h1>

        <p
          class="mt-2 text-sm text-slate-500"
        >
          Login untuk masuk ke sistem produksi
        </p>

      </div>

      <!-- CARD -->

      <div
        class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6"
      >

        <form
          @submit.prevent="handleLogin"
          class="space-y-5"
        >

          <!-- EMAIL -->

          <div>

            <label
              class="block text-sm font-medium text-slate-700 mb-2"
            >
              Email
            </label>

            <input
              v-model="email"
              type="email"
              autocomplete="email"
              placeholder="Masukkan email"
              :disabled="loading"
              class="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
            />

          </div>

          <!-- PASSWORD -->

          <div>

            <label
              class="block text-sm font-medium text-slate-700 mb-2"
            >
              Password
            </label>

            <input
              v-model="password"
              type="password"
              autocomplete="current-password"
              placeholder="Masukkan password"
              :disabled="loading"
              class="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
            />

          </div>

          <!-- ERROR -->

          <div
            v-if="errorMessage"
            class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
          >
            {{ errorMessage }}
          </div>

          <!-- BUTTON -->

          <button
            type="submit"
            :disabled="loading"
            class="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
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

      <div
        class="mt-6 text-center text-xs text-slate-400"
      >
        Home Custom Indonesia · Production
      </div>

    </div>

  </div>

</template>