import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User } from '../types'

const STORAGE_KEY = 'wwsxwsx_auth_v1'

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem(`${STORAGE_KEY}_token`) || '')
  const user = ref<User | null>(loadUserFromStorage())

  const isLoggedIn = computed(() => !!token.value && !!user.value)
  const nickname = computed(() => user.value?.nickname || '')
  const role = computed(() => user.value?.role || 'user')

  function loadUserFromStorage(): User | null {
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY}_user`)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }

  function saveToStorage() {
    if (token.value) localStorage.setItem(`${STORAGE_KEY}_token`, token.value)
    else localStorage.removeItem(`${STORAGE_KEY}_token`)
    if (user.value) localStorage.setItem(`${STORAGE_KEY}_user`, JSON.stringify(user.value))
    else localStorage.removeItem(`${STORAGE_KEY}_user`)
  }

  function setAuth(newToken: string, newUser: User) {
    token.value = newToken
    user.value = newUser
    saveToStorage()
  }

  function logout() {
    token.value = ''
    user.value = null
    saveToStorage()
  }

  return { token, user, isLoggedIn, nickname, role, setAuth, logout }
})
