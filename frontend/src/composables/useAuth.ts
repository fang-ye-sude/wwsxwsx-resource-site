import { ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { api } from '../lib/api'
import type { User } from '../types'

export function useAuth() {
  const authStore = useAuthStore()
  const userProfile = ref<User | null>(null)
  const authDialogVisible = ref(false)
  const authMode = ref<'login' | 'register'>('login')
  const authSubmitting = ref(false)
  const authError = ref('')
  const notice = ref('')

  const authForm = ref({
    username: '',
    nickname: '',
    password: '',
    confirmPassword: '',
  })

  function resetAuthForm() {
    authForm.value = { username: '', nickname: '', password: '', confirmPassword: '' }
  }

  const isLoggedIn = () => authStore.isLoggedIn

  async function loadUserProfile() {
    try {
      const profile = await api.fetchUserProfile()
      userProfile.value = profile
      authStore.setAuth('authenticated', profile)
      return profile
    } catch {
      userProfile.value = null
      return null
    }
  }

  function openLogin() {
    if (userProfile.value) {
      notice.value = `已登录：${userProfile.value.nickname}`
      return
    }
    resetAuthForm()
    authError.value = ''
    authMode.value = 'login'
    authDialogVisible.value = true
  }

  function openRegister() {
    if (userProfile.value) {
      notice.value = `已登录：${userProfile.value.nickname}`
      return
    }
    resetAuthForm()
    authError.value = ''
    authMode.value = 'register'
    authDialogVisible.value = true
  }

  function closeAuthDialog() {
    authDialogVisible.value = false
    authError.value = ''
    resetAuthForm()
  }

  async function handleLogin() {
    authSubmitting.value = true
    authError.value = ''
    try {
      const result = await api.loginUser({
        username: authForm.value.username,
        password: authForm.value.password,
      })
      userProfile.value = result
      authStore.setAuth('authenticated', result)
      closeAuthDialog()
      return result
    } catch (err: unknown) {
      authError.value = (err as Error)?.message || '登录失败'
      return null
    } finally {
      authSubmitting.value = false
    }
  }

  async function handleRegister() {
    if (authForm.value.password !== authForm.value.confirmPassword) {
      authError.value = '两次密码不一致'
      return null
    }
    authSubmitting.value = true
    authError.value = ''
    try {
      const result = await api.registerUser({
        username: authForm.value.username,
        nickname: authForm.value.nickname || authForm.value.username,
        password: authForm.value.password,
      })
      userProfile.value = result
      authStore.setAuth('authenticated', result)
      closeAuthDialog()
      return result
    } catch (err: unknown) {
      authError.value = (err as Error)?.message || '注册失败'
      return null
    } finally {
      authSubmitting.value = false
    }
  }

  async function logoutUser() {
    try {
      await api.logoutUser()
    } catch { /* ignore */ }
    userProfile.value = null
    authStore.logout()
    window.location.href = '/'
  }

  return {
    userProfile,
    authDialogVisible,
    authMode,
    authSubmitting,
    authError,
    authForm,
    notice,
    isLoggedIn,
    loadUserProfile,
    openLogin,
    openRegister,
    closeAuthDialog,
    handleLogin,
    handleRegister,
    logoutUser,
  }
}
