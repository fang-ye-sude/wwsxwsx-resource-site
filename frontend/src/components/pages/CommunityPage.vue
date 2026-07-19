<script setup>
defineProps({
  communityData: {
    type: Object,
    required: true,
  },
  communityCta: {
    type: String,
    default: '',
  },
  forumCategories: {
    type: Array,
    default: () => [],
  },
  isLoggedIn: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits([
  'open-jump-link',
  'open-forum-category',
  'open-create-forum',
  'open-forum-home',
])
</script>

<template>
  <section class="community-section">
    <div class="page-wrap community-stack">
      <section class="community-hero">
        <div>
          <span class="section-kicker">社区与论坛</span>
          <h2>把“交流入口”做成真正可生长的论坛分区</h2>
          <p>
            用户不仅能发帖，还能先创建自己的兴趣论坛。
            比如创建“数码论坛”后，点进去就只看数码相关的主题与回复。
          </p>
        </div>
        <div class="community-hero__actions">
          <button type="button" class="pill-btn" @click="emit('open-forum-home')">进入论坛首页</button>
          <button type="button" class="pill-btn pill-btn--ghost" @click="emit('open-create-forum')">
            {{ isLoggedIn ? '创建新论坛' : '登录后创建论坛' }}
          </button>
        </div>
      </section>

      <section class="forum-board-panel">
        <div class="section-heading">
          <div>
            <span class="section-kicker">论坛分区</span>
            <h3>进入你感兴趣的论坛</h3>
          </div>
        </div>

        <div v-if="forumCategories.length" class="forum-board-grid">
          <button
            v-for="category in forumCategories"
            :key="category.slug"
            type="button"
            class="forum-board-card"
            @click="emit('open-forum-category', category.slug)"
          >
            <span class="forum-board-card__icon">{{ category.icon || category.name.slice(0, 1) }}</span>
            <strong>{{ category.name }}</strong>
            <p>{{ category.description || '进入该论坛查看相关主题讨论。' }}</p>
            <div class="forum-board-card__meta">
              <span>{{ category.thread_count || 0 }} 个主题</span>
              <span>{{ category.post_count || 0 }} 条回复</span>
            </div>
          </button>
        </div>

        <div v-else class="empty-board-state">
          <p>当前还没有论坛分区，先创建一个你想要的主题论坛吧。</p>
          <button type="button" class="pill-btn" @click="emit('open-create-forum')">创建第一个论坛</button>
        </div>
      </section>

      <section class="channel-section">
        <div class="section-heading">
          <div>
            <span class="section-kicker">社区频道</span>
            <h3>站外交流入口</h3>
          </div>
        </div>

        <div class="channel-grid">
          <button
            v-for="channel in communityData.channels"
            :key="channel.id"
            type="button"
            class="channel-card"
            :style="{ '--channel-color': channel.accent }"
            @click="emit('open-jump-link', channel)"
          >
            <div class="channel-card__badge">{{ channel.members }}</div>
            <h4>{{ channel.name }}</h4>
            <p>{{ channel.subtitle }}</p>
          </button>
        </div>
      </section>

      <div class="community-layout">
        <div class="side-card">
          <span class="section-kicker">讨论亮点</span>
          <ul class="bullet-list">
            <li v-for="highlight in communityData.highlights" :key="highlight.title">
              <strong>{{ highlight.title }}</strong>
              <p>{{ highlight.summary }}</p>
            </li>
          </ul>
        </div>

        <div class="side-card side-card--warm">
          <span class="section-kicker">参与指引</span>
          <ul class="guide-list">
            <li v-for="guide in communityData.guides" :key="guide">{{ guide }}</li>
          </ul>
          <div class="community-guide-actions">
            <button type="button" class="pill-btn" @click="emit('open-forum-home')">浏览论坛</button>
            <button
              type="button"
              class="pill-btn pill-btn--ghost pill-btn--dark-text"
              @click="emit('open-jump-link', { link_url: communityCta }, '该入口暂时不可用，请稍后再试。')"
            >
              打开参考站点
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.community-stack {
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 40px 0 72px;
}

.community-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding: 28px 32px;
  border-radius: 28px;
  background:
    radial-gradient(circle at top left, rgba(219, 125, 78, 0.18), transparent 34%),
    linear-gradient(135deg, rgba(17, 24, 39, 0.96), rgba(37, 99, 235, 0.92));
  color: white;
}

.community-hero h2 {
  margin: 8px 0 12px;
  font-size: 32px;
  line-height: 1.2;
}

.community-hero p {
  margin: 0;
  max-width: 720px;
  color: rgba(255, 255, 255, 0.82);
  line-height: 1.7;
}

.community-hero__actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.forum-board-panel,
.channel-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.forum-board-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}

.forum-board-card {
  text-align: left;
  padding: 22px;
  border-radius: 22px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: white;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.forum-board-card:hover {
  transform: translateY(-2px);
  border-color: rgba(37, 99, 235, 0.3);
  box-shadow: 0 24px 48px rgba(15, 23, 42, 0.1);
}

.forum-board-card__icon {
  display: inline-flex;
  width: 42px;
  height: 42px;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: rgba(37, 99, 235, 0.1);
  color: #2563eb;
  font-weight: 700;
  margin-bottom: 14px;
}

.forum-board-card strong {
  display: block;
  font-size: 18px;
  color: var(--text-primary);
  margin-bottom: 10px;
}

.forum-board-card p {
  margin: 0 0 14px;
  color: var(--text-secondary);
  line-height: 1.65;
}

.forum-board-card__meta {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
  color: var(--text-muted);
}

.empty-board-state {
  padding: 24px;
  border: 1px dashed rgba(148, 163, 184, 0.45);
  border-radius: 22px;
  background: rgba(248, 250, 252, 0.8);
}

.empty-board-state p {
  margin: 0 0 14px;
  color: var(--text-secondary);
}

.channel-card {
  text-align: left;
  cursor: pointer;
}

.channel-card h4 {
  margin: 0 0 8px;
  font-size: 18px;
}

.channel-card p {
  margin: 0;
}

.community-layout {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 20px;
}

.community-guide-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 18px;
}

@media (max-width: 900px) {
  .community-hero,
  .community-layout {
    grid-template-columns: 1fr;
    display: flex;
    flex-direction: column;
  }

  .community-hero {
    align-items: flex-start;
  }
}

@media (max-width: 640px) {
  .community-hero {
    padding: 22px;
  }

  .community-hero h2 {
    font-size: 26px;
  }
}
</style>
