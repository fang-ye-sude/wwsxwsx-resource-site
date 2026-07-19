<script setup>
import { computed } from 'vue'

const props = defineProps({
  article: {
    type: Object,
    required: true,
  },
  siteBrandAvatarUrl: {
    type: String,
    default: '',
  },
  compact: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['select'])

const metaTags = computed(() => {
  const tags = Array.isArray(props.article.tags) ? props.article.tags : []
  return tags.slice(0, 3)
})

const externalAccess = computed(() => props.article.external_access || {})

const hasExternalLink = computed(() => externalAccess.value.enabled)

const externalAccessLabel = computed(() => {
  if (!hasExternalLink.value) {
    return ''
  }

  const mode = externalAccess.value.mode

  if (mode === 'paid') {
    return externalAccess.value.purchase_price_label || '付费查看'
  }

  if (mode === 'membership') {
    return externalAccess.value.required_plan_name
      ? `${externalAccess.value.required_plan_name}+`
      : '会员专享'
  }

  return '免费外链'
})

const externalAccessType = computed(() => {
  if (!hasExternalLink.value) {
    return ''
  }
  return externalAccess.value.mode || 'public'
})

const displayBrandAvatar = computed(() => String(props.siteBrandAvatarUrl || '').trim())

const displayAge = computed(() => {
  const source = props.article.updated_at || props.article.created_at
  if (!source) {
    return '近期更新'
  }

  const time = new Date(source).getTime()
  if (Number.isNaN(time)) {
    return '近期更新'
  }

  const diff = Date.now() - time
  if (diff < 0) {
    return '刚刚更新'
  }

  const minute = 60 * 1000
  const hour = 60 * minute
  const day = 24 * hour

  if (diff < hour) {
    return `${Math.max(1, Math.floor(diff / minute))}分钟前`
  }

  if (diff < day) {
    return `${Math.floor(diff / hour)}小时前`
  }

  return `${Math.floor(diff / day)}天前`
})
</script>

<template>
  <article class="article-card" :class="{ 'article-card--compact': compact }" @click="emit('select', article.slug)">
    <div class="article-card__cover">
      <img :src="article.cover_url" :alt="article.title" loading="lazy" />
      <div v-if="article.is_premium" class="article-card__badge">会员</div>
      <div
        v-if="hasExternalLink && externalAccessType !== 'public'"
        class="article-card__link-badge"
        :class="{
          'article-card__link-badge--paid': externalAccessType === 'paid',
          'article-card__link-badge--membership': externalAccessType === 'membership',
        }"
      >
        {{ externalAccessLabel }}
      </div>
    </div>
    <div class="article-card__body">
      <h3 class="article-card__title">{{ article.title }}</h3>

      <div class="article-card__tags">
        <span class="article-pill article-pill--primary">{{ article.price_label || '免费资源' }}</span>
        <span class="article-pill">{{ article.category_name || '分类' }}</span>
        <span v-for="tag in metaTags" :key="tag" class="article-pill">{{ tag }}</span>
      </div>

      <div class="article-card__footer">
        <div class="article-card__time">
          <img
            v-if="displayBrandAvatar"
            class="article-card__brand-avatar"
            :src="displayBrandAvatar"
            alt="site avatar"
            loading="lazy"
          />
          <span>{{ displayAge }}</span>
        </div>
        <div class="article-card__stats">
          <span>👁 {{ article.view_count || 0 }}</span>
          <span>❤ {{ article.favorite_count || 0 }}</span>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.article-card__badge {
  position: absolute;
  top: 10px;
  right: 10px;
  background: var(--secondary);
  color: white;
  padding: 2px 8px;
  border-radius: var(--radius-xs);
  font-size: 11px;
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.article-card__link-badge {
  position: absolute;
  bottom: 10px;
  left: 10px;
  padding: 3px 8px;
  border-radius: var(--radius-xs);
  font-size: 10px;
  font-weight: 600;
  box-shadow: var(--shadow-sm);
  backdrop-filter: blur(4px);
}

.article-card__link-badge--paid {
  background: rgba(245, 158, 11, 0.9);
  color: white;
}

.article-card__link-badge--membership {
  background: rgba(99, 102, 241, 0.9);
  color: white;
}

.article-card__stats {
  display: flex;
  gap: 12px;
}

.article-card__time {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.article-card__brand-avatar {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--border-medium);
}
</style>
