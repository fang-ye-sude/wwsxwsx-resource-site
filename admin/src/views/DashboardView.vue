<script setup>
import { onMounted } from 'vue'
import { Document, Folder, User, Bell, TrendCharts } from '@element-plus/icons-vue'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()

const statIcons = [Document, Folder, User, Bell, TrendCharts]
const statColors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

function getStatIcon(index) {
  return statIcons[index % statIcons.length]
}

function getStatColor(index) {
  return statColors[index % statColors.length]
}

function getStatTagType(index) {
  const types = ['primary', 'success', 'warning', 'danger', 'info']
  return types[index % types.length]
}

function getStatLabel(item, index) {
  const labels = ['文章总数', '分类总数', '启用公告', '用户总数']
  return labels[index] || item?.label || '统计项'
}

function getStatusType(status) {
  const statusMap = {
    published: 'success',
    draft: 'warning',
    archived: 'danger',
  }
  return statusMap[String(status || '').toLowerCase()] || 'info'
}

function getAnnouncementTagType(type) {
  const typeMap = {
    info: 'info',
    success: 'success',
    warning: 'warning',
    danger: 'danger',
  }
  return typeMap[String(type || '').toLowerCase()] || 'info'
}

onMounted(async () => {
  await adminStore.fetchDashboard()
})
</script>

<template>
  <div class="dashboard-container">
    <div class="stats-grid">
      <el-card
        v-for="(item, index) in adminStore.dashboard.metrics"
        :key="item.label"
        class="stat-card admin-panel"
        shadow="never"
      >
        <div class="stat-content">
          <div class="stat-info">
            <el-tag :type="getStatTagType(index)" effect="plain" round>{{ getStatLabel(item, index) }}</el-tag>
            <div class="stat-number">{{ item.value }}</div>
          </div>
          <div class="stat-icon">
            <el-icon :size="32" :color="getStatColor(index)">
              <component :is="getStatIcon(index)" />
            </el-icon>
          </div>
        </div>
      </el-card>
    </div>

    <div class="dashboard-grid">
      <el-card class="admin-panel" shadow="never">
        <template #header>
          <div class="card-header">
            <span class="card-title">最近文章</span>
            <el-tag size="small" type="info">{{ adminStore.dashboard.recentArticles?.length || 0 }}</el-tag>
          </div>
        </template>
        <el-table :data="adminStore.dashboard.recentArticles" style="width: 100%" size="default">
          <el-table-column label="标题" prop="title" min-width="200">
            <template #default="{ row }">
              <el-text class="article-title">{{ row.title }}</el-text>
            </template>
          </el-table-column>
          <el-table-column label="分类" prop="category_name" min-width="120">
            <template #default="{ row }">
              <el-tag size="small" effect="light">{{ row.category_name }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" prop="status" min-width="100">
            <template #default="{ row }">
              <span :class="['status-tag', `status-tag--${getStatusType(row.status)}`]">
                {{ row.status }}
              </span>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!adminStore.dashboard.recentArticles?.length" description="暂无数据" />
      </el-card>

      <el-card class="admin-panel" shadow="never">
        <template #header>
          <div class="card-header">
            <span class="card-title">当前公告</span>
            <el-tag size="small" type="warning">{{ adminStore.dashboard.announcements?.length || 0 }}</el-tag>
          </div>
        </template>
        <el-table :data="adminStore.dashboard.announcements" style="width: 100%" size="default">
          <el-table-column label="标题" prop="title" min-width="200">
            <template #default="{ row }">
              <el-text class="article-title">{{ row.title }}</el-text>
            </template>
          </el-table-column>
          <el-table-column label="类型" prop="type" min-width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="getAnnouncementTagType(row.type)">{{ row.type }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="启用" min-width="80" align="center">
            <template #default="{ row }">
              <el-switch
                v-model="row.is_active"
                size="small"
                disabled
                :active-text="row.is_active ? '启用' : ''"
                :inactive-text="!row.is_active ? '停用' : ''"
              />
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!adminStore.dashboard.announcements?.length" description="暂无数据" />
      </el-card>
    </div>
  </div>
</template>
