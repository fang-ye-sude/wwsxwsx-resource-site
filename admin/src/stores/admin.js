import { defineStore } from 'pinia'

import { resourceConfigs } from '../config/resources'
import { apiRequest } from '../services/http'

function resolveResourceEndpoint(resource) {
  return resourceConfigs[resource]?.endpoint || resource
}

export const useAdminStore = defineStore('admin', {
  state: () => ({
    dashboard: {
      metrics: [],
      recentArticles: [],
      announcements: [],
      users: [],
    },
    resources: {
      articles: [],
      categories: [],
      announcements: [],
      forumCategories: [],
      forumThreads: [],
      forumPosts: [],
    },
    categoriesTree: [],
    categoriesFlat: [],
    membershipPlans: [],
    users: [],
    usersTotal: 0,
    usersPage: 1,
    usersLimit: 20,
    articlesTotal: 0,
    articlesPage: 1,
    articlesLimit: 20,
    announcementsTotal: 0,
    announcementsPage: 1,
    announcementsLimit: 20,
    forumThreadsTotal: 0,
    forumThreadsPage: 1,
    forumThreadsLimit: 20,
    forumPostsTotal: 0,
    forumPostsPage: 1,
    forumPostsLimit: 20,
    remoteHelpOrdersTotal: 0,
    remoteHelpOrdersPage: 1,
    remoteHelpOrdersLimit: 20,
    recentOrdersTotal: 0,
    recentOrdersPage: 1,
    recentOrdersLimit: 20,
    settings: {},
    remoteHelpOrders: [],
    recentOrders: [],
    followRecords: [],
    privateMessages: [],
    revenueOverview: {
      summary: {},
      by_channel: [],
      by_type: [],
      recent_orders: [],
    },
  }),
  actions: {
    async fetchDashboard() {
      this.dashboard = await apiRequest('/api/admin/dashboard')
    },
    async fetchResource(resource) {
      const endpoint = resolveResourceEndpoint(resource)
      const data = await apiRequest(`/api/admin/${endpoint}`)
      this.resources[resource] = data
      return data
    },
    async fetchPaginatedResource(resource, params = {}) {
      const endpoint = resolveResourceEndpoint(resource)
      const page = params.page || this[`${resource}Page`] || 1
      const limit = params.limit || this[`${resource}Limit`] || 20
      const queryParts = [`page=${page}`, `limit=${limit}`]
      if (params.search) queryParts.push(`search=${encodeURIComponent(params.search)}`)
      const query = queryParts.join('&')
      const data = await apiRequest(`/api/admin/${endpoint}?${query}`)
      this.resources[resource] = data.rows || data.threads || data.posts || data || []
      this[`${resource}Total`] = data.total || 0
      this[`${resource}Page`] = data.page || page
    },
    async fetchCategoriesTree() {
      const data = await apiRequest('/api/admin/categories')
      this.categoriesTree = data
      return data
    },
    async fetchCategoriesFlat() {
      const data = await apiRequest('/api/admin/categories-flat')
      this.categoriesFlat = data
      this.resources.categories = data
      return data
    },
    async saveCategory(payload, id) {
      const data = await apiRequest(id ? `/api/admin/categories/${id}` : '/api/admin/categories', {
        method: id ? 'PUT' : 'POST',
        body: payload,
      })
      await this.fetchCategoriesTree()
      await this.fetchCategoriesFlat()
      return data
    },
    async deleteCategory(id) {
      await apiRequest(`/api/admin/categories/${id}`, {
        method: 'DELETE',
      })
      await this.fetchCategoriesTree()
      await this.fetchCategoriesFlat()
    },
    async saveResource(resource, payload, id) {
      const endpoint = resolveResourceEndpoint(resource)
      const data = await apiRequest(id ? `/api/admin/${endpoint}/${id}` : `/api/admin/${endpoint}`, {
        method: id ? 'PUT' : 'POST',
        body: payload,
      })
      const currentPage = this[`${resource}Page`]
      if (currentPage !== undefined) {
        await this.fetchPaginatedResource(resource, { page: currentPage })
      } else {
        await this.fetchResource(resource)
      }
      if (resource !== 'categories') {
        await this.fetchDashboard()
      }
      return data
    },
    async deleteResource(resource, id) {
      const endpoint = resolveResourceEndpoint(resource)
      await apiRequest(`/api/admin/${endpoint}/${id}`, {
        method: 'DELETE',
      })
      const currentPage = this[`${resource}Page`]
      if (currentPage !== undefined) {
        await this.fetchPaginatedResource(resource, { page: currentPage })
      } else {
        await this.fetchResource(resource)
      }
      if (resource !== 'categories') {
        await this.fetchDashboard()
      }
    },
    async fetchUsers(params = {}) {
      const query = new URLSearchParams({
        page: params.page || this.usersPage,
        limit: params.limit || this.usersLimit,
        ...(params.search ? { search: params.search } : {}),
        ...(params.role ? { role: params.role } : {}),
        ...(params.status ? { status: params.status } : {}),
      }).toString()
      const data = await apiRequest(`/api/admin/users?${query}`)
      this.users = data.rows
      this.usersTotal = data.total
      this.usersPage = data.page
    },
    async fetchRemoteHelpOrders(params = {}) {
      const page = params.page || this.remoteHelpOrdersPage
      const limit = params.limit || this.remoteHelpOrdersLimit
      const query = new URLSearchParams({ page, limit })
      if (params.search) query.set('search', params.search)
      const data = await apiRequest(`/api/admin/remote-help-orders?${query.toString()}`)
      this.remoteHelpOrders = data.rows || data
      this.remoteHelpOrdersTotal = data.total || 0
      this.remoteHelpOrdersPage = data.page || page
      return this.remoteHelpOrders
    },
    async fetchFollowRecords() {
      this.followRecords = await apiRequest('/api/admin/follow-records')
      return this.followRecords
    },
    async fetchPrivateMessages() {
      this.privateMessages = await apiRequest('/api/admin/private-messages')
      return this.privateMessages
    },
    async updatePrivateMessageStatus(id, status) {
      const data = await apiRequest(`/api/admin/private-messages/${id}/status`, {
        method: 'PUT',
        body: { status },
      })
      await this.fetchPrivateMessages()
      return data
    },
    async updateRemoteHelpOrderStatus(id, status) {
      const data = await apiRequest(`/api/admin/remote-help-orders/${id}/status`, {
        method: 'PUT',
        body: { status },
      })
      await this.fetchRemoteHelpOrders({ page: this.remoteHelpOrdersPage })
      return data
    },
    async fetchRevenueOverview() {
      this.revenueOverview = await apiRequest('/api/admin/revenue-overview')
      return this.revenueOverview
    },
    async fetchRecentOrders(params = {}) {
      const page = params.page || this.recentOrdersPage
      const limit = params.limit || this.recentOrdersLimit
      const query = new URLSearchParams({ page, limit })
      if (params.search) query.set('search', params.search)
      const data = await apiRequest(`/api/admin/revenue-overview/orders?${query.toString()}`)
      this.recentOrders = data.rows || data
      this.recentOrdersTotal = data.total || 0
      this.recentOrdersPage = data.page || page
    },
    async saveUser(payload, id) {
      const data = await apiRequest(id ? `/api/admin/users/${id}` : '/api/admin/users', {
        method: id ? 'PUT' : 'POST',
        body: payload,
      })
      await this.fetchUsers({ page: this.usersPage })
      return data
    },
    async deleteUser(id) {
      await apiRequest(`/api/admin/users/${id}`, {
        method: 'DELETE',
      })
      await this.fetchUsers({ page: this.usersPage })
    },
    async fetchMembershipPlans() {
      this.membershipPlans = await apiRequest('/api/admin/membership-plans')
      return this.membershipPlans
    },
    async saveMembershipPlan(payload, id) {
      const data = await apiRequest(id ? `/api/admin/membership-plans/${id}` : '/api/admin/membership-plans', {
        method: id ? 'PUT' : 'POST',
        body: payload,
      })
      await this.fetchMembershipPlans()
      return data
    },
    async deleteMembershipPlan(id) {
      await apiRequest(`/api/admin/membership-plans/${id}`, {
        method: 'DELETE',
      })
      await this.fetchMembershipPlans()
    },
    async fetchSettings() {
      this.settings = await apiRequest('/api/admin/settings')
    },
    async updateSettings(payload) {
      this.settings = await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: payload,
      })
      await this.fetchDashboard()
    },
  },
})
