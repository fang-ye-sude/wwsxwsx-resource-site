<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { Refresh, Search } from '@element-plus/icons-vue'

import { useAdminStore } from '../stores/admin'

const adminStore = useAdminStore()
const ordersSearchText = ref('')
const ordersLoading = ref(false)

const summary = computed(() => adminStore.revenueOverview?.summary || {})
const byChannel = computed(() => adminStore.revenueOverview?.by_channel || [])
const byType = computed(() => adminStore.revenueOverview?.by_type || [])
const recentOrders = computed(() => adminStore.recentOrders || [])

const summaryCards = computed(() => [
  { label: '总收入', value: summary.value.total_revenue_label || '￥0.00', tone: 'primary' },
  { label: '会员收入', value: summary.value.membership_revenue_label || '￥0.00', tone: 'violet' },
  { label: '文章购买收入', value: summary.value.article_revenue_label || '￥0.00', tone: 'amber' },
  { label: '远程帮助收入', value: summary.value.remote_help_revenue_label || '￥0.00', tone: 'emerald' },
  { label: '已支付订单数', value: String(summary.value.paid_order_count || 0), tone: 'slate' },
])

const channelChartRef = ref(null)
const typeChartRef = ref(null)
let channelChart = null
let typeChart = null

function paymentChannelLabel(value) {
  const map = {
    wechat: '微信支付',
    alipay: '支付宝',
    unknown: '未知渠道',
  }
  return map[String(value || '')] || String(value || '未知渠道')
}

function orderTypeLabel(value) {
  const map = {
    membership: '会员开通',
    article_external: '文章购买',
    remote_help: '远程帮助',
  }
  return map[String(value || '')] || String(value || '其他订单')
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

function formatChartValue(value) {
  const amount = Number(value || 0)
  return `￥${amount.toFixed(2)}`
}

function renderCharts() {
  if (channelChartRef.value) {
    if (!channelChart) {
      channelChart = echarts.init(channelChartRef.value)
    }

    channelChart.setOption({
      animationDuration: 380,
      grid: { left: 18, right: 18, top: 30, bottom: 18, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (value) => formatChartValue(value),
      },
      xAxis: {
        type: 'category',
        data: byChannel.value.map((item) => paymentChannelLabel(item.payment_channel)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#d8dbe7' } },
        axisLabel: { color: '#5b6478' },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: '#7a8296',
          formatter: (value) => `￥${Math.round(value)}`,
        },
        splitLine: { lineStyle: { color: '#edf0f7' } },
      },
      series: [
        {
          type: 'bar',
          data: byChannel.value.map((item) => Number(item.amount || 0)),
          barWidth: 26,
          itemStyle: {
            borderRadius: [10, 10, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#7c3aed' },
              { offset: 1, color: '#a78bfa' },
            ]),
          },
        },
      ],
    })
  }

  if (typeChartRef.value) {
    if (!typeChart) {
      typeChart = echarts.init(typeChartRef.value)
    }

    typeChart.setOption({
      animationDuration: 420,
      tooltip: {
        trigger: 'item',
        formatter: ({ name, value, percent }) => `${name}<br/>${formatChartValue(value)}（${percent}%）`,
      },
      legend: {
        bottom: 0,
        icon: 'circle',
        textStyle: { color: '#5b6478' },
      },
      series: [
        {
          type: 'pie',
          radius: ['48%', '72%'],
          center: ['50%', '44%'],
          padAngle: 3,
          itemStyle: {
            borderRadius: 10,
            borderColor: '#ffffff',
            borderWidth: 4,
          },
          label: {
            color: '#344054',
            formatter: ({ name, percent }) => `${name}\n${percent}%`,
          },
          data: byType.value.map((item, index) => ({
            name: orderTypeLabel(item.order_type),
            value: Number(item.amount || 0),
            itemStyle: {
              color: ['#7c3aed', '#f59e0b', '#22c55e', '#64748b'][index % 4],
            },
          })),
        },
      ],
    })
  }
}

function handleResize() {
  channelChart?.resize()
  typeChart?.resize()
}

async function loadRecentOrders(page = 1) {
  ordersLoading.value = true
  try {
    await adminStore.fetchRecentOrders({
      page,
      search: ordersSearchText.value || undefined,
    })
  } finally {
    ordersLoading.value = false
  }
}

async function handleOrdersPageChange(page) {
  await loadRecentOrders(page)
}

async function handleOrdersSearch() {
  await loadRecentOrders(1)
}

async function handleOrdersRefresh() {
  ordersSearchText.value = ''
  await loadRecentOrders(1)
}

watch([byChannel, byType], async () => {
  await nextTick()
  renderCharts()
}, { deep: true })

onMounted(async () => {
  try {
    await Promise.all([
      adminStore.fetchRevenueOverview(),
      loadRecentOrders(),
    ])
    await nextTick()
    renderCharts()
    window.addEventListener('resize', handleResize)
  } catch (error) {
    ElMessage.error(error.message || '收入统计加载失败')
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  channelChart?.dispose()
  typeChart?.dispose()
  channelChart = null
  typeChart = null
})
</script>

<template>
  <div class="revenue-page">
    <div class="revenue-grid">
      <el-card
        v-for="card in summaryCards"
        :key="card.label"
        class="revenue-summary-card"
        :class="`revenue-summary-card--${card.tone}`"
        shadow="never"
      >
        <span>{{ card.label }}</span>
        <strong>{{ card.value }}</strong>
      </el-card>
    </div>

    <div class="revenue-grid revenue-grid--charts">
      <el-card class="admin-panel revenue-chart-card" shadow="never">
        <template #header>
          <div class="card-header">
            <span class="card-title">按支付渠道收入分布</span>
          </div>
        </template>
        <div ref="channelChartRef" class="revenue-chart"></div>
      </el-card>

      <el-card class="admin-panel revenue-chart-card" shadow="never">
        <template #header>
          <div class="card-header">
            <span class="card-title">按订单类型收入占比</span>
          </div>
        </template>
        <div ref="typeChartRef" class="revenue-chart"></div>
      </el-card>
    </div>

    <div class="revenue-grid revenue-grid--tables">
      <el-card class="admin-panel" shadow="never">
        <template #header>
          <div class="card-header">
            <span class="card-title">按支付渠道统计</span>
          </div>
        </template>
        <el-table :data="byChannel" style="width: 100%">
          <el-table-column label="支付渠道" min-width="120">
            <template #default="{ row }">
              {{ paymentChannelLabel(row.payment_channel) }}
            </template>
          </el-table-column>
          <el-table-column label="订单数" prop="order_count" min-width="80" />
          <el-table-column label="收入" prop="amount_label" min-width="120" />
        </el-table>
      </el-card>

      <el-card class="admin-panel" shadow="never">
        <template #header>
          <div class="card-header">
            <span class="card-title">按订单类型统计</span>
          </div>
        </template>
        <el-table :data="byType" style="width: 100%">
          <el-table-column label="订单类型" min-width="140">
            <template #default="{ row }">
              {{ orderTypeLabel(row.order_type) }}
            </template>
          </el-table-column>
          <el-table-column label="订单数" prop="order_count" min-width="80" />
          <el-table-column label="收入" prop="amount_label" min-width="120" />
        </el-table>
      </el-card>
    </div>

    <el-card class="admin-panel" shadow="never">
      <template #header>
        <div class="card-header">
          <span class="card-title">最近支付订单</span>
        </div>
      </template>

      <el-row :gutter="16" style="margin-bottom: 16px">
        <el-col :span="16">
          <el-input
            v-model="ordersSearchText"
            placeholder="搜索订单号或目标名称"
            :prefix-icon="Search"
            clearable
            @clear="handleOrdersSearch"
            @keyup.enter="handleOrdersSearch"
          />
        </el-col>
        <el-col :span="8" style="text-align: right">
          <el-button :icon="Refresh" @click="handleOrdersRefresh">刷新</el-button>
        </el-col>
      </el-row>

      <el-table :data="recentOrders" style="width: 100%" table-layout="fixed" v-loading="ordersLoading">
        <el-table-column label="订单号" prop="order_no" min-width="170" />
        <el-table-column label="订单类型" min-width="120">
          <template #default="{ row }">
            {{ orderTypeLabel(row.order_type) }}
          </template>
        </el-table-column>
        <el-table-column label="目标" prop="target_name" min-width="180" show-overflow-tooltip />
        <el-table-column label="支付渠道" min-width="100">
          <template #default="{ row }">
            {{ paymentChannelLabel(row.payment_channel) }}
          </template>
        </el-table-column>
        <el-table-column label="金额" prop="amount_label" min-width="100" />
        <el-table-column label="状态" prop="status" min-width="90" />
        <el-table-column label="支付时间" min-width="160">
          <template #default="{ row }">
            {{ formatTime(row.paid_at) }}
          </template>
        </el-table-column>
      </el-table>
      <div style="display:flex; justify-content:flex-end; margin-top:16px">
        <el-pagination
          v-model:current-page="adminStore.recentOrdersPage"
          :page-size="adminStore.recentOrdersLimit"
          :total="adminStore.recentOrdersTotal"
          layout="total, prev, pager, next"
          @current-change="handleOrdersPageChange"
        />
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.revenue-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.revenue-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
}

.revenue-grid--charts,
.revenue-grid--tables {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.revenue-summary-card {
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 18px;
}

.revenue-summary-card span,
.revenue-summary-card strong {
  display: block;
}

.revenue-summary-card span {
  color: #7a8296;
  font-size: 13px;
}

.revenue-summary-card strong {
  margin-top: 8px;
  color: #111827;
  font-size: 28px;
  font-weight: 700;
}

.revenue-summary-card--primary {
  background: linear-gradient(180deg, #f5f3ff, #ffffff);
}

.revenue-summary-card--violet {
  background: linear-gradient(180deg, #f3e8ff, #ffffff);
}

.revenue-summary-card--amber {
  background: linear-gradient(180deg, #fffbeb, #ffffff);
}

.revenue-summary-card--emerald {
  background: linear-gradient(180deg, #ecfdf5, #ffffff);
}

.revenue-summary-card--slate {
  background: linear-gradient(180deg, #f8fafc, #ffffff);
}

.revenue-chart-card {
  min-height: 360px;
}

.revenue-chart {
  width: 100%;
  height: 300px;
}

@media (max-width: 1280px) {
  .revenue-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .revenue-grid,
  .revenue-grid--charts,
  .revenue-grid--tables {
    grid-template-columns: 1fr;
  }
}
</style>
