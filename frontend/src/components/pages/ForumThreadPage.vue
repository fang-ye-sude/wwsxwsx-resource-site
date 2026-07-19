<script setup>
import { computed, ref } from 'vue'
import {
  ArrowLeft,
  ChatDotRound,
  Clock,
  FolderOpened,
  Loading,
  Lock,
  Share,
  Star,
  StarFilled,
  View,
} from '@element-plus/icons-vue'

const props = defineProps({
  thread: { type: Object, required: true },
  posts: { type: Array, default: () => [] },
  isLoggedIn: { type: Boolean, default: false },
  currentUser: { type: Object, default: () => null },
  likeStatus: { type: Object, default: () => ({ is_liked: false, like_count: 0 }) },
  postSubmitting: { type: Boolean, default: false },
  postLikeSubmittingId: { type: [Number, String], default: null },
})

const emit = defineEmits([
  'toggle-like',
  'toggle-post-like',
  'submit-post',
  'share-thread',
  'open-login',
  'back-to-list',
])

const postContent = ref('')
const postSort = ref('asc')
const composerTextareaRef = ref(null)

const isThreadLocked = computed(() => Boolean(props.thread?.is_locked))

const sortedPosts = computed(() => {
  const list = Array.isArray(props.posts) ? [...props.posts] : []
  list.sort((a, b) => {
    const at = new Date(a?.created_at || 0).getTime()
    const bt = new Date(b?.created_at || 0).getTime()
    return postSort.value === 'desc' ? bt - at : at - bt
  })
  return list
})

function normalizeText(value = '') {
  return String(value || '').trim()
}

function formatTime(dateStr) {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return '刚刚'

  const now = new Date()
  const diff = now - date
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  if (hours < 24) return `${hours} 小时前`
  if (days < 30) return `${days} 天前`
  return date.toLocaleDateString('zh-CN')
}

function formatFullTime(dateStr) {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return '未知时间'

  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getAuthorAvatar(item) {
  const seed = encodeURIComponent(item?.author_nickname || item?.title || 'forum-user')
  return item?.author_avatar || `https://api.dicebear.com/9.x/thumbs/svg?seed=${seed}`
}

function focusComposer() {
  if (!props.isLoggedIn) {
    emit('open-login')
    return
  }

  composerTextareaRef.value?.focus()
}

function setPostSort(sort) {
  if (sort === 'asc' || sort === 'desc') {
    postSort.value = sort
  }
}

function handleSubmitPost() {
  const content = normalizeText(postContent.value)

  if (!content || props.postSubmitting || isThreadLocked.value) {
    return
  }

  emit('submit-post', content)
  postContent.value = ''
}

function handleReply(post) {
  if (!props.isLoggedIn) {
    emit('open-login')
    return
  }

  if (isThreadLocked.value) {
    return
  }

  const nickname = normalizeText(post?.author_nickname)
  const prefix = nickname ? `@${nickname} ` : ''
  postContent.value = prefix
  focusComposer()
}

function togglePostLike(post) {
  if (!post?.id || isPostLikeSubmitting(post.id)) {
    return
  }

  emit('toggle-post-like', post.id)
}

function isPostLikeSubmitting(postId) {
  return String(props.postLikeSubmittingId ?? '') !== '' && String(props.postLikeSubmittingId) === String(postId)
}
</script>

<template>
  <section class="thread-section">
    <div class="page-wrap thread-container">
      <nav class="thread-nav">
        <div class="nav-left">
          <button type="button" class="nav-back-btn" @click="emit('back-to-list')">
            <el-icon><ArrowLeft /></el-icon>
            <span>返回列表</span>
          </button>
          <div class="breadcrumb">
            <span class="breadcrumb-item">论坛</span>
            <span class="breadcrumb-separator">/</span>
            <span class="breadcrumb-item breadcrumb-item--category">{{ thread.category_name || '综合讨论' }}</span>
          </div>
        </div>
        <button type="button" class="nav-share-btn" @click="emit('share-thread')">
          <el-icon><Share /></el-icon>
          <span>分享</span>
        </button>
      </nav>

      <div class="thread-layout">
        <main class="thread-main">
          <article class="post-card post-card--op">
            <div class="post-content">
              <div class="post-tags">
                <span class="post-tag post-tag--category">
                  <el-icon><FolderOpened /></el-icon>
                  {{ thread.category_name || '综合讨论' }}
                </span>
                <span v-if="thread.is_pinned" class="post-tag post-tag--pinned">
                  <el-icon><StarFilled /></el-icon>
                  置顶
                </span>
                <span v-if="thread.is_locked" class="post-tag post-tag--locked">
                  <el-icon><Lock /></el-icon>
                  已锁定
                </span>
              </div>
              <h1 class="post-title">{{ thread.title }}</h1>
              <div class="post-body" v-safe-html="thread.content"></div>
            </div>

            <footer class="post-footer">
              <div class="post-author-compact">
                <img :src="getAuthorAvatar(thread)" :alt="thread.author_nickname" class="author-avatar-small">
                <div class="author-info-compact">
                  <strong class="author-name-small">{{ thread.author_nickname }}</strong>
                  <span class="author-meta-small">
                    <el-icon><Clock /></el-icon>
                    {{ formatTime(thread.created_at) }}
                  </span>
                </div>
              </div>
              <div class="post-actions-bar">
                <div class="post-stats">
                  <span class="stat-item">
                    <el-icon><View /></el-icon>
                    <span>{{ thread.view_count || 0 }}</span>
                  </span>
                  <span class="stat-item">
                    <el-icon><ChatDotRound /></el-icon>
                    <span>{{ thread.reply_count || 0 }}</span>
                  </span>
                </div>
                <div class="post-actions">
                  <button type="button" class="action-btn" :class="{ 'is-liked': likeStatus.is_liked }" @click="emit('toggle-like')">
                    <el-icon>
                      <component :is="likeStatus.is_liked ? StarFilled : Star" />
                    </el-icon>
                    <span>{{ likeStatus.like_count || 0 }}</span>
                  </button>
                  <button type="button" class="action-btn" @click="focusComposer">
                    <el-icon><ChatDotRound /></el-icon>
                    <span>回复</span>
                  </button>
                </div>
              </div>
            </footer>
          </article>

          <section class="replies-section">
            <header class="replies-header">
              <div class="replies-title">
                <h2>全部回复 <span class="replies-count">{{ posts.length }}</span></h2>
              </div>
              <div class="replies-sort">
                <button
                  type="button"
                  class="sort-btn"
                  :class="{ 'is-active': postSort === 'asc' }"
                  @click="setPostSort('asc')"
                >
                  正序
                </button>
                <button
                  type="button"
                  class="sort-btn"
                  :class="{ 'is-active': postSort === 'desc' }"
                  @click="setPostSort('desc')"
                >
                  倒序
                </button>
              </div>
            </header>

            <div class="reply-composer">
              <div class="composer-header">
                <h3>{{ isLoggedIn ? '发表回复' : '登录后参与讨论' }}</h3>
              </div>
              <div class="composer-body">
                <textarea
                  ref="composerTextareaRef"
                  v-model="postContent"
                  class="composer-textarea"
                  :placeholder="isThreadLocked ? '当前帖子已锁定，暂时不能回复。' : (isLoggedIn ? '写下你的回复内容...' : '登录后即可参与回复。')"
                  :disabled="!isLoggedIn || postSubmitting || isThreadLocked"
                  rows="4"
                ></textarea>
                <div class="composer-footer">
                  <span v-if="isLoggedIn && !isThreadLocked" class="composer-hint">
                    请发布合法合规内容，违规信息将被删除并依法追究责任。回复提交后需审核，通过后公开显示。
                  </span>
                  <span v-else-if="isThreadLocked" class="composer-hint composer-hint--warning">
                    <el-icon><Lock /></el-icon>
                    当前帖子已锁定
                  </span>
                  <div class="composer-actions">
                    <button
                      v-if="!isLoggedIn"
                      type="button"
                      class="btn btn--primary"
                      @click="emit('open-login')"
                    >
                      登录
                    </button>
                    <button
                      v-else
                      type="button"
                      class="btn btn--primary"
                      :disabled="!postContent.trim() || postSubmitting || isThreadLocked"
                      @click="handleSubmitPost"
                    >
                      <el-icon v-if="postSubmitting" class="is-loading"><Loading /></el-icon>
                      <template v-else>
                        <el-icon><ChatDotRound /></el-icon>
                        发表回复
                      </template>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="posts.length === 0" class="empty-replies">
              <div class="empty-icon">
                <el-icon><ChatDotRound /></el-icon>
              </div>
              <h3>暂无回复</h3>
              <p>欢迎发表第一条回复，参与这次讨论。</p>
            </div>

            <div v-else class="replies-list">
              <article
                v-for="(post, index) in sortedPosts"
                :key="post.id"
                class="reply-card"
              >
                <div class="reply-header">
                  <div class="reply-author">
                    <img :src="getAuthorAvatar(post)" class="reply-avatar" :alt="post.author_nickname">
                    <div class="reply-author-info">
                      <strong class="reply-author-name">{{ post.author_nickname }}</strong>
                      <span class="reply-time">{{ formatTime(post.created_at) }}</span>
                    </div>
                  </div>
                  <span class="floor-number">#{{ index + 1 }}</span>
                </div>
                <div class="reply-body">{{ post.content }}</div>
                <footer class="reply-footer">
                  <button
                    type="button"
                    class="reply-action"
                    :class="{ 'is-active': post.is_liked }"
                    :disabled="isPostLikeSubmitting(post.id)"
                    @click="togglePostLike(post)"
                  >
                    <el-icon>
                      <component :is="post.is_liked ? StarFilled : Star" />
                    </el-icon>
                    <span>{{ post.like_count || 0 }}</span>
                  </button>
                  <button type="button" class="reply-action" @click="handleReply(post)">
                    <el-icon><ChatDotRound /></el-icon>
                    <span>回复</span>
                  </button>
                </footer>
              </article>
            </div>
          </section>
        </main>

        <aside class="thread-sidebar">
          <div class="sidebar-card">
            <h3 class="sidebar-title">作者信息</h3>
            <div class="author-profile">
              <img :src="getAuthorAvatar(thread)" class="author-profile__avatar" :alt="thread.author_nickname">
              <strong class="author-profile__name">{{ thread.author_nickname }}</strong>
            </div>
          </div>

          <div class="sidebar-card">
            <h3 class="sidebar-title">帖子数据</h3>
            <div class="thread-stats">
              <div class="stat-row">
                <span class="stat-label">发布时间</span>
                <span class="stat-value">{{ formatFullTime(thread.created_at) }}</span>
              </div>
              <div class="stat-row">
                <span class="stat-label">浏览</span>
                <span class="stat-value">{{ thread.view_count || 0 }}</span>
              </div>
              <div class="stat-row">
                <span class="stat-label">回复</span>
                <span class="stat-value">{{ thread.reply_count || 0 }}</span>
              </div>
              <div class="stat-row">
                <span class="stat-label">点赞</span>
                <span class="stat-value">{{ likeStatus.like_count || 0 }}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </section>
</template>

<style scoped>
.thread-section {
  padding: 20px 0 60px;
  background: var(--bg-secondary);
  min-height: 100vh;
}

.thread-container {
  max-width: 1200px;
}

.thread-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
  gap: 16px;
}

.nav-left {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.nav-back-btn,
.nav-share-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid var(--border-light);
  color: var(--text-primary);
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 14px;
}

.breadcrumb-item--category {
  color: var(--primary);
  font-weight: 600;
}

.thread-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 20px;
}

.post-card,
.sidebar-card,
.reply-composer,
.reply-card {
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.06);
}

.post-card {
  overflow: hidden;
}

.post-content {
  padding: 24px;
}

.post-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.post-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}

.post-tag--category {
  background: rgba(59, 130, 246, 0.12);
  color: #2563eb;
}

.post-tag--pinned {
  background: rgba(245, 158, 11, 0.14);
  color: #d97706;
}

.post-tag--locked {
  background: rgba(239, 68, 68, 0.12);
  color: #dc2626;
}

.post-title {
  margin: 0 0 18px;
  font-size: 30px;
  line-height: 1.3;
  color: var(--text-primary);
}

.post-body {
  color: var(--text-primary);
  line-height: 1.9;
}

.post-body :deep(p) {
  margin: 0 0 1em;
}

.post-body :deep(img) {
  max-width: 100%;
  border-radius: 10px;
  margin: 16px 0;
}

.post-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px;
  border-top: 1px solid var(--border-light);
  background: #fcfcfd;
}

.post-author-compact {
  display: flex;
  align-items: center;
  gap: 10px;
}

.author-avatar-small,
.reply-avatar,
.author-profile__avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  object-fit: cover;
}

.author-name-small,
.reply-author-name,
.author-profile__name {
  color: var(--text-primary);
}

.author-meta-small,
.reply-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-tertiary);
  font-size: 13px;
}

.post-actions-bar,
.post-stats,
.post-actions,
.reply-footer,
.replies-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.post-actions-bar {
  justify-content: space-between;
  flex: 1;
}

.stat-item,
.action-btn,
.reply-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-secondary);
}

.action-btn.is-liked,
.reply-action.is-active {
  color: #f59e0b;
}

.replies-section {
  margin-top: 20px;
}

.replies-header {
  justify-content: space-between;
  margin-bottom: 16px;
}

.replies-title h2 {
  margin: 0;
  color: var(--text-primary);
  font-size: 22px;
}

.replies-count {
  color: var(--primary);
}

.replies-sort {
  display: flex;
  gap: 8px;
}

.sort-btn {
  padding: 8px 14px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--border-light);
  color: var(--text-secondary);
}

.sort-btn.is-active {
  background: rgba(59, 130, 246, 0.12);
  color: var(--primary);
  border-color: rgba(59, 130, 246, 0.22);
}

.reply-composer {
  padding: 18px;
  margin-bottom: 18px;
}

.composer-header h3 {
  margin: 0 0 12px;
  color: var(--text-primary);
  font-size: 18px;
}

.composer-textarea {
  width: 100%;
  min-height: 120px;
  border: 1px solid var(--border-medium);
  border-radius: 12px;
  padding: 12px 14px;
  resize: vertical;
  font: inherit;
  color: var(--text-primary);
  background: #fff;
}

.composer-textarea:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(99, 119, 255, 0.12);
}

.composer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}

.composer-hint {
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.7;
}

.composer-hint--warning {
  color: #dc2626;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  border-radius: 12px;
}

.btn--primary {
  background: var(--primary);
  color: #fff;
}

.empty-replies {
  padding: 48px 24px;
  text-align: center;
  background: #fff;
  border-radius: 16px;
  color: var(--text-secondary);
}

.empty-icon {
  display: inline-flex;
  margin-bottom: 14px;
  font-size: 32px;
  color: var(--primary);
}

.replies-list {
  display: grid;
  gap: 14px;
}

.reply-card {
  padding: 18px;
}

.reply-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.reply-author {
  display: flex;
  align-items: center;
  gap: 10px;
}

.reply-body {
  margin: 14px 0 12px;
  color: var(--text-primary);
  line-height: 1.8;
  white-space: pre-wrap;
}

.floor-number {
  color: var(--text-tertiary);
  font-size: 13px;
}

.thread-sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sidebar-card {
  padding: 18px;
}

.sidebar-title {
  margin: 0 0 14px;
  color: var(--text-primary);
  font-size: 16px;
}

.author-profile {
  display: flex;
  align-items: center;
  gap: 12px;
}

.thread-stats {
  display: grid;
  gap: 12px;
}

.stat-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--text-secondary);
}

.stat-value {
  color: var(--text-primary);
  font-weight: 600;
  text-align: right;
}

@media (max-width: 980px) {
  .thread-layout {
    grid-template-columns: 1fr;
  }

  .thread-sidebar {
    order: -1;
  }

  .post-footer,
  .composer-footer,
  .replies-header {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
