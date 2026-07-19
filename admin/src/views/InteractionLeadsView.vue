<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()
const loadingMessageStatus = ref('')

const messageStatusOptions = [
  { label: '待处理', value: 'pending' },
  { label: '跟进中', value: 'processing' },
  { label: '已完成', value: 'completed' },
  { label: '已归档', value: 'archived' },
]

const followRecords = computed(() => adminStore.followRecords || [])
const privateMessages = computed(() => adminStore.privateMessages || [])

function formatTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getMessageStatusType(status) {
  const map = {
    pending: 'warning',
    processing: 'primary',
    completed: 'success',
    archived: 'info',
  }
  return map[String(status || '')] || 'info'
}

async function refreshData() {
  await Promise.all([
    adminStore.fetchFollowRecords(),
    adminStore.fetchPrivateMessages(),
  ])
}

async function handleMessageStatusChange(row, status) {
  if (!row?.id || loadingMessageStatus.value) return

  loadingMessageStatus.value = `${row.id}:${status}`
  try {
    await adminStore.updatePrivateMessageStatus(row.id, status)
    ElMessage.success('私信状态已更新')
  } catch (error) {
    ElMessage.error(error.message || '私信状态更新失败')
  } finally {
    loadingMessageStatus.value = ''
  }
}

onMounted(refreshData)
</script>

<template>
  <div class="interaction-leads-page">
    <el-card class="admin-panel" shadow="never">
      <template #header>
        <div class="table-toolbar">
          <div class="helper-text">当前共 {{ followRecords.length }} 条关注记录</div>
          <div class="table-toolbar__actions">
            <el-button @click="refreshData">刷新</el-button>
          </div>
        </div>
      </template>

      <div class="table-scroll">
        <el-table :data="followRecords" style="width: 100%" table-layout="auto">
          <el-table-column label="关注用户" min-width="180">
            <template #default="{ row }">
              <div class="lead-user">
                <strong>{{ row.follower_nickname || row.follower_username || '-' }}</strong>
                <span>{{ row.follower_username || '-' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="被关注对象" min-width="180">
            <template #default="{ row }">
              <div class="lead-user">
                <strong>{{ row.target_nickname || row.target_username || '-' }}</strong>
                <span>{{ row.target_username || '-' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="关注时间" min-width="170">
            <template #default="{ row }">
              {{ formatTime(row.created_at) }}
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-card>

    <el-card class="admin-panel" shadow="never">
      <template #header>
        <div class="table-toolbar">
          <div class="helper-text">当前共 {{ privateMessages.length }} 条私信记录</div>
        </div>
      </template>

      <div class="table-scroll">
        <el-table :data="privateMessages" style="width: 100%" table-layout="auto">
          <el-table-column label="发送用户" min-width="180">
            <template #default="{ row }">
              <div class="lead-user">
                <strong>{{ row.from_nickname || row.from_username || '-' }}</strong>
                <span>{{ row.from_username || '-' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="接收对象" min-width="180">
            <template #default="{ row }">
              <div class="lead-user">
                <strong>{{ row.to_nickname || row.to_username || '-' }}</strong>
                <span>{{ row.to_username || '-' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="私信内容" prop="content" min-width="240" show-overflow-tooltip />
          <el-table-column label="联系方式" prop="contact" min-width="160" />
          <el-table-column label="状态" min-width="110">
            <template #default="{ row }">
              <el-tag :type="getMessageStatusType(row.status)" round size="small">
                {{ row.status }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="发送时间" min-width="170">
            <template #default="{ row }">
              {{ formatTime(row.created_at) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" fixed="right" width="280">
            <template #default="{ row }">
              <el-space wrap>
                <el-button
                  v-for="statusOption in messageStatusOptions"
                  :key="statusOption.value"
                  link
                  :type="getMessageStatusType(statusOption.value)"
                  :disabled="row.status === statusOption.value"
                  :loading="loadingMessageStatus === `${row.id}:${statusOption.value}`"
                  @click="handleMessageStatusChange(row, statusOption.value)"
                >
                  {{ statusOption.label }}
                </el-button>
              </el-space>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.interaction-leads-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.table-scroll {
  overflow-x: auto;
}

.lead-user strong,
.lead-user span {
  display: block;
}

.lead-user span {
  color: #909399;
  font-size: 12px;
  margin-top: 4px;
}
</style>
