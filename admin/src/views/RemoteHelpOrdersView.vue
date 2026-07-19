<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh, Search } from '@element-plus/icons-vue'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()
const loadingStatusId = ref('')
const searchText = ref('')
const loading = ref(false)

const requestStatusOptions = [
  { label: '待联系', value: 'pending' },
  { label: '处理中', value: 'processing' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
]

const orders = computed(() => adminStore.remoteHelpOrders || [])

function getPaymentStatusType(status) {
  const map = {
    pending: 'warning',
    paid: 'success',
    expired: 'danger',
    closed: 'info',
  }
  return map[String(status || '')] || 'info'
}

function getRequestStatusType(status) {
  const map = {
    pending: 'warning',
    processing: 'primary',
    completed: 'success',
    cancelled: 'info',
  }
  return map[String(status || '')] || 'info'
}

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

async function loadOrders(page = 1) {
  loading.value = true
  try {
    await adminStore.fetchRemoteHelpOrders({
      page,
      search: searchText.value || undefined,
    })
  } finally {
    loading.value = false
  }
}

async function handlePageChange(page) {
  await loadOrders(page)
}

async function handleSearch() {
  await loadOrders(1)
}

async function handleRefresh() {
  searchText.value = ''
  await loadOrders(1)
}

async function handleRequestStatusChange(row, status) {
  if (!row?.id || loadingStatusId.value) return

  loadingStatusId.value = `${row.id}:${status}`
  try {
    await adminStore.updateRemoteHelpOrderStatus(row.id, status)
    ElMessage.success('远程帮助状态已更新')
  } catch (error) {
    ElMessage.error(error.message || '状态更新失败')
  } finally {
    loadingStatusId.value = ''
  }
}

onMounted(() => loadOrders())
</script>

<template>
  <el-space direction="vertical" fill :size="16" style="width: 100%">
    <el-card class="admin-panel" shadow="never">
      <template #header>
        <div class="table-toolbar">
          <div class="helper-text">当前共 {{ adminStore.remoteHelpOrdersTotal }} 条远程帮助订单记录</div>
          <div class="table-toolbar__actions">
            <el-button :icon="Refresh" @click="handleRefresh">刷新</el-button>
          </div>
        </div>
      </template>

      <el-row :gutter="16" style="margin-bottom: 16px">
        <el-col :span="16">
          <el-input
            v-model="searchText"
            placeholder="搜索订单号、用户名或联系方式"
            :prefix-icon="Search"
            clearable
            @clear="handleSearch"
            @keyup.enter="handleSearch"
          />
        </el-col>
        <el-col :span="8" style="text-align: right">
          <el-button :icon="Search" @click="handleSearch">搜索</el-button>
        </el-col>
      </el-row>

      <div class="table-scroll">
      <el-table :data="orders" style="width: 100%" table-layout="fixed" v-loading="loading" size="small">
        <el-table-column label="订单号" prop="order_no" width="140" show-overflow-tooltip />
        <el-table-column label="用户" width="110">
          <template #default="{ row }">
            <div class="order-user">
              <strong>{{ row.nickname || row.username || '-' }}</strong>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="80">
          <template #default="{ row }">
            <strong>{{ row.amount_label }}</strong>
          </template>
        </el-table-column>
        <el-table-column label="支付" width="75">
          <template #default="{ row }">
            <el-tag :type="getPaymentStatusType(row.status)" size="small">
              {{ row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="申请" width="75">
          <template #default="{ row }">
            <el-tag :type="getRequestStatusType(row.request_status)" size="small">
              {{ row.request_status_label || '待提交' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="姓名" prop="real_name" width="80" />
        <el-table-column label="联系方式" prop="contact" width="140" show-overflow-tooltip />
        <el-table-column label="问题描述" prop="issue_summary" width="160" show-overflow-tooltip />
        <el-table-column label="支付时间" width="140">
          <template #default="{ row }">
            {{ formatTime(row.paid_at) }}
          </template>
        </el-table-column>
        <el-table-column label="申请时间" width="140">
          <template #default="{ row }">
            {{ formatTime(row.request_created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="280">
          <template #default="{ row }">
            <el-space wrap>
              <el-button
                v-for="statusOption in requestStatusOptions"
                :key="statusOption.value"
                link
                :type="getRequestStatusType(statusOption.value)"
                :disabled="!row.request_status || row.request_status === statusOption.value"
                :loading="loadingStatusId === `${row.id}:${statusOption.value}`"
                @click="handleRequestStatusChange(row, statusOption.value)"
              >
                {{ statusOption.label }}
              </el-button>
            </el-space>
          </template>
        </el-table-column>
      </el-table>
      </div>
      <div style="display:flex; justify-content:center; margin-top:16px">
        <el-pagination
          small
          background
          v-model:current-page="adminStore.remoteHelpOrdersPage"
          :page-size="adminStore.remoteHelpOrdersLimit"
          :total="adminStore.remoteHelpOrdersTotal"
          layout="total, prev, pager, next"
          @current-change="handlePageChange"
        />
      </div>
    </el-card>
  </el-space>
</template>

<style scoped>
.table-scroll {
  overflow-x: auto;
}

.order-user strong,
.order-user span {
  display: block;
}

.order-user span {
  color: #909399;
  font-size: 12px;
  margin-top: 4px;
}
</style>
