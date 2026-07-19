<script setup>
defineProps({
  announcement: {
    type: Object,
    required: true,
  },
  formatAnnouncementTime: {
    type: Function,
    required: true,
  },
  getAnnouncementTypeLabel: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits(['close'])
</script>

<template>
  <div class="auth-backdrop" @click.self="emit('close')">
    <div class="announcement-detail-card">
      <button type="button" class="auth-close" @click="emit('close')">×</button>
      <span class="section-kicker">站内公告</span>

      <div class="announcement-detail-card__meta">
        <span class="announcement-feed__type">{{ getAnnouncementTypeLabel(announcement.type) }}</span>
        <span>{{ formatAnnouncementTime(announcement.updated_at || announcement.created_at) || '刚刚发布' }}</span>
      </div>

      <h3>{{ announcement.title }}</h3>
      <p>{{ announcement.content }}</p>

      <div class="auth-actions">
        <button type="button" class="pill-btn" @click="emit('close')">关闭</button>
      </div>
    </div>
  </div>
</template>
