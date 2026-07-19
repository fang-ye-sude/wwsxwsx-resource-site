import { defineStore } from 'pinia'

import { apiRequest } from '../services/http'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    profile: null,
    initialized: false,
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.profile),
  },
  actions: {
    async fetchProfile() {
      try {
        this.profile = await apiRequest('/api/auth/profile')
      } catch (error) {
        this.profile = null
      } finally {
        this.initialized = true
      }
    },
    async login(payload) {
      this.profile = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: payload,
      })
      this.initialized = true
    },
    async logout() {
      await apiRequest('/api/auth/logout', {
        method: 'POST',
      })
      this.profile = null
      this.initialized = true
    },
  },
})
