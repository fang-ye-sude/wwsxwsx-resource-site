import { createRouter, createWebHistory } from 'vue-router'

import { pinia } from '../stores'
import { useAuthStore } from '../stores/auth'

const AdminLayout = () => import('../layouts/AdminLayout.vue')
const LoginView = () => import('../views/LoginView.vue')
const DashboardView = () => import('../views/DashboardView.vue')
const CrudView = () => import('../views/CrudView.vue')
const CategoriesView = () => import('../views/CategoriesView.vue')
const MembershipPlansView = () => import('../views/MembershipPlansView.vue')
const UsersView = () => import('../views/UsersView.vue')
const SettingsView = () => import('../views/SettingsView.vue')
const CommunityChannelsView = () => import('../views/CommunityChannelsView.vue')
const RemoteHelpOrdersView = () => import('../views/RemoteHelpOrdersView.vue')
const RevenueStatsView = () => import('../views/RevenueStatsView.vue')
const InteractionLeadsView = () => import('../views/InteractionLeadsView.vue')

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: {
        public: true,
        title: '登录',
      },
    },
    {
      path: '/',
      component: AdminLayout,
      redirect: '/dashboard',
      children: [
        {
          path: 'dashboard',
          name: 'dashboard',
          component: DashboardView,
          meta: {
            title: '控制台',
          },
        },
        {
          path: 'articles',
          name: 'articles',
          component: CrudView,
          meta: {
            title: '文章管理',
            resource: 'articles',
          },
        },
        {
          path: 'categories',
          name: 'categories',
          component: CategoriesView,
          meta: {
            title: '分类管理',
          },
        },
        {
          path: 'announcements',
          name: 'announcements',
          component: CrudView,
          meta: {
            title: '公告管理',
            resource: 'announcements',
          },
        },
        {
          path: 'users',
          name: 'users',
          component: UsersView,
          meta: {
            title: '用户管理',
          },
        },
        {
          path: 'remote-help-orders',
          name: 'remote-help-orders',
          component: RemoteHelpOrdersView,
          meta: {
            title: '远程帮助订单',
          },
        },
        {
          path: 'revenue-stats',
          name: 'revenue-stats',
          component: RevenueStatsView,
          meta: {
            title: '收入统计',
          },
        },
        {
          path: 'interaction-leads',
          name: 'interaction-leads',
          component: InteractionLeadsView,
          meta: {
            title: '互动线索',
          },
        },
        {
          path: 'membership-plans',
          name: 'membership-plans',
          component: MembershipPlansView,
          meta: {
            title: '会员等级',
          },
        },
        {
          path: 'customer-service',
          name: 'customer-service',
          component: () => import('../views/CustomerServiceView.vue'),
          meta: {
            title: '客服中心',
          },
        },
        {
          path: 'community-channels',
          name: 'community-channels',
          component: CommunityChannelsView,
          meta: {
            title: '首页社群卡片',
          },
        },
        {
          path: 'settings',
          name: 'settings',
          component: SettingsView,
          meta: {
            title: '系统设置',
          },
        },
        {
          path: 'forum-categories',
          name: 'forum-categories',
          component: CrudView,
          meta: {
            title: '论坛分类',
            resource: 'forumCategories',
          },
        },
        {
          path: 'forum-threads',
          name: 'forum-threads',
          component: CrudView,
          meta: {
            title: '论坛帖子',
            resource: 'forumThreads',
          },
        },
        {
          path: 'forum-posts',
          name: 'forum-posts',
          component: CrudView,
          meta: {
            title: '帖子回复',
            resource: 'forumPosts',
          },
        },
      ],
    },
  ],
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore(pinia)

  if (to.meta.public) {
    if (authStore.isAuthenticated && to.name === 'login') {
      return { name: 'dashboard' }
    }
    return true
  }

  if (!authStore.initialized) {
    await authStore.fetchProfile()
  }

  if (!authStore.isAuthenticated) {
    return {
      name: 'login',
      query: {
        redirect: to.fullPath,
      },
    }
  }

  return true
})

export default router
