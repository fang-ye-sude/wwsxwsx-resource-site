import {
  fallbackHome,
  fallbackDiscover,
  fallbackCommunity,
  fallbackMemberPlans,
  createFallbackMemberCenter,
  getFallbackArticle,
  fallbackForumCategories,
  fallbackForumThreads,
  getFallbackForumThread,
} from './fallback-data'
import type {
  HomeResponse,
  DiscoverResponse,
  Article,
  Announcement,
  MemberPlan,
  ForumCategory,
  ForumThread,
  User,
} from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string || '').replace(/\/$/, '')

function buildUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path
}

interface RequestOptions {
  method?: string
  body?: unknown
  headers?: Record<string, string>
}

async function request<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await fetch(buildUrl(path), { credentials: 'include' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const payload = await response.json()
    return (payload.data as T) ?? fallback
  } catch (error) {
    console.error(`Request failed: ${path}`, error)
    return fallback
  }
}

async function requestStrict<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const requestOptions: RequestInit = {
    credentials: 'include',
    ...options,
    headers: { ...(options.headers || {}) },
  }

  if (options.body && !(options.body instanceof FormData)) {
    requestOptions.body = JSON.stringify(options.body)
    ;(requestOptions.headers as Record<string, string>)['Content-Type'] = 'application/json'
  }

  const response = await fetch(buildUrl(path), requestOptions)
  const payload = await response.json().catch(() => ({ ok: false }))

  if (!response.ok || payload.ok === false) {
    throw new Error(payload.message || '请求失败')
  }

  return payload.data as T
}

export const api = {
  fetchHome: () => request<HomeResponse>('/api/public/home', fallbackHome as unknown as HomeResponse),
  fetchArticles: (query: Record<string, string> = {}) => {
    const params = new URLSearchParams()
    Object.entries(query).forEach(([k, v]) => { if (v) params.set(k, v) })
    const suffix = params.toString() ? `?${params}` : ''
    return request<DiscoverResponse>(`/api/public/articles${suffix}`, fallbackDiscover as unknown as DiscoverResponse)
  },
  fetchArticle: (slug: string) => request<Article>(`/api/public/articles/${slug}`, getFallbackArticle(slug) as unknown as Article),
  fetchArticleExternalLink: (slug: string) => requestStrict(`/api/public/articles/${slug}/external-link`),
  purchaseArticleExternalLink: (slug: string) => requestStrict(`/api/public/articles/${slug}/external-link/purchase`, { method: 'POST' }),
  fetchCommunity: () => request('/api/public/community', fallbackCommunity),
  fetchAnnouncements: () => request<Announcement[]>('/api/public/announcements', (fallbackHome.announcements || []) as Announcement[]),
  fetchUnreadAnnouncements: () => request<Announcement[]>('/api/public/announcements/unread', []),
  markAnnouncementsRead: (ids: number[]) => requestStrict('/api/public/announcements/read', { method: 'POST', body: { ids } }),
  fetchNotifications: () => requestStrict('/api/public/notifications'),
  markNotificationsRead: (ids: number[] = []) => requestStrict('/api/public/notifications/read', { method: 'POST', body: { ids } }),
  fetchMemberPlans: () => request<MemberPlan[]>('/api/auth/user/plans', fallbackMemberPlans as MemberPlan[]),
  fetchMemberCenter: (profile: User | null = null) => request('/api/auth/user/center', createFallbackMemberCenter(profile)),
  fetchUserProfile: () => requestStrict<User>('/api/auth/user/profile'),
  updateUserProfile: (payload: Partial<User>) => requestStrict('/api/auth/user/profile', { method: 'PUT', body: payload }),
  updateUserPassword: (payload: { oldPassword: string; newPassword: string }) => requestStrict('/api/auth/user/password', { method: 'PUT', body: payload }),
  uploadUserAvatar: (file: File) => {
    const fd = new FormData(); fd.append('file', file)
    return requestStrict('/api/auth/user/avatar', { method: 'POST', body: fd })
  },
  loginUser: (payload: { username: string; password: string }) => requestStrict('/api/auth/user/login', { method: 'POST', body: payload }),
  registerUser: (payload: { username: string; nickname: string; password: string }) => requestStrict('/api/auth/user/register', { method: 'POST', body: payload }),
  logoutUser: () => requestStrict('/api/auth/user/logout', { method: 'POST' }),
  upgradeMembership: (planId: string) => requestStrict('/api/auth/user/membership', { method: 'POST', body: { planId } }),
  createMembershipOrder: (planId: string, channel: string) => requestStrict('/api/payments/membership/orders', { method: 'POST', body: { planId, channel } }),
  createArticleOrder: (slug: string, channel: string) => requestStrict(`/api/payments/articles/${slug}/orders`, { method: 'POST', body: { channel } }),
  createRemoteHelpOrder: (slug: string, channel: string) => requestStrict('/api/payments/remote-help/orders', { method: 'POST', body: { slug, channel } }),
  fetchPaymentOrder: (orderNo: string) => requestStrict(`/api/payments/orders/${orderNo}`),
  fetchArticleComments: (slug: string) => request(`/api/public/articles/${slug}/comments`, []),
  createArticleComment: (slug: string, content: string, parentId: number | null = null) => requestStrict(`/api/public/articles/${slug}/comments`, { method: 'POST', body: { content, parent_id: parentId } }),
  deleteComment: (commentId: number) => requestStrict(`/api/public/comments/${commentId}`, { method: 'DELETE' }),
  fetchArticleLikeStatus: (slug: string) => request(`/api/public/articles/${slug}/like`, { is_liked: false, like_count: 0 }),
  toggleArticleLike: (slug: string) => requestStrict(`/api/public/articles/${slug}/like`, { method: 'POST' }),
  toggleCommentLike: (commentId: number) => requestStrict(`/api/public/comments/${commentId}/like`, { method: 'POST' }),
  toggleUserFollow: (userId: number) => requestStrict(`/api/public/users/${userId}/follow`, { method: 'POST' }),
  createPrivateMessage: (userId: number, payload: { content: string }) => requestStrict(`/api/public/users/${userId}/messages`, { method: 'POST', body: payload }),
  submitRemoteHelpRequest: (payload: Record<string, unknown>) => requestStrict('/api/public/remote-help/requests', { method: 'POST', body: payload }),
  fetchForumCategories: () => request<ForumCategory[]>('/api/public/forum/categories', fallbackForumCategories as ForumCategory[]),
  createForumCategory: (payload: { name: string; slug: string }) => requestStrict('/api/public/forum/categories', { method: 'POST', body: payload }),
  fetchForumThreads: (query: Record<string, string> = {}) => {
    const params = new URLSearchParams()
    Object.entries(query).forEach(([k, v]) => { if (v) params.set(k, v) })
    return request(`/api/public/forum/threads${params.toString() ? `?${params}` : ''}`, { threads: fallbackForumThreads, categories: fallbackForumCategories })
  },
  fetchForumThread: (id: string) => request<ForumThread>(`/api/public/forum/threads/${id}`, getFallbackForumThread(id) as ForumThread),
  createForumThread: (payload: { title: string; content: string; category_id: number }) => requestStrict('/api/public/forum/threads', { method: 'POST', body: payload }),
  createForumPost: (threadId: string, content: string) => requestStrict(`/api/public/forum/threads/${threadId}/posts`, { method: 'POST', body: { content } }),
  toggleForumThreadLike: (threadId: string) => requestStrict(`/api/public/forum/threads/${threadId}/like`, { method: 'POST' }),
  toggleForumPostLike: (postId: number) => requestStrict(`/api/public/forum/posts/${postId}/like`, { method: 'POST' }),
}
