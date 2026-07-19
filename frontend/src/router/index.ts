import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('../components/pages/HomePage.vue'),
    meta: { title: '曼波资源站 - 三端游戏资源分享平台' },
  },
  {
    path: '/discover',
    name: 'discover',
    component: () => import('../components/pages/DiscoverPage.vue'),
    meta: { title: '发现资源 - 曼波资源站' },
  },
  {
    path: '/article/:slug',
    name: 'article',
    component: () => import('../components/pages/ArticlePage.vue'),
    meta: { title: '文章详情 - 曼波资源站' },
  },
  {
    path: '/forum',
    name: 'forum',
    component: () => import('../components/pages/ForumPage.vue'),
    meta: { title: '社区论坛 - 曼波资源站' },
  },
  {
    path: '/forum/thread/:id',
    name: 'forum-thread',
    component: () => import('../components/pages/ForumThreadPage.vue'),
    meta: { title: '帖子详情 - 曼波资源站' },
  },
  {
    path: '/user-center',
    name: 'user-center',
    component: () => import('../components/pages/UserCenterPage.vue'),
    meta: { title: '个人中心 - 曼波资源站' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../components/pages/NotFoundPage.vue'),
    meta: { title: '404 - 页面未找到 | 曼波资源站' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0, behavior: 'smooth' }
  },
})

router.afterEach((to) => {
  document.title = (to.meta.title as string) || '曼波资源站'
})

export default router
