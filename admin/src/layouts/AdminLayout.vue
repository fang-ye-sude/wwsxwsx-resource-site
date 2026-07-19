<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  HomeFilled,
  Document,
  Folder,
  Bell,
  Star,
  TrendCharts,
  User,
  Setting,
  ChatDotRound,
  Management,
  Headset,
} from '@element-plus/icons-vue'

import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const menus = [
  { index: '/dashboard', label: '控制台', icon: HomeFilled },
  { index: '/articles', label: '文章管理', icon: Document },
  { index: '/categories', label: '分类管理', icon: Folder },
  { index: '/announcements', label: '公告管理', icon: Bell },
  { index: '/users', label: '用户管理', icon: User },
  { index: '/remote-help-orders', label: '远程帮助订单', icon: Management },
  { index: '/revenue-stats', label: '收入统计', icon: TrendCharts },
  { index: '/interaction-leads', label: '互动线索', icon: ChatDotRound },
  { index: '/membership-plans', label: '会员等级', icon: Star },
  { index: '/customer-service', label: '客服中心', icon: Headset },
  { index: '/community-channels', label: '首页社群卡片', icon: ChatDotRound },
  { index: '/forum-categories', label: '论坛分类', icon: Management },
  { index: '/forum-threads', label: '论坛帖子', icon: ChatDotRound },
  { index: '/forum-posts', label: '帖子回复', icon: ChatDotRound },
  { index: '/settings', label: '系统设置', icon: Setting },
]

const currentTitle = computed(() => route.meta.title || '后台管理')

async function handleLogout() {
  await authStore.logout()
  ElMessage.success('已退出登录')
  router.push('/login')
}
</script>

<template>
  <el-container style="min-height: 100vh">
    <el-aside width="240px" class="layout-aside">
      <div class="aside-brand">
        <div class="aside-brand__badge">
          <span>集</span>
        </div>
        <div class="aside-brand__info">
          <strong>集趣资源站</strong>
          <el-text class="aside-brand__sub">后台管理系统</el-text>
        </div>
      </div>

      <el-menu :default-active="route.path" class="aside-menu" @select="router.push" :collapse="false">
        <el-menu-item v-for="item in menus" :key="item.index" :index="item.index">
          <el-icon><component :is="item.icon" /></el-icon>
          <span>{{ item.label }}</span>
        </el-menu-item>
      </el-menu>

      <div class="aside-footer">
        <div class="aside-user">
          <el-avatar :size="32" class="user-avatar">
            {{ (authStore.profile?.nickname || '管理').charAt(0) }}
          </el-avatar>
          <div class="user-info">
            <el-text class="user-name">{{ authStore.profile?.nickname || '管理员' }}</el-text>
            <el-text class="user-role">{{ authStore.profile?.username || 'admin' }}</el-text>
          </div>
        </div>
        <el-button type="primary" text style="width: 100%; margin-top: 12px" @click="handleLogout">
          退出登录
        </el-button>
      </div>
    </el-aside>

    <el-container>
      <el-header class="layout-header">
        <div class="header-left">
          <el-tag class="admin-tag">管理后台</el-tag>
          <h1 class="layout-title">{{ currentTitle }}</h1>
        </div>
        <div class="header-right">
          <el-text class="current-time">{{ new Date().toLocaleString('zh-CN') }}</el-text>
        </div>
      </el-header>

      <el-main class="layout-main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>
