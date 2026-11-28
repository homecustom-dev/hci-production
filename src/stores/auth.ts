import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import {
  login as loginService,
  logout as logoutService,
  getCurrentUser,
  type AuthUser,
} from '@/services/auth'

export const useAuthStore = defineStore('auth', () => {

  // =========================================================
  // STATE
  // =========================================================

  const user = ref<AuthUser | null>(null)

  const loading = ref(false)

  const initialized = ref(false)


  // =========================================================
  // COMPUTED
  // =========================================================

  const isAuthenticated = computed(() => {
    return !!user.value
  })

  const roles = computed(() => {
    return user.value?.roles ?? []
  })

  const permissions = computed(() => {
    return user.value?.permissions ?? []
  })


  // =========================================================
  // ROLE
  // =========================================================

  function hasRole(role: string): boolean {

    return roles.value.includes(role)

  }


  function hasAnyRole(roleList: string[]): boolean {

    return roleList.some((role) =>
      roles.value.includes(role)
    )

  }


  function hasAllRoles(roleList: string[]): boolean {

    return roleList.every((role) =>
      roles.value.includes(role)
    )

  }


  // =========================================================
  // PERMISSION
  // =========================================================

  function hasPermission(permission: string): boolean {

    return permissions.value.includes(permission)

  }


  function hasAnyPermission(
    permissionList: string[]
  ): boolean {

    return permissionList.some((permission) =>
      permissions.value.includes(permission)
    )

  }


  function hasAllPermissions(
    permissionList: string[]
  ): boolean {

    return permissionList.every((permission) =>
      permissions.value.includes(permission)
    )

  }


  // =========================================================
  // LOGIN
  // =========================================================

  async function login(
    email: string,
    password: string
  ): Promise<AuthUser> {

    loading.value = true

    try {

      const loggedUser =
        await loginService(
          email,
          password
        )

      user.value = loggedUser

      return loggedUser

    } finally {

      loading.value = false

    }

  }


  // =========================================================
  // LOAD SESSION
  // =========================================================

  async function fetchUser(): Promise<AuthUser | null> {

    loading.value = true

    try {

      const currentUser =
        await getCurrentUser()

      user.value = currentUser

      return currentUser

    } catch (error) {

      user.value = null

      return null

    } finally {

      loading.value = false
      initialized.value = true

    }

  }


  // =========================================================
  // LOGOUT
  // =========================================================

  async function logout(): Promise<void> {

    try {

      await logoutService()

    } finally {

      user.value = null

    }

  }


  // =========================================================
  // RESET
  // =========================================================

  function clearAuth(): void {

    user.value = null

  }


  return {

    user,

    loading,

    initialized,

    isAuthenticated,

    roles,

    permissions,

    hasRole,
    hasAnyRole,
    hasAllRoles,

    hasPermission,
    hasAnyPermission,
    hasAllPermissions,

    login,
    fetchUser,
    logout,
    clearAuth,

  }

})