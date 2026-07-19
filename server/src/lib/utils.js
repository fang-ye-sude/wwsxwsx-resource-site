const crypto = require('crypto');

function safeRequire(moduleName) {
  try {
    // eslint-disable-next-line global-require, import/no-dynamic-require
    return require(moduleName);
  } catch (error) {
    return null;
  }
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function slugify(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9\u4e00-\u9fa5-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(8).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) {
    return false;
  }

  const [salt, hash] = stored.split(':');
  const check = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(check, 'hex'));
}

function parseTags(value) {
  if (Array.isArray(value)) {
    return value.filter(Boolean);
  }

  if (!value) {
    return [];
  }

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.filter(Boolean);
      }
    } catch (error) {
      return value
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean);
    }
  }

  return [];
}

function toMysqlTags(tags) {
  return JSON.stringify(parseTags(tags));
}

function normalizeBoolean(value) {
  return value === true || value === 'true' || value === 1 || value === '1' || value === 'on';
}

function normalizeMoney(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return 0;
  }

  return Math.max(0, Math.round(amount * 100) / 100);
}

function sortByDateDesc(items, field = 'published_at') {
  return [...items].sort((a, b) => new Date(b[field]).getTime() - new Date(a[field]).getTime());
}

function createMemoryCache() {
  const map = new Map();

  return {
    async get(key) {
      const value = map.get(key);

      if (!value) {
        return null;
      }

      if (value.expireAt && value.expireAt < Date.now()) {
        map.delete(key);
        return null;
      }

      return value.payload;
    },
    async set(key, payload, ttlSeconds) {
      map.set(key, {
        payload,
        expireAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
      });
    },
    async delete(key) {
      map.delete(key);
    },
    async deletePrefix(prefix) {
      for (const key of map.keys()) {
        if (key.startsWith(prefix)) {
          map.delete(key);
        }
      }
    },
  };
}

function createMemorySessionStore(ttlSeconds) {
  const sessions = new Map();

  return {
    async set(token, payload) {
      sessions.set(token, {
        payload,
        expireAt: Date.now() + ttlSeconds * 1000,
      });
    },
    async get(token) {
      const session = sessions.get(token);

      if (!session) {
        return null;
      }

      if (session.expireAt < Date.now()) {
        sessions.delete(token);
        return null;
      }

      return session.payload;
    },
    async delete(token) {
      sessions.delete(token);
    },
  };
}

function normalizeArticle(article, categories) {
  const category = categories.find((item) => item.id === Number(article.category_id));

  return {
    ...article,
    tags: parseTags(article.tags),
    is_featured: Boolean(article.is_featured),
    is_premium: Boolean(article.is_premium),
    external_purchase_price: normalizeMoney(article.external_purchase_price),
    category_name: category ? category.name : '',
    category_slug: category ? category.slug : '',
    accent_color: category ? category.accent_color : '#6377ff',
  };
}

function summarizeArticle(article, categories) {
  const normalized = normalizeArticle(article, categories);

  return {
    id: normalized.id,
    title: normalized.title,
    slug: normalized.slug,
    excerpt: normalized.excerpt,
    content: normalized.content,
    cover_url: normalized.cover_url,
    category_id: normalized.category_id,
    category_name: normalized.category_name,
    category_slug: normalized.category_slug,
    accent_color: normalized.accent_color,
    tags: normalized.tags,
    price_label: normalized.price_label,
    view_count: normalized.view_count,
    download_count: normalized.download_count,
    favorite_count: normalized.favorite_count,
    comment_count: normalized.comment_count,
    is_featured: normalized.is_featured,
    is_premium: normalized.is_premium,
    external_purchase_price: normalized.external_purchase_price,
    status: normalized.status,
    published_at: normalized.published_at,
  };
}

function buildStats(state) {
  const published = state.articles.filter((item) => item.status === 'published');

  return [
    { label: '收录资源', value: String(published.length).padStart(2, '0') },
    {
      label: '分类频道',
      value: String(state.categories.length).padStart(2, '0'),
    },
    {
      label: '总下载量',
      value: `${published.reduce((sum, item) => sum + Number(item.download_count || 0), 0)}`,
    },
    {
      label: '讨论回复',
      value: `${published.reduce((sum, item) => sum + Number(item.comment_count || 0), 0)}`,
    },
  ];
}

function computeCategoryCounts(state) {
  return state.categories.map((category) => ({
    ...category,
    article_count: state.articles.filter(
      (article) => article.category_id === category.id && article.status === 'published',
    ).length,
  }));
}

module.exports = {
  safeRequire,
  deepClone,
  slugify,
  hashPassword,
  verifyPassword,
  parseTags,
  toMysqlTags,
  normalizeBoolean,
  normalizeMoney,
  sortByDateDesc,
  createMemoryCache,
  createMemorySessionStore,
  normalizeArticle,
  summarizeArticle,
  buildStats,
  computeCategoryCounts,
};
