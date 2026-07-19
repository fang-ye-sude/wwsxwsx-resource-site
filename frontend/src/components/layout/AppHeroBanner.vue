<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  route: {
    type: Object,
    required: true,
  },
  homeData: {
    type: Object,
    required: true,
  },
  isNavPinned: {
    type: Boolean,
    default: false,
  },
  siteNavHeight: {
    type: Number,
    default: 0,
  },
  isLoggedIn: {
    type: Boolean,
    default: false,
  },
  userProfile: {
    type: Object,
    default: null,
  },
  currentMembership: {
    type: Object,
    default: () => ({}),
  },
  searchText: {
    type: String,
    default: '',
  },
  articleTitle: {
    type: String,
    default: '',
  },
  resolveJumpLink: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits([
  'navigate',
  'update:searchText',
  'submit-search',
  'open-jump-link',
  'open-login',
  'open-register',
  'logout-user',
  'open-member-area',
  'open-user-center',
  'open-customer-service',
  'open-category',
])

const siteNavRef = ref(null)
const isMobileMenuOpen = ref(false)
const defaultHeroBackgroundUrl =
  'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1600&q=80'

const rootCategories = computed(() => props.homeData.categories || [])
const brandDisplayName = computed(() => props.homeData?.site?.name || 'J')
const brandAvatarUrl = computed(() => String(props.homeData?.site?.brandAvatarUrl || '').trim())
const brandInitial = computed(() => brandDisplayName.value.charAt(0))
const heroBackgroundStyle = computed(() => {
  const backgroundUrl = props.homeData?.site?.heroBackgroundUrl || defaultHeroBackgroundUrl

  return {
    backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.5)), url("${backgroundUrl}")`,
  }
})

const discoverTitle = computed(() => {
  if (props.route.query?.category) {
    const flatCategories = props.homeData.categoriesFlat || []
    const category = flatCategories.find((item) => item.slug === props.route.query.category)
    return category ? `${category.name} 分类内容` : '内容发现'
  }

  if (props.route.query?.search) {
    return `搜索 "${props.route.query.search}"`
  }

  return '内容发现'
})

function getCategoryChildren(category) {
  return category?.children?.length ? category.children : []
}

function isHomeActive() {
  return props.route.page === 'home'
}

function isCategoryActive(category) {
  const currentCategorySlug = props.route.query?.category

  if (!currentCategorySlug) {
    return false
  }

  if (currentCategorySlug === category.slug) {
    return true
  }

  return getCategoryChildren(category).some((child) => child.slug === currentCategorySlug)
}

function isSubCategoryActive(category, subCategory) {
  const currentCategorySlug = props.route.query?.category

  if (!currentCategorySlug) {
    return false
  }

  if (currentCategorySlug === subCategory.slug) {
    return true
  }

  return !getCategoryChildren(category).length && currentCategorySlug === category.slug
}

function closeMobileMenu() {
  isMobileMenuOpen.value = false
}

function toggleMobileMenu() {
  isMobileMenuOpen.value = !isMobileMenuOpen.value
}

function syncMobileMenuForViewport() {
  if (window.innerWidth > 980) {
    closeMobileMenu()
  }
}

function navigateTo(path) {
  closeMobileMenu()
  emit('navigate', path)
}

function openCategory(slug) {
  closeMobileMenu()
  emit('open-category', slug)
}

function runAction(actionName) {
  closeMobileMenu()
  emit(actionName)
}

function updateSearchText(event) {
  emit('update:searchText', event.target.value)
}

watch(
  () => props.route.fullPath,
  () => {
    closeMobileMenu()
  },
)

watch(isMobileMenuOpen, (isOpen) => {
  document.body.style.overflow = isOpen ? 'hidden' : ''
})

onMounted(() => {
  window.addEventListener('resize', syncMobileMenuForViewport)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncMobileMenuForViewport)
  document.body.style.overflow = ''
})

defineExpose({
  getSiteNavElement: () => siteNavRef.value,
})
</script>

<template>
  <section class="hero-banner" :class="{ 'hero-banner--compact': route.page !== 'home' }">
    <header ref="siteNavRef" class="site-nav" :class="{ 'site-nav--pinned': isNavPinned }">
      <div class="page-wrap site-nav__container">
        <div class="site-nav__brand" @click="navigateTo('/')">
          <img
            v-if="brandAvatarUrl"
            class="brand-avatar"
            :src="brandAvatarUrl"
            :alt="`${brandDisplayName} avatar`"
            loading="lazy"
          />
          <span v-else class="brand-mark">{{ brandInitial }}</span>
          <div class="brand-text">
            <strong>{{ brandDisplayName }}</strong>
            <small v-if="homeData.site?.tagline" class="brand-tagline">{{ homeData.site.tagline }}</small>
          </div>
        </div>

        <nav class="site-nav__links">
          <button
            type="button"
            class="nav-link"
            :class="{ 'nav-link--active': isHomeActive() }"
            @click="navigateTo('/')"
          >
            首页
          </button>

          <div v-for="menu in rootCategories" :key="menu.id" class="nav-dropdown">
            <button
              type="button"
              class="nav-link"
              :class="{ 'nav-link--active': isCategoryActive(menu) }"
              @click="openCategory(menu.slug)"
            >
              {{ menu.name }}
              <span v-if="getCategoryChildren(menu).length" class="dropdown-icon">▼</span>
            </button>
            <div v-if="getCategoryChildren(menu).length" class="dropdown-content">
              <button
                v-for="sub in getCategoryChildren(menu)"
                :key="sub.id"
                type="button"
                class="dropdown-item"
                :class="{ 'dropdown-item--active': isSubCategoryActive(menu, sub) }"
                @click="openCategory(sub.slug)"
              >
                {{ sub.name }}
              </button>
            </div>
          </div>
        </nav>

        <nav class="site-nav__secondary">
          <button
            type="button"
            class="nav-link nav-link--secondary"
            :class="{ 'nav-link--active': route.page === 'forum' || route.page === 'forum-thread' }"
            @click="navigateTo('/forum')"
          >
            论坛
          </button>
        </nav>

        <div class="site-nav__actions">
          <button type="button" class="pill-btn pill-btn--ghost" @click="emit('open-customer-service')">客服</button>
          <template v-if="isLoggedIn">
            <span class="user-badge">{{ userProfile?.nickname }}</span>
            <button type="button" class="pill-btn pill-btn--ghost" @click="runAction('logout-user')">退出</button>
            <button type="button" class="pill-btn pill-btn--ghost" @click="runAction('open-user-center')">用户中心</button>
            <button type="button" class="pill-btn" @click="runAction('open-member-area')">会员中心</button>
          </template>
          <template v-else>
            <button type="button" class="pill-btn pill-btn--ghost" @click="runAction('open-login')">登录</button>
            <button type="button" class="pill-btn" @click="runAction('open-register')">注册</button>
          </template>
        </div>

        <button
          type="button"
          class="site-nav__menu-toggle"
          :class="{ 'is-open': isMobileMenuOpen }"
          :aria-expanded="isMobileMenuOpen"
          aria-label="Toggle navigation"
          @click="toggleMobileMenu"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>
    </header>

    <transition name="mobile-nav-fade">
      <div v-if="isMobileMenuOpen" class="site-nav__mobile-shell">
        <button
          type="button"
          class="site-nav__mobile-backdrop"
          aria-label="Close navigation"
          @click="closeMobileMenu"
        ></button>
        <div class="site-nav__mobile-panel">
          <nav class="site-nav__mobile-links">
            <button
              type="button"
              class="mobile-nav-link"
              :class="{ 'mobile-nav-link--active': isHomeActive() }"
              @click="navigateTo('/')"
            >
              首页
            </button>

            <div v-for="menu in rootCategories" :key="`mobile-${menu.id}`" class="mobile-nav-group">
              <button
                type="button"
                class="mobile-nav-link"
                :class="{ 'mobile-nav-link--active': isCategoryActive(menu) }"
                @click="openCategory(menu.slug)"
              >
                {{ menu.name }}
              </button>

              <div v-if="getCategoryChildren(menu).length" class="mobile-nav-sublinks">
                <button
                  v-for="sub in getCategoryChildren(menu)"
                  :key="`mobile-${menu.id}-${sub.id}`"
                  type="button"
                  class="mobile-nav-sublink"
                  :class="{ 'mobile-nav-sublink--active': isSubCategoryActive(menu, sub) }"
                  @click="openCategory(sub.slug)"
                >
                  {{ sub.name }}
                </button>
              </div>
            </div>

            <div class="mobile-nav-divider"></div>

            <button
              type="button"
              class="mobile-nav-link"
              :class="{ 'mobile-nav-link--active': route.page === 'forum' || route.page === 'forum-thread' }"
              @click="navigateTo('/forum')"
            >
              论坛
            </button>
          </nav>

          <div class="site-nav__mobile-footer">
            <template v-if="isLoggedIn">
              <div class="mobile-user-badge">
                <strong>{{ userProfile?.nickname }}</strong>
                <span>{{ currentMembership?.name || '已登录' }}</span>
              </div>
              <button type="button" class="pill-btn pill-btn--ghost" @click="runAction('open-user-center')">用户中心</button>
              <button type="button" class="pill-btn" @click="runAction('open-member-area')">会员中心</button>
              <button type="button" class="pill-btn pill-btn--ghost" @click="runAction('logout-user')">退出</button>
            </template>
            <template v-else>
              <button type="button" class="pill-btn pill-btn--ghost" @click="runAction('open-login')">登录</button>
              <button type="button" class="pill-btn" @click="runAction('open-register')">注册</button>
            </template>
          </div>
        </div>
      </div>
    </transition>

    <div v-if="route.page === 'home'" class="hero-slider">
      <div class="hero-slider__bg" :style="heroBackgroundStyle"></div>
      <div class="hero-copy">
        <h1>{{ homeData.site?.heroTitle }}</h1>
        <p v-if="homeData.site?.heroSubtitle" class="hero-subtitle">{{ homeData.site.heroSubtitle }}</p>
        <div class="hero-search">
          <input
            :value="searchText"
            type="text"
            placeholder="搜索资源、教程、工具..."
            @input="updateSearchText"
            @keyup.enter="emit('submit-search')"
          />
          <button type="button" @click="emit('submit-search')">搜索</button>
        </div>
        <div class="hero-keywords">
          <span
            v-for="keyword in homeData.site?.heroKeywords || []"
            :key="keyword"
            @click="emit('update:searchText', keyword); emit('submit-search')"
          >
            {{ keyword }}
          </span>
        </div>
      </div>
    </div>

    <div v-else class="hero-slider hero-slider--compact">
      <div class="hero-slider__bg" :style="heroBackgroundStyle"></div>
      <div class="hero-copy">
        <h1 v-if="route.page === 'discover'">{{ discoverTitle }}</h1>
        <h1 v-else-if="route.page === 'article'">{{ articleTitle }}</h1>
        <h1 v-else-if="route.page === 'forum' || route.page === 'forum-thread'">社区论坛</h1>
        <h1 v-else-if="route.page === 'user-center'">用户中心</h1>
        <h1 v-else>社区频道</h1>
      </div>
    </div>
  </section>
</template>

<style scoped>
.site-nav__container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 100%;
  min-width: 0;
}

.site-nav__menu-toggle {
  display: none;
  width: 44px;
  height: 44px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 5px;
  border-radius: 14px;
  border: 1px solid var(--border-medium);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: var(--shadow-sm);
}

.site-nav__menu-toggle span {
  width: 18px;
  height: 2px;
  border-radius: 999px;
  background: var(--text-primary);
  transition: var(--transition-base);
}

.site-nav__menu-toggle.is-open span:nth-child(1) {
  transform: translateY(7px) rotate(45deg);
}

.site-nav__menu-toggle.is-open span:nth-child(2) {
  opacity: 0;
}

.site-nav__menu-toggle.is-open span:nth-child(3) {
  transform: translateY(-7px) rotate(-45deg);
}

.site-nav__mobile-shell {
  position: fixed;
  inset: 64px 0 0;
  z-index: 999;
}

.site-nav__mobile-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
}

.site-nav__mobile-panel {
  position: relative;
  z-index: 1;
  width: min(420px, calc(100% - 24px));
  max-height: calc(100vh - 88px);
  overflow-y: auto;
  margin: 12px auto 0;
  padding: 18px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.98);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: var(--shadow-xl);
  animation: mobile-nav-panel-in 0.22s ease-out;
}

.site-nav__mobile-links,
.site-nav__mobile-footer {
  display: flex;
  flex-direction: column;
}

.site-nav__mobile-links {
  gap: 10px;
}

.mobile-nav-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-dropdown {
  position: relative;
  height: 100%;
}

.dropdown-icon {
  font-size: 10px;
  margin-left: 4px;
  opacity: 0.6;
}

.dropdown-content {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 160px;
  background: white;
  box-shadow: var(--shadow-lg);
  border: 1px solid var(--border-medium);
  border-radius: 0 0 var(--radius-md) var(--radius-md);
  opacity: 0;
  visibility: hidden;
  transform: translateY(10px);
  transition: var(--transition-base);
  z-index: 1000;
  padding: 8px 0;
}

.nav-dropdown:hover .dropdown-content {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

.dropdown-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 10px 20px;
  font-size: 14px;
  color: var(--text-secondary);
  transition: var(--transition-fast);
}

.dropdown-item:hover {
  background: var(--bg-secondary);
  color: var(--primary);
}

.dropdown-item--active {
  background: var(--bg-secondary);
  color: var(--primary);
  font-weight: 600;
}

.site-nav__secondary {
  display: flex;
  gap: 4px;
  margin-left: 8px;
  padding-left: 12px;
  border-left: 1px solid rgba(148, 163, 184, 0.2);
  flex-shrink: 0;
}

.nav-link--secondary {
  font-size: 14px;
  padding: 8px 16px;
}

.mobile-nav-link,
.mobile-nav-sublink {
  width: 100%;
  text-align: left;
  border-radius: 16px;
  transition: var(--transition-base);
}

.mobile-nav-link {
  padding: 14px 16px;
  background: #f8fafc;
  color: var(--text-primary);
  font-size: 15px;
  font-weight: 600;
}

.mobile-nav-link:hover,
.mobile-nav-link--active {
  background: rgba(59, 130, 246, 0.12);
  color: var(--primary);
}

.mobile-nav-sublinks {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-left: 12px;
}

.mobile-nav-sublink {
  padding: 10px 14px;
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-secondary);
  font-size: 14px;
}

.mobile-nav-sublink:hover,
.mobile-nav-sublink--active {
  background: rgba(59, 130, 246, 0.1);
  color: var(--primary);
}

.mobile-nav-divider {
  height: 1px;
  margin: 2px 0;
  background: var(--border-medium);
}

.site-nav__mobile-footer {
  gap: 12px;
  margin-top: 18px;
  padding-top: 18px;
  border-top: 1px solid var(--border-medium);
}

.brand-avatar {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  object-fit: cover;
  border: 1px solid var(--border-medium);
  box-shadow: var(--shadow-sm);
}

.site-nav__brand {
  flex: 0 0 auto;
  min-width: 0;
  padding-right: 20px;
}

.site-nav__brand strong {
  line-height: 1.1;
}

.site-nav__links {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: stretch;
  justify-content: flex-start;
  gap: 2px;
  overflow-x: auto;
  scrollbar-width: none;
}

.site-nav__links::-webkit-scrollbar {
  display: none;
}

.nav-link {
  position: relative;
  min-width: 0;
  white-space: nowrap;
  flex-shrink: 0;
  padding: 0 10px;
}

.site-nav__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  flex-wrap: nowrap;
  margin-left: auto;
}

.site-nav__actions .pill-btn,
.site-nav__actions .user-badge {
  flex-shrink: 0;
  white-space: nowrap;
}

.site-nav__actions .pill-btn {
  min-height: 42px;
  padding: 0 16px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1;
  box-shadow: none;
}

.site-nav__actions .pill-btn:hover {
  transform: none;
  box-shadow: none;
}

.site-nav__actions .pill-btn::before {
  display: none;
}

.user-badge {
  display: inline-flex;
  align-items: center;
  min-height: 42px;
  padding: 0 14px;
  line-height: 1;
}

@media (max-width: 1240px) {
  .site-nav__container {
    gap: 12px;
  }

  .site-nav__links {
    justify-content: flex-start;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .site-nav__links::-webkit-scrollbar {
    display: none;
  }

  .site-nav__actions .user-badge {
    display: none;
  }

  .site-nav__actions .pill-btn {
    padding: 0 14px;
  }
}

.mobile-user-badge {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(59, 130, 246, 0.08), rgba(16, 185, 129, 0.08));
  border: 1px solid rgba(59, 130, 246, 0.14);
}

.mobile-user-badge strong {
  color: var(--text-primary);
  font-size: 15px;
}

.mobile-user-badge span {
  color: var(--text-secondary);
  font-size: 13px;
}

.hero-slider--compact {
  height: 180px;
}

.hero-slider--compact h1 {
  font-size: 28px;
}

.mobile-nav-fade-enter-active,
.mobile-nav-fade-leave-active {
  transition: opacity 0.2s ease;
}

.mobile-nav-fade-enter-from,
.mobile-nav-fade-leave-to {
  opacity: 0;
}

@keyframes mobile-nav-panel-in {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 980px) {
  .site-nav__container {
    gap: 12px;
  }

  .site-nav__links,
  .site-nav__secondary,
  .site-nav__actions {
    display: none;
  }

  .site-nav__menu-toggle {
    display: inline-flex;
    flex-shrink: 0;
  }

  .site-nav__brand {
    min-width: 0;
  }

  .site-nav__brand strong {
    max-width: min(220px, 52vw);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 16px;
  }
}

@media (max-width: 640px) {
  .site-nav__mobile-panel {
    width: calc(100% - 16px);
    margin-top: 8px;
    padding: 14px;
    border-radius: 18px;
  }
}

.brand-text {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.2;
}

.brand-tagline {
  font-size: 11px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.75);
  margin-top: 1px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 140px;
}
</style>
