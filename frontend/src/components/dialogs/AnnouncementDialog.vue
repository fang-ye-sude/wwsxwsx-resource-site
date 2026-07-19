<script setup>
defineProps({
  unreadAnnouncements: {
    type: Array,
    default: () => [],
  },
  notifications: {
    type: Array,
    default: () => [],
  },
  notificationUnreadCount: {
    type: Number,
    default: 0,
  },
  isLoggedIn: {
    type: Boolean,
    default: false,
  },
  announcementReadSubmitting: {
    type: Boolean,
    default: false,
  },
  formatAnnouncementTime: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits(['close', 'open-notification'])

function notificationTypeLabel(type) {
  const map = {
    article_comment: '文章评论',
    article_comment_reply: '评论回复',
    article_like: '文章点赞',
    comment_like: '评论点赞',
    forum_reply: '帖子回复',
    forum_thread_like: '帖子点赞',
    forum_post_like: '回复点赞',
  }
  return map[type] || '互动通知'
}
</script>

<template>
  <div class="auth-backdrop" @click.self="emit('close')">
    <div class="announcement-card notification-card">
      <button type="button" class="auth-close" aria-label="关闭" @click="emit('close')">×</button>
      <span class="section-kicker">通知中心</span>
      <h3>
        {{ isLoggedIn ? `你有 ${notificationUnreadCount} 条未读通知` : `你有 ${unreadAnnouncements.length} 条未读公告` }}
      </h3>
      <p>
        {{
          isLoggedIn
            ? '这里会汇总别人对你内容的评论、回复和点赞，也会显示站内公告提醒。'
            : '游客模式下仅展示站内公告，登录后可查看互动通知。'
        }}
      </p>

      <div v-if="isLoggedIn" class="notification-section">
        <div class="notification-section__head">
          <strong>互动通知</strong>
          <span>{{ notifications.length }} 条</span>
        </div>
        <div v-if="notifications.length" class="notification-list">
          <button
            v-for="item in notifications"
            :key="item.id"
            type="button"
            class="notification-item"
            :class="{ 'notification-item--unread': !item.is_read }"
            @click="emit('open-notification', item)"
          >
            <div class="notification-item__top">
              <strong>{{ item.title }}</strong>
              <span>{{ notificationTypeLabel(item.type) }}</span>
            </div>
            <p v-if="item.content">{{ item.content }}</p>
            <div class="announcement-item__time">
              {{ formatAnnouncementTime(item.created_at) || '刚刚' }}
            </div>
          </button>
        </div>
        <p v-else class="notification-empty">暂无互动通知。</p>
      </div>

      <div v-if="unreadAnnouncements.length" class="notification-section">
        <div class="notification-section__head">
          <strong>站内公告</strong>
          <span>{{ unreadAnnouncements.length }} 条未读</span>
        </div>
        <div class="announcement-list">
          <article
            v-for="announcement in unreadAnnouncements"
            :key="announcement.id"
            class="announcement-item"
          >
            <div class="announcement-item__top">
              <strong>{{ announcement.title }}</strong>
              <span>{{ announcement.type || 'info' }}</span>
            </div>
            <p>{{ announcement.content }}</p>
            <div class="announcement-item__time">
              {{ formatAnnouncementTime(announcement.updated_at || announcement.created_at) || '刚刚发布' }}
            </div>
          </article>
        </div>
      </div>

      <div class="auth-actions announcement-card__actions">
        <button
          type="button"
          class="pill-btn"
          :disabled="announcementReadSubmitting"
          @click="emit('close')"
        >
          {{ announcementReadSubmitting ? '处理中...' : '全部知道了' }}
        </button>
      </div>
    </div>
  </div>
</template>
