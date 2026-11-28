import api, { getCsrfCookie } from './api'

export type Area = {
  id: number
  code: string
  name: string
}

export type Branch = {
  id: number
  area_id: number
  code: string
  name: string
}

export type AuthUser = {
  id: number
  name: string
  email: string
  is_active: boolean

  area_id: number | null
  branch_id: number | null

  area?: Area | null
  branch?: Branch | null

  roles: string[]
  permissions: string[]

  created_at?: string
}

export type LoginResponse = {
  message: string
  user: AuthUser
}

export type MeResponse = {
  user: AuthUser
}

/**
 * Login
 */
export async function login(
  email: string,
  password: string
): Promise<AuthUser> {

  // Ambil CSRF cookie terlebih dahulu
  await getCsrfCookie()

  const response =
    await api.post<LoginResponse>(
      '/login',
      {
        email,
        password,
      }
    )

  return response.data.user
}

/**
 * Ambil user yang sedang login
 */
export async function getCurrentUser(): Promise<AuthUser> {

  const response =
    await api.get<MeResponse>('/me')

  return response.data.user
}

/**
 * Logout
 */
export async function logout(): Promise<void> {

  await api.post('/logout')
}