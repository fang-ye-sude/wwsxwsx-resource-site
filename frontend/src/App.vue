<script setup>
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import AppHeroBanner from './components/layout/AppHeroBanner.vue'
import AnnouncementDialog from './components/dialogs/AnnouncementDialog.vue'
import AuthDialog from './components/dialogs/AuthDialog.vue'
import MemberDialog from './components/dialogs/MemberDialog.vue'
import PaymentDialog from './components/dialogs/PaymentDialog.vue'
import ForumCategoryCreateDialog from './components/dialogs/ForumCategoryCreateDialog.vue'
import ForumCreateDialog from './components/dialogs/ForumCreateDialog.vue'
import CustomerServiceDialog from './components/dialogs/CustomerServiceDialog.vue'
import { api } from './lib/api'
import {
  fallbackHome,
  fallbackDiscover,
  fallbackCommunity,
  fallbackMemberPlans,
  createFallbackMemberCenter,
  fallbackForumCategories,
  getFallbackArticle,
} from './lib/fallback-data'

// Lazy-loaded page components for code splitting
const HomePage = defineAsyncComponent(() => import('./components/pages/HomePage.vue'))
const DiscoverPage = defineAsyncComponent(() => import('./components/pages/DiscoverPage.vue'))
const ArticlePage = defineAsyncComponent(() => import('./components/pages/ArticlePage.vue'))
const ForumPage = defineAsyncComponent(() => import('./components/pages/ForumPage.vue'))
const ForumThreadPage = defineAsyncComponent(() => import('./components/pages/ForumThreadPage.vue'))
const UserCenterPage = defineAsyncComponent(() => import('./components/pages/UserCenterPage.vue'))

const router = useRouter()
const rawRoute = useRoute()

const route = computed(() => {
  const r = rawRoute
  const pathname = r.path
  const query = r.query || {}

  if (r.name === 'article') {
    return {
      page: 'article',
      slug: r.params.slug,
      fullPath: r.fullPath,
      query,
    }
  }
  if (r.name === 'discover') {
    return { page: 'discover', fullPath: r.fullPath, query }
  }
  if (r.name === 'user-center') {
    return { page: 'user-center', fullPath: r.fullPath, query }
  }
  if (r.name === 'forum') {
    return { page: 'forum', fullPath: r.fullPath, query }
  }
  if (r.name === 'forum-thread') {
    return { page: 'forum-thread', threadId: r.params.id, fullPath: r.fullPath, query }
  }
  return { page: 'home', fullPath: r.fullPath, query }
})

const homeData = ref(fallbackHome)
const discoverData = ref(fallbackDiscover)
const communityData = ref(fallbackCommunity)
const articleData = ref(getFallbackArticle('spring-featured-pack-2026'))
const loading = ref(true)
const notice = ref('')
const searchText = ref('')
const nowTime = ref(Date.now())
const userProfile = ref(null)
const dataSource = ref('api')
const authDialogVisible = ref(false)
const authMode = ref('login')
const authSubmitting = ref(false)
const authError = ref('')
const announcementItems = ref(fallbackHome.announcements || [])
const unreadAnnouncements = ref([])
const notifications = ref([])
const notificationUnreadCount = ref(0)
const announcementDialogVisible = ref(false)
const announcementReadSubmitting = ref(false)
const lastAnnouncementDialogSignature = ref('')
const dismissedAnnouncementDialogSignature = ref('')
const memberDialogVisible = ref(false)
const csDialogVisible = ref(false)
const memberLoading = ref(false)
const memberSubmittingPlanId = ref('')
const externalLinkSubmitting = ref(false)
const externalPurchaseSubmitting = ref(false)
const paymentDialogVisible = ref(false)
const paymentDialogTitle = ref('')
const paymentDialogDescription = ref('')
const paymentSelectedChannel = ref('')
const paymentCreating = ref(false)
const paymentPolling = ref(false)
const paymentOrder = ref(null)
const paymentError = ref('')
const paymentContext = ref(null)
const memberCenter = ref(createFallbackMemberCenter())
const articleLikeStatus = ref({ is_liked: false, like_count: 0 })
const articleComments = ref([])
const commentsLoading = ref(false)
const commentSubmitting = ref(false)
const forumData = ref({ threads: [], categories: fallbackForumCategories })
const forumThreadData = ref(null)
const forumCategoryCreateDialogVisible = ref(false)
const forumCategorySubmitting = ref(false)
const forumCreateDialogVisible = ref(false)
const forumThreadSubmitting = ref(false)
const forumPostSubmitting = ref(false)
const forumPostLikeSubmittingId = ref(null)
const forumThreadLikeStatus = ref({ is_liked: false, like_count: 0 })
const memberPlans = ref(fallbackMemberPlans)
const isNavPinned = ref(false)
const siteNavHeight = ref(0)
const heroBannerRef = ref(null)
const authForm = reactive({
  username: '',
  nickname: '',
  password: '',
  confirmPassword: '',
})

let countdownTimer = null
let paymentPollingTimer = null
const ANNOUNCEMENT_READS_STORAGE_KEY = 'jijizizi_frontend_announcement_reads_v1'

function navigate(path) {
  if (path === router.currentRoute.value.fullPath) return
  router.push(path)
}

function syncRoute() {
  // Vue Router handles this automatically, kept for compatibility
}

function syncSiteNavPinState() {
  const siteNavElement = heroBannerRef.value?.getSiteNavElement?.()

  if (siteNavElement) {
    siteNavHeight.value = siteNavElement.offsetHeight
  }

  isNavPinned.value = window.scrollY > 16
}

async function loadCurrentPage() {
  loading.value = true
  notice.value = ''
  let hasApiData = false
  let hasFallbackData = false

  try {
    homeData.value = await api.fetchHome()
    announcementItems.value = homeData.value.announcements || []
    await refreshUnreadAnnouncements(announcementItems.value)
    hasApiData = true
  } catch (error) {
    hasFallbackData = true
  }

  try {
    if (route.value.page === 'discover') {
      discoverData.value = await api.fetchArticles(route.value.query)
      hasApiData = true
    }

    if (route.value.page === 'article') {
      articleData.value = await api.fetchArticle(route.value.slug)
      hasApiData = true
      await loadArticleInteractions(route.value.slug)
    }


    if (route.value.page === 'forum') {
      forumData.value = await api.fetchForumThreads(route.value.query)
      hasApiData = true
    }

    if (route.value.page === 'forum-thread') {
      const data = await api.fetchForumThread(route.value.threadId)
      if (data) {
        forumThreadData.value = {
          ...data,
          thread: {
            ...data.thread,
            is_liked: Boolean(data.thread?.is_liked),
          },
          posts: Array.isArray(data.posts)
            ? data.posts.map((item) => ({
                ...item,
                is_liked: Boolean(item?.is_liked),
              }))
            : [],
        }
        forumThreadLikeStatus.value = {
          is_liked: Boolean(data.thread?.is_liked),
          like_count: Number(data.thread?.like_count || 0),
        }
        forumPostLikeSubmittingId.value = null
        hasApiData = true
      }
    }

    if (route.value.page === 'home') {
      hasApiData = true
    }
  } catch (error) {
    hasFallbackData = true
  }

  dataSource.value = hasApiData ? 'api' : 'fallback'

  if (hasFallbackData && dataSource.value !== 'api') {
    notice.value = 'Content is temporarily loaded from fallback data.'
  }

  loading.value = false
}

async function refreshUnreadAnnouncements(items = announcementItems.value) {
  if (!items.length) {
    unreadAnnouncements.value = []
    syncAnnouncementDialogVisibility()
    return
  }

  try {
    unreadAnnouncements.value = userProfile.value
      ? await api.fetchUnreadAnnouncements()
      : getGuestUnreadAnnouncements(items)
  } catch (error) {
    unreadAnnouncements.value = getGuestUnreadAnnouncements(items)
  }

  syncAnnouncementDialogVisibility()
}

async function refreshNotifications() {
  if (!userProfile.value) {
    notifications.value = []
    notificationUnreadCount.value = 0
    syncAnnouncementDialogVisibility()
    return
  }

  try {
    const data = await api.fetchNotifications()
    notifications.value = data.items || []
    notificationUnreadCount.value = Number(data.unread_count || 0)
  } catch (error) {
    notifications.value = []
    notificationUnreadCount.value = 0
  }

  syncAnnouncementDialogVisibility()
}

function getUnreadNotificationItems() {
  return notifications.value.filter((item) => !item.is_read)
}

function getAnnouncementDialogSignature() {
  const announcementPart = unreadAnnouncements.value
    .map((item) => `${item.id}:${item.updated_at || item.created_at || ''}`)
    .sort()
    .join('|')
  const notificationPart = getUnreadNotificationItems()
    .map((item) => `${item.id}:${item.created_at || ''}`)
    .sort()
    .join('|')

  return `${announcementPart}__${notificationPart}`.replace(/^__$/, '')
}

function syncAnnouncementDialogVisibility() {
  const signature = getAnnouncementDialogSignature()

  if (!signature) {
    announcementDialogVisible.value = false
    lastAnnouncementDialogSignature.value = ''
    dismissedAnnouncementDialogSignature.value = ''
    return
  }

  const hasUnread = unreadAnnouncements.value.length > 0 || getUnreadNotificationItems().length > 0

  if (!hasUnread) {
    announcementDialogVisible.value = false
    return
  }

  if (
    !announcementDialogVisible.value &&
    signature !== dismissedAnnouncementDialogSignature.value &&
    signature !== lastAnnouncementDialogSignature.value
  ) {
    announcementDialogVisible.value = true
  }

  lastAnnouncementDialogSignature.value = signature
}

async function loadAnnouncements({ refreshUnread = true } = {}) {
  try {
    announcementItems.value = await api.fetchAnnouncements()
  } catch (error) {
    announcementItems.value = fallbackHome.announcements || []
  }

  if (refreshUnread) {
    await refreshNotifications()
    await refreshUnreadAnnouncements(announcementItems.value)
  }
}

function openArticle(slug) {
  navigate(`/article/${slug}`)
}

function openCategory(slug) {
  navigate(`/discover?category=${slug}`)
}

function submitSearch() {
  const keyword = searchText.value.trim()
  navigate(keyword ? `/discover?search=${encodeURIComponent(keyword)}` : '/discover')
}

function setSearchText(value) {
  searchText.value = value
}

function openLogin() {
  if (userProfile.value) {
    notice.value = 'Already logged in as ' + userProfile.value.nickname + '.'
    return
  }

  resetAuthForm()
  authError.value = ''
  authMode.value = 'login'
  authDialogVisible.value = true
}

function openRegister() {
  if (userProfile.value) {
    notice.value = 'Already logged in as ' + userProfile.value.nickname + '.'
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

function setAuthMode(mode) {
  authMode.value = mode
  authError.value = ''
}

function updateAuthField({ field, value }) {
  if (!(field in authForm)) {
    return
  }

  authForm[field] = value
  authError.value = ''
}

function readGuestAnnouncementReads() {
  try {
    return JSON.parse(window.localStorage.getItem(ANNOUNCEMENT_READS_STORAGE_KEY) || '{}')
  } catch (error) {
    return {}
  }
}

function writeGuestAnnouncementReads(payload) {
  window.localStorage.setItem(ANNOUNCEMENT_READS_STORAGE_KEY, JSON.stringify(payload))
}

function getAnnouncementVersion(announcement) {
  return String(announcement.id) + ':' + String(announcement.updated_at || announcement.created_at || '')
}

function getGuestUnreadAnnouncements(items = []) {
  const reads = readGuestAnnouncementReads()
  return items.filter((announcement) => reads[announcement.id] !== getAnnouncementVersion(announcement))
}

function markGuestAnnouncementsRead(items = []) {
  if (!items.length) {
    return
  }

  const reads = readGuestAnnouncementReads()
  items.forEach((announcement) => {
    reads[announcement.id] = getAnnouncementVersion(announcement)
  })
  writeGuestAnnouncementReads(reads)
}

function formatAnnouncementTime(value) {
  if (!value) {
    return ''
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getAnnouncementTypeLabel(type) {
  const normalized = String(type || 'info').toLowerCase()

  if (normalized === 'urgent' || normalized === 'warning') {
    return '閲嶈'
  }

  if (normalized === 'success' || normalized === 'update') {
    return '更新'
  }

  return '鍏憡'
}

function resetAuthForm() {
  authForm.username = ''
  authForm.nickname = ''
  authForm.password = ''
  authForm.confirmPassword = ''
}

function syncUserProfile(profile, { preserveMemberCenter = false } = {}) {
  userProfile.value = profile ? { ...profile } : null

  if (!preserveMemberCenter) {
    memberCenter.value = createFallbackMemberCenter(userProfile.value)
  }
}

function closeMemberDialog() {
  memberDialogVisible.value = false
  memberLoading.value = false
  memberSubmittingPlanId.value = ''
  memberCenter.value = createFallbackMemberCenter(userProfile.value)
}

function clearPaymentPolling() {
  if (paymentPollingTimer) {
    window.clearInterval(paymentPollingTimer)
    paymentPollingTimer = null
  }
}

function resetPaymentState({ keepDialog = false } = {}) {
  clearPaymentPolling()
  paymentSelectedChannel.value = ''
  paymentCreating.value = false
  paymentPolling.value = false
  paymentOrder.value = null
  paymentError.value = ''
  paymentContext.value = null
  memberSubmittingPlanId.value = ''
  externalPurchaseSubmitting.value = false

  if (!keepDialog) {
    paymentDialogVisible.value = false
    paymentDialogTitle.value = ''
    paymentDialogDescription.value = ''
  }
}

function closePaymentDialog() {
  resetPaymentState()
}

function openPaymentDialog({ title, description, context }) {
  clearPaymentPolling()
  paymentDialogVisible.value = true
  paymentDialogTitle.value = title
  paymentDialogDescription.value = description
  paymentSelectedChannel.value = ''
  paymentCreating.value = false
  paymentPolling.value = false
  paymentOrder.value = null
  paymentError.value = ''
  paymentContext.value = context
}

function openExternalPaymentWindow(url) {
  if (!url) {
    return
  }

  const openedWindow = window.open(url, '_blank', 'noopener,noreferrer')

  if (!openedWindow) {
    notice.value = '支付窗口被浏览器拦截了，请允许弹窗后重试'
  }
}

async function handlePaidPaymentOrder(orderData) {
  if (!orderData) {
    return
  }

  clearPaymentPolling()

  if (orderData.profile) {
    syncUserProfile(orderData.profile, { preserveMemberCenter: true })
  }

  if (orderData.membership) {
    memberCenter.value = {
      ...(memberCenter.value || createFallbackMemberCenter(orderData.profile || userProfile.value)),
      profile: orderData.profile || userProfile.value,
      membership: orderData.membership,
      plans: memberPlans.value,
    }

    await loadMemberCenter()

    if (route.value.page === 'article') {
      await loadCurrentPage()
    }

    notice.value = '支付成功，会员权益已生效'
    return
  }

  if (paymentContext.value?.type === 'remote_help' || orderData.order_type === 'remote_help') {
    if (route.value.page === 'article') {
      await loadCurrentPage()
    }

    notice.value = '支付成功，请填写远程帮助联系信息'
    return
  }

  if (orderData.external_access) {
    updateCurrentArticleExternalAccess(orderData.external_access)

    if (route.value.page === 'article' && article.value?.slug === orderData.article_slug) {
      if (orderData.external_link_url) {
        openExternalLinkUrl(orderData.external_link_url)
      } else {
        await fetchAndOpenArticleExternalLink('支付成功，已为你打开文章外链')
      }
    }

    notice.value = '支付成功，文章购买权限已生效'
  }
}

async function refreshPaymentOrderStatus({ silent = false } = {}) {
  if (!paymentOrder.value?.order_no) {
    return
  }

  if (
    paymentOrder.value?.status === 'pending' &&
    paymentOrder.value?.expired_at &&
    new Date(paymentOrder.value.expired_at).getTime() <= Date.now()
  ) {
    clearPaymentPolling()
    paymentOrder.value = {
      ...paymentOrder.value,
      status: 'expired',
    }
    if (!silent) {
      paymentError.value = '当前支付订单已过期，请重新选择支付方式'
    }
    return
  }

  if (paymentPolling.value) {
    return
  }

  paymentPolling.value = true

  try {
    const latestOrder = await api.fetchPaymentOrder(paymentOrder.value.order_no)
    paymentOrder.value = latestOrder
    paymentError.value = ''

    if (latestOrder.status === 'paid') {
      await handlePaidPaymentOrder(latestOrder)
    } else if (latestOrder.status === 'expired') {
      clearPaymentPolling()
      if (!silent) {
      paymentError.value = '当前支付订单已过期，请重新选择支付方式'
      }
    }
  } catch (error) {
    clearPaymentPolling()
    if (!silent) {
      paymentError.value = error.message || 'Payment status check failed.'
    }
  } finally {
    paymentPolling.value = false
  }
}

function startPaymentPolling() {
  clearPaymentPolling()

  refreshPaymentOrderStatus({ silent: true })

  paymentPollingTimer = window.setInterval(() => {
    refreshPaymentOrderStatus({ silent: true })
  }, 2500)
}

async function handlePaymentChannel(channel) {
  if (!paymentContext.value || paymentCreating.value) {
    return
  }

  paymentSelectedChannel.value = channel
  paymentCreating.value = true
  paymentError.value = ''

  if (paymentContext.value.type === 'membership') {
    memberSubmittingPlanId.value = paymentContext.value.plan?.id || ''
  }

  if (paymentContext.value.type === 'article') {
    externalPurchaseSubmitting.value = true
  }

  try {
    let data = null

    if (paymentContext.value.type === 'membership') {
      data = await api.createMembershipOrder(paymentContext.value.plan.id, channel)
    } else if (paymentContext.value.type === 'article') {
      data = await api.createArticleOrder(paymentContext.value.slug, channel)
    } else if (paymentContext.value.type === 'remote_help') {
      data = await api.createRemoteHelpOrder(article.value?.slug || '', channel)
    }

    paymentOrder.value = data.order

    if (channel === 'alipay' && data.order?.payment?.payment_url) {
      openExternalPaymentWindow(data.order.payment.payment_url)
    }

    startPaymentPolling()
  } catch (error) {
    paymentError.value = error.message || '支付订单创建失败'
  } finally {
    paymentCreating.value = false
    memberSubmittingPlanId.value = ''
    externalPurchaseSubmitting.value = false
  }
}

async function closeAnnouncementDialog() {
  if (announcementReadSubmitting.value) {
    return
  }

  const unreadItems = [...unreadAnnouncements.value]
  const unreadNotificationIds = notifications.value.filter((item) => !item.is_read).map((item) => item.id)
  dismissedAnnouncementDialogSignature.value = getAnnouncementDialogSignature()
  announcementReadSubmitting.value = true

  try {
    if (userProfile.value) {
      await api.markAnnouncementsRead(unreadItems.map((item) => item.id))
      if (unreadNotificationIds.length) {
        await api.markNotificationsRead(unreadNotificationIds)
      }
    } else {
      markGuestAnnouncementsRead(unreadItems)
    }

    unreadAnnouncements.value = []
    notifications.value = notifications.value.map((item) => ({ ...item, is_read: true }))
    notificationUnreadCount.value = 0
    announcementDialogVisible.value = false
    lastAnnouncementDialogSignature.value = ''
  } catch (error) {
    notice.value = error.message || 'Failed to update announcement read state.'
  } finally {
    announcementReadSubmitting.value = false
  }
}

async function openNotificationTarget(item) {
  if (item?.id && !item.is_read) {
    try {
      await api.markNotificationsRead([item.id])
      notifications.value = notifications.value.map((notification) =>
        notification.id === item.id ? { ...notification, is_read: true } : notification,
      )
      notificationUnreadCount.value = Math.max(notificationUnreadCount.value - 1, 0)
    } catch (error) {
      notice.value = error.message || '通知状态更新失败'
    }
  }

  announcementDialogVisible.value = false
  dismissedAnnouncementDialogSignature.value = getAnnouncementDialogSignature()

  if (item?.target_url) {
    navigate(item.target_url)
  }
}

async function loadUserProfile() {
  try {
    syncUserProfile(await api.fetchUserProfile())
  } catch (error) {
    syncUserProfile(null)
  }

  if (route.value.page === 'article') {
    await loadCurrentPage()
  }
}

async function loadMemberPlans() {
  try {
    memberPlans.value = await api.fetchMemberPlans()
  } catch (error) {
    memberPlans.value = fallbackMemberPlans
  }
}

async function submitAuth() {
  const username = authForm.username.trim()
  const nickname = authForm.nickname.trim()
  const password = authForm.password
  authError.value = ''

  if (!username || !password) {
    authError.value = '请输入用户名和密码'
    return
  }

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    authError.value = '用户名需为 3-20 位字母、数字或下划线'
    return
  }

  if (authMode.value === 'register') {
    if (!nickname) {
      authError.value = '请输入昵称'
      return
    }

    if (password.length < 6) {
      authError.value = '密码至少 6 位'
      return
    }

    if (password !== authForm.confirmPassword) {
      authError.value = '两次输入的密码不一致'
      return
    }
  }

  authSubmitting.value = true

  try {
    const profile =
      authMode.value === 'login'
        ? await api.loginUser({
            username,
            password,
          })
        : await api.registerUser({
            username,
            nickname,
            password,
          })

    syncUserProfile(profile)
    authDialogVisible.value = false
    resetAuthForm()
    await refreshUnreadAnnouncements()
    if (route.value.page === 'article') {
      await loadCurrentPage()
    }
    notice.value = authMode.value === 'login'
      ? 'Welcome back, ' + userProfile.value.nickname + '.'
      : 'Registered successfully, welcome ' + userProfile.value.nickname + '.'
  } catch (error) {
    authError.value = error.message || (authMode.value === 'login' ? '登录失败' : '注册失败')
  } finally {
    authSubmitting.value = false
  }
}

async function logoutUser() {
  try {
    await api.logoutUser()
    closePaymentDialog()
    closeMemberDialog()
    announcementDialogVisible.value = false
    unreadAnnouncements.value = []
    notifications.value = []
    notificationUnreadCount.value = 0
    syncUserProfile(null)
    if (route.value.page === 'article') {
      await loadCurrentPage()
    }
    notice.value = 'Logged out.'
  } catch (error) {
    notice.value = error.message
  }
}

async function loadMemberCenter() {
  if (!userProfile.value) {
    return
  }

  memberLoading.value = true

  try {
    const data = await api.fetchMemberCenter(userProfile.value)
    syncUserProfile(data.profile, { preserveMemberCenter: true })
    memberCenter.value = data
    memberPlans.value = data.plans?.length ? data.plans : fallbackMemberPlans
  } catch (error) {
    memberCenter.value = createFallbackMemberCenter(userProfile.value)
    memberPlans.value = fallbackMemberPlans
    notice.value = error.message || 'Failed to load member center.'
  } finally {
    memberLoading.value = false
  }
}

async function activateMembership(plan) {
  if (!userProfile.value) {
    openRegister()
    notice.value = '请先登录或注册后再开通会员'
    return
  }

  if (memberSubmittingPlanId.value || currentMembership.value.plan_id === plan.id) {
    return
  }

  openPaymentDialog({
    title: '开通' + plan.name,
    description: '请选择微信或支付宝完成支付，支付成功后会员权益会自动生效。',
    context: {
      type: 'membership',
      plan,
    },
  })
  return

  memberSubmittingPlanId.value = plan.id

  try {
    const data = await api.upgradeMembership(plan.id)
    syncUserProfile(data.profile, { preserveMemberCenter: true })
    memberCenter.value = {
      ...(memberCenter.value || createFallbackMemberCenter(data.profile)),
      profile: data.profile,
      membership: data.membership,
      plans: memberPlans.value,
    }
    notice.value = 'Membership activated: ' + data.activatedPlan.name + '.'
    await loadMemberCenter()
    if (route.value.page === 'article') {
      await loadCurrentPage()
    }
  } catch (error) {
    notice.value = error.message
  } finally {
    memberSubmittingPlanId.value = ''
  }
}

async function openMemberArea() {
  if (!userProfile.value) {
    openRegister()
    notice.value = 'Please login to view membership benefits.'
    return
  }

  memberDialogVisible.value = true
  await loadMemberCenter()
}

function openUserCenter() {
  if (!userProfile.value) {
    openRegister()
    notice.value = 'Please login to manage your profile.'
    return
  }

  closeMemberDialog()
  navigate('/user-center')
  loadMemberCenter()
}

function handleMemberProfileUpdated(profile) {
  if (!profile) {
    return
  }

  syncUserProfile(profile, { preserveMemberCenter: true })
  memberCenter.value = {
    ...memberCenter.value,
    profile: {
      ...(memberCenter.value?.profile || {}),
      ...profile,
    },
  }
}

function setSort(sort) {
  const params = new URLSearchParams(route.value.query)
  params.set('sort', sort)
  navigate(`/discover?${params.toString()}`)
}

function setDiscoverCategory(slug) {
  const params = new URLSearchParams(route.value.query)

  if (slug) {
    params.set('category', slug)
  } else {
    params.delete('category')
  }

  navigate(`/discover?${params.toString()}`)
}

function resolveJumpLink(target) {
  const rawLink =
    target?.link ||
    target?.url ||
    target?.href ||
    target?.link_url ||
    target?.target_url ||
    target?.path

  if (!rawLink || typeof rawLink !== 'string') {
    return ''
  }

  const trimmedLink = rawLink.trim()
  if (!trimmedLink) {
    return ''
  }

  if (trimmedLink.startsWith('/')) {
    return trimmedLink
  }

  if (/^(https?:)?\/\//i.test(trimmedLink) || /^(mailto|tel):/i.test(trimmedLink)) {
    return trimmedLink
  }

  return `https://${trimmedLink}`
}

function openJumpLink(target, emptyMessage = 'This entry is temporarily unavailable.') {
  const link = resolveJumpLink(target)

  if (!link) {
    notice.value = emptyMessage
    return
  }

  if (link.startsWith('/')) {
    navigate(link)
    return
  }

  window.open(link, '_blank', 'noopener,noreferrer')
}

function openCommunityChannel(channel) {
  openJumpLink(channel, 'This community entry is temporarily unavailable.')
}

function updateCurrentArticleExternalAccess(externalAccess) {
  if (!articleData.value?.article || !externalAccess) {
    return
  }

  articleData.value = {
    ...articleData.value,
    article: {
      ...articleData.value.article,
      external_access: {
        ...(articleData.value.article.external_access || {}),
        ...externalAccess,
      },
    },
  }
}

function openPendingExternalWindow() {
  const pendingWindow = window.open('', '_blank')

  if (pendingWindow) {
    pendingWindow.document.write('<p style="font-family:sans-serif;padding:16px;">正在打开外链，请稍候...</p>')
    pendingWindow.document.close()
    pendingWindow.opener = null
  }

  return pendingWindow
}

function openExternalLinkUrl(rawUrl, pendingWindow = null) {
  const targetUrl = resolveJumpLink({ link_url: rawUrl }) || rawUrl

  if (!targetUrl) {
    if (pendingWindow && !pendingWindow.closed) {
      pendingWindow.close()
    }
    notice.value = 'External link is invalid. Please contact the administrator.'
    return false
  }

  if (pendingWindow && !pendingWindow.closed) {
    pendingWindow.location.replace(targetUrl)
    return true
  }

  window.open(targetUrl, '_blank', 'noopener,noreferrer')
  return true
}

async function fetchAndOpenArticleExternalLink(successMessage = 'External link opened.', pendingWindow = null) {
  const slug = article.value?.slug

  if (!slug) {
    if (pendingWindow && !pendingWindow.closed) {
      pendingWindow.close()
    }
    return
  }

  const data = await api.fetchArticleExternalLink(slug)

  if (data.external_access) {
    updateCurrentArticleExternalAccess(data.external_access)
  }

  if (data.url && openExternalLinkUrl(data.url, pendingWindow)) {
    notice.value = successMessage
  } else if (pendingWindow && !pendingWindow.closed) {
    pendingWindow.close()
  }
}

async function openArticleExternalLink() {
  if (!article.value?.slug || externalLinkSubmitting.value) {
    return
  }

  externalLinkSubmitting.value = true
  const pendingWindow = openPendingExternalWindow()

  try {
    await fetchAndOpenArticleExternalLink('External link opened.', pendingWindow)
  } catch (error) {
    if (pendingWindow && !pendingWindow.closed) {
      pendingWindow.close()
    }
    notice.value = error.message || '外链获取失败'
  } finally {
    externalLinkSubmitting.value = false
  }
}

async function purchaseArticleExternalLink() {
  if (!article.value?.slug || externalPurchaseSubmitting.value) {
    return
  }

  if (!userProfile.value) {
    openLogin()
    notice.value = '请先登录后再购买付费文章'
    return
  }

  openPaymentDialog({
    title: '购买' + article.value.title,
    description: '请选择微信或支付宝完成支付，支付成功后将自动解锁访问权限。',
    context: {
      type: 'article',
      slug: article.value.slug,
    },
  })
  return

  externalPurchaseSubmitting.value = true
  const pendingWindow = openPendingExternalWindow()

  try {
    const data = await api.purchaseArticleExternalLink(article.value.slug)

    if (data.external_access) {
      updateCurrentArticleExternalAccess(data.external_access)
    }

    await fetchAndOpenArticleExternalLink('Purchase succeeded. External link opened.', pendingWindow)
  } catch (error) {
    if (pendingWindow && !pendingWindow.closed) {
      pendingWindow.close()
    }
    notice.value = error.message || '外链购买失败'
  } finally {
    externalPurchaseSubmitting.value = false
  }
}

function stripHtml(source = '') {
  return String(source)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function openRemoteHelpPayment() {
  if (!article.value?.remote_help) {
    return
  }

  if (!userProfile.value) {
    openLogin()
    notice.value = '请先登录后再发起远程帮助'
    return
  }

  openPaymentDialog({
    title: '远程帮助',
    description: article.value.remote_help.remote_help_description || '请选择微信或支付宝完成支付，支付成功后填写联系方式。',
    context: {
      type: 'remote_help',
    },
  })
}

function navigateHome() {
  navigate('/')
}

function openMemberRecommendedArticle(slug) {
  closeMemberDialog()
  openArticle(slug)
}

async function loadArticleInteractions(slug) {
  if (!slug) return

  commentsLoading.value = true

  try {
    const [likeData, commentsData] = await Promise.all([
      api.fetchArticleLikeStatus(slug),
      api.fetchArticleComments(slug),
    ])
    articleLikeStatus.value = likeData
    articleComments.value = commentsData
  } catch (error) {
    articleLikeStatus.value = { is_liked: false, like_count: 0 }
    articleComments.value = []
  } finally {
    commentsLoading.value = false
  }
}

async function toggleArticleLike() {
  if (!article.value?.slug) return

  if (!userProfile.value) {
    openLogin()
    notice.value = 'Please login before liking.'
    return
  }

  try {
    const data = await api.toggleArticleLike(article.value.slug)
    articleLikeStatus.value = data

    if (articleData.value?.article) {
      articleData.value = {
        ...articleData.value,
        article: {
          ...articleData.value.article,
          favorite_count: data.like_count,
        },
      }
    }
  } catch (error) {
    notice.value = error.message || '点赞失败'
  }
}

async function submitComment({ content, parentId }) {
  if (!article.value?.slug || commentSubmitting.value) return

  if (!userProfile.value) {
    openLogin()
    notice.value = 'Please login before commenting.'
    return
  }

  commentSubmitting.value = true

  try {
    const newComment = await api.createArticleComment(article.value.slug, content, parentId)
    articleComments.value = [newComment, ...articleComments.value]

    if (articleData.value?.article) {
      articleData.value = {
        ...articleData.value,
        article: {
          ...articleData.value.article,
          comment_count: (articleData.value.article.comment_count || 0) + 1,
        },
      }
    }

    notice.value = '评论发表成功'
  } catch (error) {
    notice.value = error.message || '评论发表失败'
  } finally {
    commentSubmitting.value = false
  }
}

async function deleteComment(commentId) {
  if (!commentId) return

  try {
    await api.deleteComment(commentId)
    articleComments.value = articleComments.value.filter((c) => c.id !== commentId)

    if (articleData.value?.article && articleData.value.article.comment_count > 0) {
      articleData.value = {
        ...articleData.value,
        article: {
          ...articleData.value.article,
          comment_count: articleData.value.article.comment_count - 1,
        },
      }
    }

    notice.value = 'Comment deleted.'
  } catch (error) {
    notice.value = error.message || '删除评论失败'
  }
}

async function toggleCommentLike(commentId) {
  if (!commentId) return

  if (!userProfile.value) {
    openLogin()
    notice.value = 'Please login before liking comments.'
    return
  }

  try {
    const data = await api.toggleCommentLike(commentId)
    articleComments.value = articleComments.value.map((c) =>
      c.id === commentId ? { ...c, is_liked: data.is_liked, like_count: data.like_count } : c,
    )
  } catch (error) {
    notice.value = error.message || '点赞失败'
  }
}

function openForumCreateDialog() {
  if (!userProfile.value) {
    openLogin()
    notice.value = 'Please login before posting.'
    return
  }
  if (!forumData.value.categories.length) {
    forumCategoryCreateDialogVisible.value = true
    notice.value = 'Create a forum category first, then post there.'
    return
  }

  forumCreateDialogVisible.value = true
}

function closeForumCreateDialog() {
  forumCreateDialogVisible.value = false
}

function openForumCategoryCreateDialog() {
  if (!userProfile.value) {
    openLogin()
    notice.value = 'Please login before creating your forum.'
    return
  }

  forumCategoryCreateDialogVisible.value = true
}

function closeForumCategoryCreateDialog() {
  forumCategoryCreateDialogVisible.value = false
}

async function submitForumThread(payload) {
  if (forumThreadSubmitting.value) return

  forumThreadSubmitting.value = true

  try {
    const newThread = await api.createForumThread(payload)
    forumCreateDialogVisible.value = false
    notice.value = newThread?.status === 'rejected'
      ? '帖子未通过自动审核，请调整内容后重新提交。'
      : '帖子已提交审核，通过后公开显示。'
    await loadPageData()
  } catch (error) {
    notice.value = error.message || '发布失败'
  } finally {
    forumThreadSubmitting.value = false
  }
}

async function submitForumCategory(payload) {
  if (forumCategorySubmitting.value) return

  forumCategorySubmitting.value = true

  try {
    const category = await api.createForumCategory(payload)
    forumCategoryCreateDialogVisible.value = false
    forumData.value = {
      ...forumData.value,
      categories: [...forumData.value.categories, category].sort(
        (a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || Number(a.id || 0) - Number(b.id || 0),
      ),
    }
    notice.value = 'Forum created: ' + category.name + '.'
    navigate(`/forum?category=${encodeURIComponent(category.slug)}`)
  } catch (error) {
    notice.value = error.message || '创建论坛失败'
  } finally {
    forumCategorySubmitting.value = false
  }
}

function setForumCategory(slug) {
  const params = new URLSearchParams(route.value.query)
  if (slug) {
    params.set('category', slug)
  } else {
    params.delete('category')
  }
  navigate(`/forum?${params.toString()}`)
}

function setForumSort(sort) {
  const params = new URLSearchParams(route.value.query)
  params.set('sort', sort)
  navigate(`/forum?${params.toString()}`)
}

function openForumHome() {
  navigate('/forum')
}

function openForumThread(id) {
  navigate(`/forum/thread/${id}`)
}

function backToForumList() {
  navigate('/forum')
}

async function toggleForumThreadLike() {
  if (!forumThreadData.value?.thread) return

  if (!userProfile.value) {
    openLogin()
    notice.value = 'Please login before liking.'
    return
  }

  try {
    const data = await api.toggleForumThreadLike(forumThreadData.value.thread.id)
    forumThreadLikeStatus.value = data
    forumThreadData.value = {
      ...forumThreadData.value,
      thread: {
        ...forumThreadData.value.thread,
        like_count: Number(data.like_count || 0),
        is_liked: Boolean(data.is_liked),
      },
    }
  } catch (error) {
    notice.value = error.message || '点赞失败'
  }
}

async function submitForumPost(content) {
  if (!forumThreadData.value?.thread || forumPostSubmitting.value) return

  if (!userProfile.value) {
    openLogin()
    notice.value = 'Please login before replying.'
    return
  }

  if (forumThreadData.value.thread.is_locked) {
    notice.value = 'Thread is locked and no longer accepts replies.'
    return
  }

  forumPostSubmitting.value = true

  try {
    const newPost = await api.createForumPost(forumThreadData.value.thread.id, content)
    if (newPost?.status === 'published') {
      const nextReplyCount = (forumThreadData.value.thread.reply_count || 0) + 1
      const nextLastReplyAt = newPost?.created_at || new Date().toISOString()
      forumThreadData.value = {
        ...forumThreadData.value,
        posts: [
          ...forumThreadData.value.posts,
          {
            ...newPost,
            is_liked: Boolean(newPost?.is_liked),
          },
        ],
        thread: {
          ...forumThreadData.value.thread,
          reply_count: nextReplyCount,
          last_reply_at: nextLastReplyAt,
        },
      }
      notice.value = '回复发表成功'
    } else {
      notice.value = newPost?.status === 'rejected'
        ? '回复未通过自动审核，请调整内容后重新提交。'
        : '回复已提交审核，通过后公开显示。'
    }
  } catch (error) {
    notice.value = error.message || '回复失败'
  } finally {
    forumPostSubmitting.value = false
  }
}

async function toggleForumPostLike(postId) {
  if (!forumThreadData.value?.thread || !postId || forumPostLikeSubmittingId.value) {
    return
  }

  if (!userProfile.value) {
    openLogin()
    notice.value = 'Please login before liking replies.'
    return
  }

  forumPostLikeSubmittingId.value = postId

  try {
    const data = await api.toggleForumPostLike(postId)
    forumThreadData.value = {
      ...forumThreadData.value,
      posts: forumThreadData.value.posts.map((item) =>
        Number(item.id) === Number(postId)
          ? {
              ...item,
              like_count: Number(data.like_count || 0),
              is_liked: Boolean(data.is_liked),
            }
          : item,
      ),
    }
  } catch (error) {
    notice.value = error.message || '回复点赞失败'
  } finally {
    forumPostLikeSubmittingId.value = null
  }
}

async function shareForumThread() {
  const thread = forumThreadData.value?.thread

  if (!thread) {
    return
  }

  const shareUrl = `${window.location.origin}/forum/thread/${thread.id}`

  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl)
      notice.value = 'Thread link copied.'
      return
    }
  } catch (error) {
    // ignore and fallback to window.open
  }

  window.open(shareUrl, '_blank', 'noopener,noreferrer')
  notice.value = 'Thread link opened in a new window.'
}

const countdown = computed(() => {
  const target = new Date(homeData.value.site.countdownTarget).getTime()
  const diff = Math.max(target - nowTime.value, 0)
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24)
  const minutes = Math.floor((diff / (1000 * 60)) % 60)
  const seconds = Math.floor((diff / 1000) % 60)

  return { days, hours, minutes, seconds }
})

const article = computed(() => articleData.value.article)
const relatedArticles = computed(() => articleData.value.related || [])
const isLoggedIn = computed(() => Boolean(userProfile.value))
const allAnnouncements = computed(() =>
  announcementItems.value.length ? announcementItems.value : homeData.value.announcements || [],
)
const currentMembership = computed(() => memberCenter.value.membership || createFallbackMemberCenter(userProfile.value).membership)
const premiumArticles = computed(
  () => memberCenter.value.premiumArticles?.length
    ? memberCenter.value.premiumArticles
    : createFallbackMemberCenter(userProfile.value).premiumArticles,
)
const memberHighlights = computed(
  () => memberCenter.value.serviceHighlights?.length
    ? memberCenter.value.serviceHighlights
    : createFallbackMemberCenter(userProfile.value).serviceHighlights,
)
const memberOrders = computed(() => memberCenter.value.orders || [])
const purchasedArticles = computed(() => memberCenter.value.purchasedArticles || [])
const canViewCurrentArticle = computed(
  () => !article.value?.is_premium || userProfile.value?.access_scope === 'premium' || userProfile.value?.role === 'admin',
)
const currentArticleExternalAccess = computed(() => ({
  enabled: false,
  mode: 'public',
  required_plan_id: null,
  required_plan_name: null,
  can_view: false,
  needs_login: false,
  needs_purchase: false,
  needs_membership_upgrade: false,
  purchased: false,
  daily_limit: null,
  daily_used: 0,
  daily_remaining: null,
  message: '',
  ...(article.value?.external_access || {}),
}))
const articlePreviewText = computed(() => stripHtml(article.value?.content || '').slice(0, 140))
const communityCtaHref = computed(
  () => resolveJumpLink({ link_url: homeData.value.site.communityCta }) || '#',
)

const csContactText = computed(() => homeData.value.site?.csContactText || '扫描此二维码联系客服')
const csQrCodeUrl = computed(() => homeData.value.site?.csQrCodeUrl || '')
const csTechText = computed(() => homeData.value.site?.csTechText || '如果出现技术问题请联系此客服')
const csTechQrCodeUrl = computed(() => homeData.value.site?.csTechQrCodeUrl || '')
const forumThread = computed(() => forumThreadData.value?.thread || null)
const forumPosts = computed(() => forumThreadData.value?.posts || [])

watch(
  () => route.value.fullPath,
  async () => {
    searchText.value = route.value.query.search || ''
    await loadCurrentPage()
  },
  { immediate: true },
)

onMounted(async () => {
  await loadUserProfile()
  await loadMemberPlans()
  await loadAnnouncements()
  window.addEventListener('scroll', syncSiteNavPinState, { passive: true })
  window.addEventListener('resize', syncSiteNavPinState)
  syncSiteNavPinState()
  countdownTimer = window.setInterval(() => {
    nowTime.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', syncSiteNavPinState)
  window.removeEventListener('resize', syncSiteNavPinState)
  clearPaymentPolling()
  if (countdownTimer) {
    window.clearInterval(countdownTimer)
  }
})
</script>

<template>
  <a href="#main-content" class="skip-link">跳转到主要内容</a>
  <main class="page-shell" id="main-content" aria-label="主要内容">
    <AppHeroBanner
      ref="heroBannerRef"
      :route="route"
      :home-data="homeData"
      :is-nav-pinned="isNavPinned"
      :site-nav-height="siteNavHeight"
      :is-logged-in="isLoggedIn"
      :user-profile="userProfile"
      :current-membership="currentMembership"
      :search-text="searchText"
      :article-title="article?.title || ''"
      :resolve-jump-link="resolveJumpLink"
      @navigate="navigate"
      @update:searchText="setSearchText"
      @submit-search="submitSearch"
      @open-jump-link="openJumpLink"
      @open-login="openLogin"
      @open-register="openRegister"
      @logout-user="logoutUser"
      @open-member-area="openMemberArea"
      @open-user-center="openUserCenter"
      @open-customer-service="csDialogVisible = true"
      @open-category="openCategory"
    />

    <div v-if="loading" class="page-state loading-overlay">
      <span class="loading-spinner"></span>
      <span>正在加载页面数据...</span>
    </div>
    <div v-else-if="notice" class="page-state page-state--soft">{{ notice }}</div>

    <HomePage
      v-if="route.page === 'home'"
      :home-data="homeData"
      :countdown="countdown"
      :community-cta-href="communityCtaHref"
      :is-logged-in="isLoggedIn"
      :user-profile="userProfile"
      :current-membership="currentMembership"
      :all-announcements="allAnnouncements"
      :resolve-jump-link="resolveJumpLink"
      :format-announcement-time="formatAnnouncementTime"
      :get-announcement-type-label="getAnnouncementTypeLabel"
      @open-article="openArticle"
      @open-category="openCategory"
      @navigate="navigate"
      @open-community-channel="openCommunityChannel"
      @open-member-area="openMemberArea"
      @open-register="openRegister"
    />

    <DiscoverPage
      v-else-if="route.page === 'discover'"
      :route-query="route.query"
      :search-text="searchText"
      :categories="homeData.categories"
      :items="discoverData.items"
      :site-brand-avatar-url="homeData.site?.brandAvatarUrl"
      @update:searchText="setSearchText"
      @submit-search="submitSearch"
      @set-discover-category="setDiscoverCategory"
      @set-sort="setSort"
      @open-article="openArticle"
    />

    <UserCenterPage
      v-else-if="route.page === 'user-center'"
      :user-profile="userProfile"
      :current-membership="currentMembership"
      :member-loading="memberLoading"
      :member-highlights="memberHighlights"
      :member-plans="memberPlans"
      :member-submitting-plan-id="memberSubmittingPlanId"
      :premium-articles="premiumArticles"
      :orders="memberOrders"
      :purchased-articles="purchasedArticles"
      @profile-updated="handleMemberProfileUpdated"
      @activate-membership="activateMembership"
      @open-recommended-article="openMemberRecommendedArticle"
      @open-login="openLogin"
    />

    <!-- Debug: route.page = {{ route.page }}, article exists = {{ !!article }} -->
    <ArticlePage
      v-else-if="route.page === 'article' && article"
      :article="article"
      :related-articles="relatedArticles"
      :can-view-current-article="canViewCurrentArticle"
      :is-logged-in="isLoggedIn"
      :current-membership="currentMembership"
      :current-user="userProfile"
      :external-access="currentArticleExternalAccess"
      :external-link-submitting="externalLinkSubmitting"
      :external-purchase-submitting="externalPurchaseSubmitting"
      :article-preview-text="articlePreviewText"
      :like-status="articleLikeStatus"
      :comments="articleComments"
      :comments-loading="commentsLoading"
      :comment-submitting="commentSubmitting"
      @open-member-area="openMemberArea"
      @open-register="openRegister"
      @open-login="openLogin"
      @open-external-link="openArticleExternalLink"
      @purchase-external-link="purchaseArticleExternalLink"
      @open-remote-help-payment="openRemoteHelpPayment"
      @navigate-home="navigateHome"
      @open-article="openArticle"
      @toggle-like="toggleArticleLike"
      @submit-comment="submitComment"
      @delete-comment="deleteComment"
      @toggle-comment-like="toggleCommentLike"
    />


    <ForumPage
      v-else-if="route.page === 'forum'"
      :threads="forumData.threads"
      :categories="forumData.categories"
      :current-category="route.query.category || ''"
      :current-sort="route.query.sort || 'latest'"
      :is-logged-in="isLoggedIn"
      @open-thread="openForumThread"
      @open-category="setForumCategory"
      @set-sort="setForumSort"
      @open-create-dialog="openForumCreateDialog"
      @open-create-category-dialog="openForumCategoryCreateDialog"
    />

    <ForumThreadPage
      v-else-if="route.page === 'forum-thread' && forumThread"
      :thread="forumThread"
      :posts="forumPosts"
      :is-logged-in="isLoggedIn"
      :current-user="userProfile"
      :like-status="forumThreadLikeStatus"
      :post-submitting="forumPostSubmitting"
      :post-like-submitting-id="forumPostLikeSubmittingId"
      @toggle-like="toggleForumThreadLike"
      @toggle-post-like="toggleForumPostLike"
      @submit-post="submitForumPost"
      @share-thread="shareForumThread"
      @open-login="openLogin"
      @back-to-list="backToForumList"
    />


    <footer class="site-footer">
      <div class="page-wrap">
        <p>{{ homeData.site.footerNote }}</p>
      </div>
    </footer>

    <AnnouncementDialog
      v-if="announcementDialogVisible"
      :unread-announcements="unreadAnnouncements"
      :notifications="notifications"
      :notification-unread-count="notificationUnreadCount"
      :is-logged-in="isLoggedIn"
      :announcement-read-submitting="announcementReadSubmitting"
      :format-announcement-time="formatAnnouncementTime"
      @close="closeAnnouncementDialog"
      @open-notification="openNotificationTarget"
    />

    <AuthDialog
      v-if="authDialogVisible"
      :auth-mode="authMode"
      :auth-form="authForm"
      :auth-submitting="authSubmitting"
      :auth-error="authError"
      @close="closeAuthDialog"
      @submit="submitAuth"
      @update:authMode="setAuthMode"
      @update-field="updateAuthField"
    />

    <MemberDialog
      v-if="memberDialogVisible"
      :user-profile="userProfile"
      :current-membership="currentMembership"
      :member-loading="memberLoading"
      :member-highlights="memberHighlights"
      :member-plans="memberPlans"
      :member-submitting-plan-id="memberSubmittingPlanId"
      :premium-articles="premiumArticles"
      :orders="memberOrders"
      :purchased-articles="purchasedArticles"
      @close="closeMemberDialog"
      @profile-updated="handleMemberProfileUpdated"
      @activate-membership="activateMembership"
      @open-recommended-article="openMemberRecommendedArticle"
    />

    <CustomerServiceDialog
      v-if="csDialogVisible"
      :contact-text="csContactText"
      :qr-code-url="csQrCodeUrl"
      :tech-text="csTechText"
      :tech-qr-code-url="csTechQrCodeUrl"
      @close="csDialogVisible = false"
    />

    <PaymentDialog
      :visible="paymentDialogVisible"
      :title="paymentDialogTitle"
      :description="paymentDialogDescription"
      :order="paymentOrder"
      :selected-channel="paymentSelectedChannel"
      :creating="paymentCreating"
      :polling="paymentPolling"
      :error-message="paymentError"
      @close="closePaymentDialog"
      @choose-channel="handlePaymentChannel"
      @refresh-status="refreshPaymentOrderStatus"
    />

    <ForumCreateDialog
      :visible="forumCreateDialogVisible"
      :categories="forumData.categories"
      :submitting="forumThreadSubmitting"
      @close="closeForumCreateDialog"
      @submit="submitForumThread"
    />

    <ForumCategoryCreateDialog
      :visible="forumCategoryCreateDialogVisible"
      :submitting="forumCategorySubmitting"
      @close="closeForumCategoryCreateDialog"
      @submit="submitForumCategory"
    />
  </main>
</template>

