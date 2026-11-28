import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL
const LARAVEL_BASE_URL = import.meta.env.VITE_LARAVEL_BASE_URL

const api = axios.create({
  baseURL: API_BASE_URL,

  withCredentials: true,
  withXSRFToken: true,

  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },

  timeout: 15000,
})

/**
 * CSRF COOKIE
 */
export async function getCsrfCookie() {

  try {

    console.log(
      '[AUTH] Mengambil CSRF cookie...'
    )

    await axios.get(
      `${LARAVEL_BASE_URL}/sanctum/csrf-cookie`,
      {
        withCredentials: true,

        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      }
    )

    console.log(
      '[AUTH] CSRF cookie berhasil'
    )

  } catch (error: any) {

    console.error(
      '[AUTH] Gagal mengambil CSRF cookie'
    )

    console.error(
      'STATUS:',
      error?.response?.status
    )

    console.error(
      'DATA:',
      error?.response?.data
    )

    throw error
  }
}

/**
 * REQUEST LOG
 */
api.interceptors.request.use(
  (config) => {

    console.log(
      '[API REQUEST]',
      config.method?.toUpperCase(),
      `${config.baseURL}${config.url}`
    )

    return config
  },

  (error) => {

    console.error(
      '[API REQUEST ERROR]',
      error
    )

    return Promise.reject(error)
  }
)

/**
 * RESPONSE LOG
 */
api.interceptors.response.use(
  (response) => {

    console.log(
      '[API RESPONSE]',
      response.status,
      response.config.url
    )

    console.log(
      '[API RESPONSE DATA]',
      response.data
    )

    return response
  },

  (error) => {

    console.error(
      '=============================='
    )

    console.error(
      '[API ERROR]'
    )

    console.error(
      'STATUS:',
      error?.response?.status
    )

    console.error(
      'URL:',
      error?.config?.url
    )

    console.error(
      'DATA:',
      error?.response?.data
    )

    console.error(
      'MESSAGE:',
      error?.message
    )

    console.error(
      '=============================='
    )

    return Promise.reject(error)
  }
)

export default api