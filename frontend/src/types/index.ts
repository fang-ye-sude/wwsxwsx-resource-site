// 站点配置
export interface SiteSettings {
  name: string
  tagline: string
  heroTitle: string
  heroSubtitle: string
  heroBackgroundUrl?: string
  heroKeywords: string[]
  brandAvatarUrl?: string
  footerNote: string
  memberTitle: string
  memberDescription: string
  playerTitle: string
  playerDescription: string
  countdownTitle: string
  countdownTarget: string
  communityCta: string
}

// 分类
export interface Category {
  id: number
  parent_id: number | null
  name: string
  slug: string
  accent_color: string
  icon_text: string
  article_count: number
  children?: Category[]
}

// 文章
export interface Article {
  id: number
  title: string
  slug: string
  excerpt: string
  content?: string
  cover_url: string
  category_id: number
  category_name?: string
  category_slug?: string
  accent_color?: string
  tags?: string
  price_label: string
  view_count: number
  download_count: number
  favorite_count: number
  comment_count: number
  is_featured: boolean
  is_premium: boolean
  external_link?: string
  external_access_mode: string
  required_plan_id?: string
  external_purchase_price: number
  status: string
  published_at?: string
  created_at: string
  updated_at: string
}

// 首页响应
export interface HomeResponse {
  site: SiteSettings
  categories: Category[]
  categoriesFlat: Category[]
  featured: Article[]
  latest: Article[]
  announcements: Announcement[]
  countdown: CountdownInfo
  stats: StatItem[]
  highlight: HighlightItem
}

// 公告
export interface Announcement {
  id: number
  title: string
  content: string
  type: 'info' | 'warning' | 'success' | 'error'
  is_active: boolean
  created_at: string
}

// 倒计时
export interface CountdownInfo {
  countdownTitle: string
  countdownTarget: string
}

// 统计
export interface StatItem {
  label: string
  value: string
}

// 精选
export interface HighlightItem {
  title: string
  cover_url: string
  slug: string
}

// 发现页响应
export interface DiscoverResponse {
  items: Article[]
  total: number
  page: number
  pageSize: number
}

// 用户
export interface User {
  id: number
  username: string
  nickname: string
  role: string
  avatar_url: string
  plan_name: string
  membership_expires_at?: string
  status: string
}

// 会员计划
export interface MemberPlan {
  id: string
  name: string
  price: number
  duration_days: number
  features: string[]
  is_active: boolean
}

// 论坛分类
export interface ForumCategory {
  id: number
  name: string
  slug: string
  description?: string
}

// 论坛帖子
export interface ForumThread {
  id: number
  title: string
  content: string
  author_id: number
  author_nickname: string
  author_avatar?: string
  category_id: number
  view_count: number
  reply_count: number
  like_count: number
  is_liked: boolean
  is_pinned: boolean
  created_at: string
}

// 论坛回复
export interface ForumPost {
  id: number
  thread_id: number
  content: string
  author_id: number
  author_nickname: string
  author_avatar?: string
  like_count: number
  is_liked: boolean
  created_at: string
}

// 路由信息
export interface RouteInfo {
  page: string
  slug?: string
  threadId?: string
  fullPath: string
  query: Record<string, string>
}

// 通用 API 响应
export interface ApiResponse<T = unknown> {
  ok: boolean
  data?: T
  message?: string
}
