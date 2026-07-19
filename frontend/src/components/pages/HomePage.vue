<script setup>
import { ref } from 'vue'
import AnnouncementDetailDialog from '../dialogs/AnnouncementDetailDialog.vue'
import ArticleCard from '../ArticleCard.vue'

defineProps({
  homeData: {
    type: Object,
    required: true,
  },
  countdown: {
    type: Object,
    required: true,
  },
  communityCtaHref: {
    type: String,
    default: '#',
  },
  isLoggedIn: {
    type: Boolean,
    default: false,
  },
  userProfile: {
    type: Object,
    default: null,
  },
  currentMembership: {
    type: Object,
    default: () => ({}),
  },
  allAnnouncements: {
    type: Array,
    default: () => [],
  },
  resolveJumpLink: {
    type: Function,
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

const emit = defineEmits([
  'open-article',
  'open-category',
  'navigate',
  'open-community-channel',
  'open-member-area',
  'open-register',
])

const selectedAnnouncement = ref(null)
const showChannelDialog = ref(false)

function openAnnouncementDetail(announcement) {
  selectedAnnouncement.value = announcement
}

function closeAnnouncementDetail() {
  selectedAnnouncement.value = null
}

function openChannelDialog() {
  showChannelDialog.value = true
}

function closeChannelDialog() {
  showChannelDialog.value = false
}

function selectCommunityChannel(channel) {
  closeChannelDialog()
  emit('open-community-channel', channel)
}
</script>

<template>
  <section class="stats-band">
    <div class="page-wrap stats-grid">
      <div v-for="item in homeData.stats" :key="item.label" class="stat-card">
        <strong>{{ item.value }}</strong>
        <span>{{ item.label }}</span>
      </div>
    </div>
  </section>

  <section class="countdown-section">
    <div class="page-wrap">
      <div class="countdown-panel">
        <div class="countdown-panel__top">
          <h2>{{ homeData.site.countdownTitle || '新年倒计时' }}</h2>
          <p>{{ countdown.days }} 天 {{ countdown.hours }} 时 {{ countdown.minutes }} 分 {{ countdown.seconds }} 秒</p>
        </div>

        <div class="countdown-panel__meta">
          <div class="countdown-panel__label">
            <span class="countdown-panel__line"></span>
            <span>精选入口</span>
          </div>
          <button type="button" class="countdown-panel__more" @click="openChannelDialog">更多</button>
        </div>

        <div class="countdown-cards">
          <article
            v-for="channel in homeData.communityChannels"
            :key="channel.id"
            class="countdown-card"
            :class="{ 'countdown-card--disabled': !resolveJumpLink(channel) }"
            @click="emit('open-community-channel', channel)"
          >
            <img class="countdown-card__avatar" :src="channel.avatar_url" :alt="channel.name" />
            <div class="countdown-card__info">
              <h3>{{ channel.name }}</h3>
              <p>{{ channel.subtitle }}</p>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>

  <div v-if="showChannelDialog" class="auth-backdrop" @click.self="closeChannelDialog">
    <div class="featured-entry-dialog">
      <button type="button" class="auth-close" aria-label="关闭" @click="closeChannelDialog">×</button>
      <span class="section-kicker">精选入口</span>
      <h3>全部入口</h3>
      <p>后台新增的入口会集中展示在这里，点击即可前往对应页面。</p>
      <div class="featured-entry-grid">
        <button
          v-for="channel in homeData.communityChannels"
          :key="channel.id"
          type="button"
          class="featured-entry-item"
          :class="{ 'featured-entry-item--disabled': !resolveJumpLink(channel) }"
          @click="selectCommunityChannel(channel)"
        >
          <img :src="channel.avatar_url" :alt="channel.name" />
          <span>
            <strong>{{ channel.name }}</strong>
            <em>{{ channel.subtitle }}</em>
          </span>
        </button>
      </div>
    </div>
  </div>

  <section class="content-section">
    <div class="page-wrap content-layout">
      <div class="content-main">
        <article class="highlight-card" @click="emit('open-article', homeData.highlight.slug)">
          <img :src="homeData.highlight.cover_url" :alt="homeData.highlight.title" />
          <div class="highlight-card__body">
            <span class="section-kicker">精选焦点</span>
            <h2>{{ homeData.highlight.title }}</h2>
            <p>{{ homeData.highlight.excerpt }}</p>
            <div class="highlight-card__tags">
              <span v-for="tag in homeData.highlight.tags" :key="tag">#{{ tag }}</span>
            </div>
          </div>
        </article>

        <div class="content-toolbar">
          <span class="section-kicker">频道分类</span>
          <div class="toolbar-chips">
            <button
              v-for="category in homeData.categories"
              :key="category.slug"
              type="button"
              class="toolbar-chip"
              @click="emit('open-category', category.slug)"
            >
              {{ category.name }}
            </button>
          </div>
        </div>

        <div class="card-grid">
          <ArticleCard
            v-for="item in homeData.featured"
            :key="item.slug"
            :article="item"
            :site-brand-avatar-url="homeData.site?.brandAvatarUrl"
            @select="emit('open-article', $event)"
          />
        </div>

        <div class="section-heading">
          <div>
            <span class="section-kicker">最新更新</span>
            <h2>最近同步的资源与说明</h2>
          </div>
          <button type="button" class="pill-link" @click="emit('navigate', '/discover')">查看全部</button>
        </div>

        <div class="card-grid">
          <ArticleCard
            v-for="item in homeData.latest"
            :key="`${item.slug}-latest`"
            :article="item"
            :site-brand-avatar-url="homeData.site?.brandAvatarUrl"
            compact
            @select="emit('open-article', $event)"
          />
        </div>
      </div>

      <aside class="content-side">
        <div class="side-card side-card--warm">
          <div class="user-panel">
            <div class="user-panel__avatar">
              <img
                v-if="isLoggedIn && userProfile?.avatar_url"
                :src="userProfile.avatar_url"
                :alt="userProfile.nickname || '用户头像'"
              />
              <span v-else>{{ isLoggedIn ? userProfile.nickname.charAt(0) : 'G' }}</span>
            </div>
            <div class="user-panel__info">
              <h3>{{ isLoggedIn ? userProfile.nickname : '访客，你好！' }}</h3>
              <p>{{ isLoggedIn ? currentMembership.summary : '登录后开启更多精彩资源' }}</p>
            </div>
          </div>
          <div class="user-panel__actions">
            <button type="button" class="pill-btn" @click="isLoggedIn ? emit('open-member-area') : emit('open-register')">
              {{ isLoggedIn ? '会员中心' : '立即注册' }}
            </button>
            <button v-if="!isLoggedIn" type="button" class="pill-btn pill-btn--ghost" @click="emit('open-login')">
              登录
            </button>
          </div>
        </div>

        <div class="side-card side-card--announcements">
          <span class="section-kicker">站内公告 · {{ allAnnouncements.length }}</span>
          <ul class="announcement-feed announcement-feed--compact">
            <li v-for="announcement in allAnnouncements" :key="announcement.id" class="announcement-feed__item">
              <button type="button" class="announcement-feed__button" @click="openAnnouncementDetail(announcement)">
                <div class="announcement-feed__meta">
                  <span class="announcement-feed__type">{{ getAnnouncementTypeLabel(announcement.type) }}</span>
                  <span>{{ formatAnnouncementTime(announcement.updated_at || announcement.created_at) || '刚刚发布' }}</span>
                </div>
                <strong>{{ announcement.title }}</strong>
                <p>{{ announcement.content }}</p>
              </button>
            </li>
          </ul>
        </div>

        <div class="side-card">
          <span class="section-kicker">站点引言</span>
          <blockquote>{{ homeData.site.quote }}</blockquote>
        </div>

        <div class="side-card side-card--dark">
          <span class="section-kicker">频道值守</span>
          <h3>{{ homeData.site.playerTitle }}</h3>
          <p>{{ homeData.site.playerDescription }}</p>
        </div>
      </aside>
    </div>
  </section>

  <AnnouncementDetailDialog
    v-if="selectedAnnouncement"
    :announcement="selectedAnnouncement"
    :format-announcement-time="formatAnnouncementTime"
    :get-announcement-type-label="getAnnouncementTypeLabel"
    @close="closeAnnouncementDetail"
  />
</template>

<style scoped>
.user-panel {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  margin-bottom: var(--space-md);
}

.user-panel__avatar {
  width: 48px;
  height: 48px;
  min-width: 48px;
  min-height: 48px;
  background: var(--primary);
  color: white;
  border-radius: 50%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
  flex-shrink: 0;
}

.user-panel__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
  display: block;
}

.user-panel__avatar span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

.user-panel__info h3 {
  margin: 0;
  border: none;
  padding: 0;
  font-size: 16px;
}

.user-panel__info p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-tertiary);
}

.user-panel__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-sm);
}

.user-panel__actions .pill-btn {
  width: 100%;
}

.user-panel__actions .pill-btn:only-child {
  grid-column: span 2;
}

.announcement-feed {
  list-style: none;
}

.announcement-feed__item {
  border-bottom: 1px solid var(--border-light);
}

.announcement-feed__item:last-child {
  border-bottom: none;
}

.announcement-feed__button {
  width: 100%;
  text-align: left;
  padding: var(--space-sm) 0;
}

.announcement-feed__meta {
  display: flex;
  gap: 8px;
  font-size: 11px;
  color: var(--text-tertiary);
  margin-bottom: 4px;
}

.announcement-feed__type {
  color: var(--primary);
  font-weight: 700;
}

.announcement-feed__button strong {
  display: block;
  font-size: 14px;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.announcement-feed__button p {
  font-size: 12px;
  color: var(--text-secondary);
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>

<style scoped>
.featured-entry-dialog {
  width: min(720px, calc(100vw - 32px));
  max-height: 86vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 28px;
  padding: 28px;
  position: relative;
  box-shadow: 0 28px 60px rgba(15, 23, 42, 0.18);
  border: 1px solid rgba(15, 23, 42, 0.08);
}

.featured-entry-dialog h3 {
  margin: 10px 0 8px;
  font-size: 26px;
  color: var(--text-primary);
}

.featured-entry-dialog > p {
  margin: 0 0 20px;
  color: var(--text-secondary);
  line-height: 1.7;
}

.featured-entry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
}

.featured-entry-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--border-light);
  border-radius: 18px;
  background: var(--bg-secondary);
  text-align: left;
  cursor: pointer;
  transition: var(--transition-base);
}

.featured-entry-item:hover:not(.featured-entry-item--disabled) {
  transform: translateY(-1px);
  border-color: var(--primary);
  background: #fff;
}

.featured-entry-item--disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.featured-entry-item img {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  object-fit: cover;
  background: #fff;
}

.featured-entry-item strong,
.featured-entry-item em {
  display: block;
}

.featured-entry-item strong {
  color: var(--text-primary);
  margin-bottom: 4px;
}

.featured-entry-item em {
  color: var(--text-tertiary);
  font-style: normal;
  font-size: 13px;
  line-height: 1.5;
}
</style>
