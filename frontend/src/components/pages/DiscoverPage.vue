<script setup>
import ArticleCard from '../ArticleCard.vue'

defineProps({
  routeQuery: {
    type: Object,
    default: () => ({}),
  },
  searchText: {
    type: String,
    default: '',
  },
  categories: {
    type: Array,
    default: () => [],
  },
  items: {
    type: Array,
    default: () => [],
  },
  siteBrandAvatarUrl: {
    type: String,
    default: '',
  },
})

const emit = defineEmits([
  'update:searchText',
  'submit-search',
  'set-discover-category',
  'set-sort',
  'open-article',
])

function updateSearchText(event) {
  emit('update:searchText', event.target.value)
}
</script>

<template>
  <section class="discover-section">
    <div class="page-wrap">
      <div class="discover-toolbar">
        <div class="hero-search hero-search--light">
          <input
            :value="searchText"
            type="text"
            placeholder="按关键词搜索资源内容"
            @input="updateSearchText"
            @keyup.enter="emit('submit-search')"
          />
          <button type="button" @click="emit('submit-search')">搜索</button>
        </div>

        <div class="filter-row">
          <button type="button" class="toolbar-chip" :class="{ 'toolbar-chip--active': !routeQuery.category }" @click="emit('set-discover-category', '')">
            全部
          </button>
          <button
            v-for="category in categories"
            :key="category.slug"
            type="button"
            class="toolbar-chip"
            :class="{ 'toolbar-chip--active': routeQuery.category === category.slug }"
            @click="emit('set-discover-category', category.slug)"
          >
            {{ category.name }}
          </button>
        </div>

        <div class="filter-row">
          <button
            type="button"
            class="toolbar-chip"
            :class="{ 'toolbar-chip--active': (routeQuery.sort || 'latest') === 'latest' }"
            @click="emit('set-sort', 'latest')"
          >
            最新
          </button>
          <button
            type="button"
            class="toolbar-chip"
            :class="{ 'toolbar-chip--active': routeQuery.sort === 'popular' }"
            @click="emit('set-sort', 'popular')"
          >
            热度
          </button>
        </div>
      </div>

      <div class="card-grid card-grid--discover">
        <ArticleCard
          v-for="item in items"
          :key="item.slug"
          :article="item"
          :site-brand-avatar-url="siteBrandAvatarUrl"
          @select="emit('open-article', $event)"
        />
      </div>
    </div>
  </section>
</template>
