<script setup>
import { computed } from 'vue'
import {
  ChatDotRound,
  Document,
  EditPen,
  FolderAdd,
  Star,
  View,
  Timer,
  MostlyCloudy,
} from '@element-plus/icons-vue'

const props = defineProps({
  threads: { type: Array, default: () => [] },
  categories: { type: Array, default: () => [] },
  currentCategory: { type: String, default: '' },
  currentSort: { type: String, default: 'latest' },
  isLoggedIn: { type: Boolean, default: false },
})

const emit = defineEmits([
  'open-thread',
  'open-category',
  'set-sort',
  'open-create-dialog',
  'open-create-category-dialog',
])

function formatTime(dateStr) {
  const date = new Date(dateStr)
  const diff = Date.now() - date.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  if (hours < 24) return `${hours} 小时前`
  if (days < 30) return `${days} 天前`
  return date.toLocaleDateString('zh-CN')
}

function getAuthorAvatar(thread) {
  const seed = encodeURIComponent(thread?.author_nickname || thread?.title || 'forum-user')
  return thread?.author_avatar || `https://api.dicebear.com/9.x/thumbs/svg?seed=${seed}`
}

const currentCategoryItem = computed(
  () => props.categories.find((item) => item.slug === props.currentCategory) || null,
)

const sortedThreads = computed(() => {
  const pinned = props.threads.filter((item) => item.is_pinned)
  const normal = props.threads.filter((item) => !item.is_pinned)
  return [...pinned, ...normal]
})

const totalReplies = computed(() =>
  props.threads.reduce((sum, item) => sum + Number(item.reply_count || 0), 0),
)

const totalViews = computed(() =>
  props.threads.reduce((sum, item) => sum + Number(item.view_count || 0), 0),
)

const categoryThreadTotal = computed(() =>
  props.categories.reduce((sum, item) => sum + Number(item.thread_count || 0), 0),
)

const emptyDescription = computed(() =>
  currentCategoryItem.value
    ? `“${currentCategoryItem.value.name}”里还没有帖子，试试发布第一篇内容。`
    : '当前还没有任何帖子，先创建版块或发起讨论吧。',
)
</script>

<template>
  <div class="forum-classic-layout">
    <el-container>
      <el-header class="forum-header">
        <div class="header-content">
          <div class="header-left">
            <h1 class="forum-title">
              <el-icon><ChatDotRound /></el-icon>
              {{ currentCategoryItem ? currentCategoryItem.name : '论坛' }}
            </h1>
            <el-breadcrumb separator="/">
              <el-breadcrumb-item @click="emit('open-category', '')">全部论坛</el-breadcrumb-item>
              <el-breadcrumb-item v-if="currentCategoryItem">{{ currentCategoryItem.name }}</el-breadcrumb-item>
            </el-breadcrumb>
          </div>
          <div class="header-actions">
            <el-button type="primary" :icon="EditPen" @click="emit('open-create-dialog')">
              {{ isLoggedIn ? '发布新帖' : '登录后发帖' }}
            </el-button>
            <el-button :icon="FolderAdd" @click="emit('open-create-category-dialog')">
              创建论坛
            </el-button>
          </div>
        </div>
      </el-header>

      <el-container class="forum-body">
        <el-aside width="240px" class="forum-aside">
          <div class="aside-section">
            <div class="aside-header">
              <span>论坛分区</span>
              <el-tag size="small">{{ props.categories.length }}</el-tag>
            </div>
            <el-menu :default-active="currentCategory || 'all'" class="category-menu">
              <el-menu-item index="all" @click="emit('open-category', '')">
                <el-icon><Document /></el-icon>
                <span>全部论坛</span>
                <el-tag size="small" type="info" class="menu-badge">{{ categoryThreadTotal }}</el-tag>
              </el-menu-item>
              <el-menu-item
                v-for="category in categories"
                :key="category.slug"
                :index="category.slug"
                @click="emit('open-category', category.slug)"
              >
                <el-icon><FolderAdd /></el-icon>
                <span>{{ category.name }}</span>
                <el-tag size="small" type="info" class="menu-badge">{{ category.thread_count || 0 }}</el-tag>
              </el-menu-item>
            </el-menu>
          </div>

          <div class="aside-section">
            <div class="aside-header">
              <span>论坛统计</span>
            </div>
            <div class="forum-stats">
              <div class="stat-item">
                <el-icon><Document /></el-icon>
                <div class="stat-info">
                  <strong>{{ sortedThreads.length }}</strong>
                  <span>主题数</span>
                </div>
              </div>
              <div class="stat-item">
                <el-icon><ChatDotRound /></el-icon>
                <div class="stat-info">
                  <strong>{{ totalReplies }}</strong>
                  <span>回复数</span>
                </div>
              </div>
              <div class="stat-item">
                <el-icon><View /></el-icon>
                <div class="stat-info">
                  <strong>{{ totalViews }}</strong>
                  <span>浏览数</span>
                </div>
              </div>
            </div>
          </div>
        </el-aside>

        <el-main class="forum-main">
          <div class="toolbar">
            <div class="toolbar-left">
              <el-radio-group :model-value="currentSort" size="small">
                <el-radio-button label="latest" @click="emit('set-sort', 'latest')">
                  <el-icon><Timer /></el-icon>
                  最新
                </el-radio-button>
                <el-radio-button label="hot" @click="emit('set-sort', 'hot')">
                  <el-icon><MostlyCloudy /></el-icon>
                  热门
                </el-radio-button>
              </el-radio-group>
            </div>
            <div class="toolbar-right">
              <span class="toolbar-info">共 {{ sortedThreads.length }} 个主题</span>
            </div>
          </div>

          <el-table
            v-if="sortedThreads.length"
            :data="sortedThreads"
            style="width: 100%"
            :show-header="true"
            @row-click="(row) => emit('open-thread', row.id)"
            class="thread-table"
          >
            <el-table-column label="主题" min-width="400">
              <template #default="{ row }">
                <div class="thread-cell">
                  <div class="thread-tags">
                    <el-tag v-if="row.is_pinned" type="warning" size="small" :icon="Star">置顶</el-tag>
                    <el-tag type="primary" size="small">{{ row.category_name || '综合' }}</el-tag>
                  </div>
                  <div class="thread-title-row">
                    <span class="thread-title">{{ row.title }}</span>
                  </div>
                  <div class="thread-meta">
                    <el-avatar :src="getAuthorAvatar(row)" :size="20" />
                    <span class="thread-author">{{ row.author_nickname || '匿名用户' }}</span>
                    <span class="thread-time">{{ formatTime(row.last_reply_at || row.created_at) }}</span>
                  </div>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="回复" width="80" align="center">
              <template #default="{ row }">
                <div class="stat-cell">
                  <el-icon><ChatDotRound /></el-icon>
                  <strong>{{ row.reply_count || 0 }}</strong>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="浏览" width="80" align="center">
              <template #default="{ row }">
                <div class="stat-cell">
                  <el-icon><View /></el-icon>
                  <strong>{{ row.view_count || 0 }}</strong>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="点赞" width="80" align="center">
              <template #default="{ row }">
                <div class="stat-cell">
                  <el-icon><Star /></el-icon>
                  <strong>{{ row.like_count || 0 }}</strong>
                </div>
              </template>
            </el-table-column>
          </el-table>

          <el-empty v-else :description="emptyDescription">
            <el-button type="primary" @click="emit('open-create-dialog')">发布第一篇帖子</el-button>
          </el-empty>
        </el-main>
      </el-container>

      <el-footer class="forum-footer" height="60px">
        <div class="footer-content">
          <span>© 2026 论坛系统</span>
          <div class="footer-links">
            <a href="javascript:;">关于</a>
            <a href="javascript:;">帮助</a>
            <a href="javascript:;">规则</a>
          </div>
        </div>
      </el-footer>
    </el-container>
  </div>
</template>

<style scoped>
.forum-classic-layout {
  min-height: 100vh;
  background: #f5f7fa;
}

.el-container {
  min-height: 100vh;
}

.forum-header {
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.04);
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 100%;
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 20px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.forum-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 20px;
  font-weight: 700;
  color: #303133;
  margin: 0;
}

.forum-title .el-icon {
  font-size: 24px;
  color: #409eff;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.forum-body {
  max-width: 1400px;
  margin: 20px auto;
  padding: 0 20px;
  gap: 20px;
}

.forum-aside {
  background: #fff;
  border-radius: 8px;
  padding: 0;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  height: fit-content;
  position: sticky;
  top: 20px;
}

.aside-section {
  padding: 20px;
  border-bottom: 1px solid #f0f0f0;
}

.aside-section:last-child {
  border-bottom: none;
}

.aside-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  font-size: 14px;
  font-weight: 600;
  color: #606266;
}

.category-menu {
  border: none;
}

.category-menu .el-menu-item {
  height: 44px;
  line-height: 44px;
  border-radius: 6px;
  margin-bottom: 4px;
}

.menu-badge {
  margin-left: auto;
}

.forum-stats {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f8fafc;
  border-radius: 8px;
}

.stat-item .el-icon {
  font-size: 20px;
  color: #409eff;
}

.stat-info strong {
  display: block;
  font-size: 18px;
  color: #303133;
}

.stat-info span {
  font-size: 13px;
  color: #909399;
}

.forum-main {
  background: #fff;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.toolbar-info {
  font-size: 14px;
  color: #909399;
}

.thread-cell {
  padding: 8px 0;
}

.thread-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.thread-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  line-height: 1.5;
}

.thread-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  font-size: 13px;
  color: #909399;
}

.thread-author {
  color: #606266;
}

.stat-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stat-cell .el-icon {
  font-size: 16px;
  color: #909399;
}

.stat-cell strong {
  font-size: 14px;
  color: #303133;
}

.forum-footer {
  margin-top: 20px;
  background: #fff;
  border-top: 1px solid #e4e7ed;
}

.footer-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 100%;
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 20px;
  color: #909399;
  font-size: 13px;
}

.footer-links {
  display: flex;
  gap: 20px;
}

.footer-links a {
  color: #909399;
  text-decoration: none;
}

@media (max-width: 1024px) {
  .forum-body {
    flex-direction: column;
  }

  .forum-aside {
    width: 100% !important;
    position: static;
  }
}

@media (max-width: 768px) {
  .header-content,
  .toolbar,
  .footer-content {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .header-left {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
}
</style>
