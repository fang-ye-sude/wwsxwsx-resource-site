const categoriesFlat = [
  { id: 1, parent_id: null, name: '精品资源', slug: 'featured', accent_color: '#db7d4e', icon_text: '精', article_count: 0 },
  { id: 2, parent_id: 1, name: '专题合集', slug: 'featured-packs', accent_color: '#db7d4e', icon_text: '专', article_count: 1 },
  { id: 3, parent_id: 1, name: '新手推荐', slug: 'beginner', accent_color: '#e89c5f', icon_text: '新', article_count: 1 },
  { id: 10, parent_id: null, name: 'MOD资源', slug: 'mod', accent_color: '#4b83ff', icon_text: 'M', article_count: 0 },
  { id: 11, parent_id: 10, name: '网游MOD', slug: 'online-mod', accent_color: '#4b83ff', icon_text: '网', article_count: 0 },
  { id: 12, parent_id: 10, name: '单机MOD', slug: 'offline-mod', accent_color: '#5a92ff', icon_text: '单', article_count: 1 },
  { id: 20, parent_id: null, name: '实用工具', slug: 'tools', accent_color: '#5cb08c', icon_text: '工', article_count: 0 },
  { id: 21, parent_id: 20, name: '安卓工具', slug: 'android', accent_color: '#5cb08c', icon_text: '安', article_count: 0 },
  { id: 22, parent_id: 20, name: 'PC工具', slug: 'pc-tools', accent_color: '#6bc99d', icon_text: 'PC', article_count: 2 },
  { id: 30, parent_id: null, name: '影视漫画', slug: 'media', accent_color: '#8a65d9', icon_text: '影', article_count: 0 },
  { id: 31, parent_id: 30, name: '日番', slug: 'anime', accent_color: '#8a65d9', icon_text: '番', article_count: 0 },
  { id: 32, parent_id: 30, name: '轻小说', slug: 'novel', accent_color: '#9b76ea', icon_text: '轻', article_count: 0 },
  { id: 40, parent_id: null, name: '社区频道', slug: 'community', accent_color: '#f59e0b', icon_text: '社', article_count: 0 },
  { id: 41, parent_id: 40, name: '热门讨论', slug: 'hot-topics', accent_color: '#f59e0b', icon_text: '热', article_count: 1 },
  { id: 42, parent_id: 40, name: '问答专区', slug: 'qa', accent_color: '#fbbf24', icon_text: '问', article_count: 0 },
];

const categories = [
  {
    id: 1,
    parent_id: null,
    name: '精品资源',
    slug: 'featured',
    accent_color: '#db7d4e',
    icon_text: '精',
    article_count: 0,
    children: [
      { id: 2, parent_id: 1, name: '专题合集', slug: 'featured-packs', accent_color: '#db7d4e', icon_text: '专', article_count: 1, children: [] },
      { id: 3, parent_id: 1, name: '新手推荐', slug: 'beginner', accent_color: '#e89c5f', icon_text: '新', article_count: 1, children: [] },
    ],
  },
  {
    id: 10,
    parent_id: null,
    name: 'MOD资源',
    slug: 'mod',
    accent_color: '#4b83ff',
    icon_text: 'M',
    article_count: 0,
    children: [
      { id: 11, parent_id: 10, name: '网游MOD', slug: 'online-mod', accent_color: '#4b83ff', icon_text: '网', article_count: 0, children: [] },
      { id: 12, parent_id: 10, name: '单机MOD', slug: 'offline-mod', accent_color: '#5a92ff', icon_text: '单', article_count: 1, children: [] },
    ],
  },
  {
    id: 20,
    parent_id: null,
    name: '实用工具',
    slug: 'tools',
    accent_color: '#5cb08c',
    icon_text: '工',
    article_count: 0,
    children: [
      { id: 21, parent_id: 20, name: '安卓工具', slug: 'android', accent_color: '#5cb08c', icon_text: '安', article_count: 0, children: [] },
      { id: 22, parent_id: 20, name: 'PC工具', slug: 'pc-tools', accent_color: '#6bc99d', icon_text: 'PC', article_count: 2, children: [] },
    ],
  },
  {
    id: 30,
    parent_id: null,
    name: '影视漫画',
    slug: 'media',
    accent_color: '#8a65d9',
    icon_text: '影',
    article_count: 0,
    children: [
      { id: 31, parent_id: 30, name: '日番', slug: 'anime', accent_color: '#8a65d9', icon_text: '番', article_count: 0, children: [] },
      { id: 32, parent_id: 30, name: '轻小说', slug: 'novel', accent_color: '#9b76ea', icon_text: '轻', article_count: 0, children: [] },
    ],
  },
  {
    id: 40,
    parent_id: null,
    name: '社区频道',
    slug: 'community',
    accent_color: '#f59e0b',
    icon_text: '社',
    article_count: 0,
    children: [
      { id: 41, parent_id: 40, name: '热门讨论', slug: 'hot-topics', accent_color: '#f59e0b', icon_text: '热', article_count: 1, children: [] },
      { id: 42, parent_id: 40, name: '问答专区', slug: 'qa', accent_color: '#fbbf24', icon_text: '问', article_count: 0, children: [] },
    ],
  },
];

const articles = [
  {
    id: 1,
    title: '2026 春季精选资源整合包',
    slug: 'spring-featured-pack-2026',
    excerpt: '收录高热度模组、启动器和视觉素材，适合作为新用户的第一套入站清单。',
    content:
      '<p>这套整合包围绕“新用户快速上手”设计，包含稳定的版本组合、常见兼容问题说明和简洁的使用流程。</p><p>我们将资源拆分为三个部分：基础运行环境、推荐模组与社区补充包，方便按需下载和替换。</p><h3>包含内容</h3><ul><li>运行环境与基础依赖说明</li><li>视觉优化与体验增强类模组</li><li>常见问题与冲突排查建议</li></ul>',
    cover_url:
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
    category_id: 2,
    category_name: '专题合集',
    category_slug: 'featured-packs',
    accent_color: '#db7d4e',
    tags: ['精选合集', '新手友好', '专题包'],
    price_label: '会员精选',
    view_count: 9652,
    download_count: 4281,
    favorite_count: 612,
    comment_count: 76,
    is_featured: true,
    is_premium: true,
    status: 'published',
    published_at: '2026-04-01T08:00:00+08:00',
  },
  {
    id: 2,
    title: '多版本启动器配置指南',
    slug: 'launcher-setup-guide',
    excerpt: '整理常见启动器的配置顺序、兼容性注意事项和推荐参数。',
    content:
      '<p>本篇内容用于帮助用户完成多版本环境配置，重点解决版本冲突、资源目录混乱和依赖失配问题。</p><p>文中附带推荐目录结构和参数建议，适合作为多版本玩家的快速参考。</p>',
    cover_url:
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80',
    category_id: 22,
    category_name: 'PC工具',
    category_slug: 'pc-tools',
    accent_color: '#6bc99d',
    tags: ['启动器', '工具教程', '配置'],
    price_label: '免费',
    view_count: 8120,
    download_count: 2360,
    favorite_count: 344,
    comment_count: 43,
    is_featured: true,
    is_premium: false,
    status: 'published',
    published_at: '2026-04-03T10:30:00+08:00',
  },
  {
    id: 3,
    title: '版本 1.4.1 兼容更新说明',
    slug: 'version-1-4-1-update',
    excerpt: '适配近期热门资源包的兼容更新，附已知冲突与修复建议。',
    content:
      '<p>本次更新主要围绕兼容性问题处理，包括部分资源在新版本下失效、贴图异常和脚本报错。</p><p>建议在升级前先备份资源配置，并按文中顺序逐步替换。</p>',
    cover_url:
      'https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=1200&q=80',
    category_id: 12,
    category_name: '单机MOD',
    category_slug: 'offline-mod',
    accent_color: '#5a92ff',
    tags: ['更新日志', '兼容性', '排障'],
    price_label: '免费',
    view_count: 5730,
    download_count: 1986,
    favorite_count: 211,
    comment_count: 29,
    is_featured: false,
    is_premium: false,
    status: 'published',
    published_at: '2026-04-05T15:10:00+08:00',
  },
  {
    id: 4,
    title: '四个值得长期跟进的社区频道',
    slug: 'community-channels-worth-following',
    excerpt: '从资源同步效率、讨论氛围和答疑质量三方面整理优质社区频道。',
    content:
      '<p>社区内容的价值在于更新速度和讨论质量，本篇整理了适合长期订阅的频道类型。</p><p>如果你想持续跟进资源动态，这些频道也适合作为日常订阅列表。</p>',
    cover_url:
      'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80',
    category_id: 41,
    category_name: '热门讨论',
    category_slug: 'hot-topics',
    accent_color: '#f59e0b',
    tags: ['社区', '频道', '运营观察'],
    price_label: '免费',
    view_count: 4892,
    download_count: 0,
    favorite_count: 178,
    comment_count: 61,
    is_featured: false,
    is_premium: false,
    status: 'published',
    published_at: '2026-04-07T18:20:00+08:00',
  },
];

function getNextNewYearCountdownInfo(referenceDate = new Date()) {
  const currentYear = referenceDate.getFullYear()
  const nextYear = currentYear + 1

  return {
    countdownTitle: `${nextYear}年-新年倒计时`,
    countdownTarget: `${nextYear}-01-01T00:00:00+08:00`,
  }
}

const countdownInfo = getNextNewYearCountdownInfo()

export const fallbackMemberPlans = [
  {
    id: 'monthly',
    name: '月度会员',
    badge: '月度',
    price_label: '￥19 / 30天',
    description: '适合先体验站内会员资源与更新提醒。',
    features: ['解锁会员专享资源', '查看完整会员内容详情', '优先获取每周精选更新提醒'],
    recommended: false,
    price_amount: 19,
    duration_days: 30,
    daily_external_link_limit: 20,
  },
  {
    id: 'quarterly',
    name: '季度会员',
    badge: '季度',
    price_label: '￥49 / 90天',
    description: '适合高频下载、持续追踪版本更新的用户。',
    features: ['包含月度会员全部权益', '专题合集优先查看', '社区频道精选答疑入口'],
    recommended: true,
    price_amount: 49,
    duration_days: 90,
    daily_external_link_limit: 50,
  },
  {
    id: 'yearly',
    name: '年度会员',
    badge: '年度',
    price_label: '￥169 / 365天',
    description: '适合全年持续使用、长期沉淀资源库的用户。',
    features: ['包含季度会员全部权益', '年度精选资源合集', '优先体验站内新专题与活动'],
    recommended: false,
    price_amount: 169,
    duration_days: 365,
    daily_external_link_limit: 100,
  },
]

function normalizeMembershipPlanName(planName) {
  if (planName === '普通会员') {
    return '月度会员'
  }

  return planName
}

function buildFallbackMembership(profile = null) {
  const matchedPlan =
    fallbackMemberPlans.find((item) => item.name === normalizeMembershipPlanName(profile?.plan_name)) || null
  const isMember = Boolean(matchedPlan) || profile?.role === 'admin'

  return {
    is_member: isMember,
    access_scope: isMember ? 'premium' : 'free',
    plan_id: matchedPlan?.id || null,
    plan_name: profile?.role === 'admin' ? '管理员特权' : matchedPlan?.name || profile?.plan_name || '免费用户',
    badge_text: profile?.role === 'admin' ? 'ADMIN' : matchedPlan?.badge || '免费',
    price_label: matchedPlan?.price_label || '免费',
    price_amount: Number(matchedPlan?.price_amount || 0),
    duration_days: Number(matchedPlan?.duration_days || 0),
    daily_external_link_limit: Number(matchedPlan?.daily_external_link_limit || 0),
    expires_at: profile?.membership_expires_at || null,
    is_expired: false,
    summary: profile?.role === 'admin'
      ? '管理员默认拥有全部内容权限。'
      : matchedPlan
        ? `当前已开通${matchedPlan.name}，可查看会员专享内容与更新提醒。`
        : '当前为免费用户，可先浏览公开内容，按需开通会员。',
    features: matchedPlan?.features || ['浏览公开内容', '参与社区讨论', '随时开通会员升级内容权限'],
    cta_label: isMember ? '查看当前权益' : '立即开通会员',
  }
}

export function createFallbackMemberCenter(profile = null) {
  const membership = buildFallbackMembership(profile)

  return {
    profile: profile
      ? {
          ...profile,
          plan_name: membership.plan_name,
          access_scope: membership.access_scope,
          is_member: membership.is_member,
          member_badge: membership.badge_text,
          plan_id: membership.plan_id,
        }
      : {
          id: null,
          username: '',
          nickname: '游客',
          role: 'guest',
          avatar_url: '',
          plan_name: membership.plan_name,
          status: 'inactive',
          access_scope: membership.access_scope,
          is_member: membership.is_member,
          member_badge: membership.badge_text,
          plan_id: membership.plan_id,
        },
    membership,
    plans: fallbackMemberPlans,
    orders: [],
    purchasedArticles: [],
    premiumArticles: articles.filter((item) => item.is_premium).slice(0, 3),
    serviceHighlights: [
      '会员专享资源详情与专题推荐',
      '优先获取版本更新和精选合集提醒',
      '社区频道答疑与活动入口整合',
    ],
  }
}

export const fallbackHome = {
  site: {
    name: '曼波资源站',
    tagline: '三端互通 · 万款资源 · 即时获取',
    heroTitle: '发现你的下一个游戏世界',
    heroSubtitle:
      '三端互通游戏资源免费分享 · MOD合集 · 单机大作 · 实用工具 · 每日更新',
    heroBackgroundUrl:
      'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1600&q=80',
    heroKeywords: ['植物大战僵尸', '星穹铁道', '原神', '崩铁', '鸣潮', '绝区零'],
    quote:
      '已收录 168+ 资源 · 12 个分类栏目 · 每日更新 · 社群答疑',
    memberTitle: '成为会员',
    memberDescription: '解锁全部资源 · 优先获取更新 · 专属客服通道',
    playerTitle: '加入社群',
    playerDescription: 'QQ群/论坛实时交流，技术问答，资源互助。',
    countdownTitle: countdownInfo.countdownTitle,
    countdownTarget: countdownInfo.countdownTarget,
    communityCta: 'https://jijizizi.cn/',
    footerNote: '曼波资源站 — 三端游戏资源免费分享平台，每日更新，万款资源等你发现。',
  },
  stats: [
    { label: '站内资源', value: '168' },
    { label: '分类栏目', value: '12' },
    { label: '总下载量', value: '3.6W+' },
    { label: '讨论评论', value: '2.1k' },
  ],
  categories,
  categoriesFlat,
  announcements: [
    {
      id: 1,
      title: '此站内文件推荐使用 7z 解压',
      content: '下载后请优先使用 7z 解压工具，避免因压缩格式导致文件损坏。',
      type: 'info',
      is_active: true,
      created_at: '2026-04-17T14:00:00+08:00',
      updated_at: '2026-04-17T14:00:00+08:00',
    },
    {
      id: 2,
      title: '本站内文件下载视频教程',
      content: '首次使用可先查看教程，再根据分类进入对应资源页。',
      type: 'warning',
      is_active: true,
      created_at: '2026-04-18T14:00:00+08:00',
      updated_at: '2026-04-18T14:00:00+08:00',
    },
  ],
  communityChannels: [
    {
      id: 'tg-group',
      name: '交流群',
      subtitle: '可能会发布不一样的内容',
      accent: '#d07a22',
      members: '2.8k',
      avatar_url: 'https://jijizizi.cn/wp-content/uploads/2025/04/OIP-4.jpg',
      link_url: 'https://t.me/+RK3QyM9TxKs4MWI9',
    },
    {
      id: 'community-group',
      name: '交流社群',
      subtitle: '有任何问题都可在社群中交流',
      accent: '#4b83ff',
      members: '1.9k',
      avatar_url: 'https://jijizizi.cn/wp-content/uploads/2025/04/OIP-4.jpg',
      link_url: 'https://docs.qq.com/aio/DYVVVV3ZxSktRc2JW?p=WrhPJkUJaGzp88YMGtxN4L',
    },
    {
      id: 'docs',
      name: '同源文档',
      subtitle: '同根同源-血浓于水',
      accent: '#5cb08c',
      members: '1.5k',
      avatar_url: 'https://jijizizi.cn/wp-content/uploads/2025/04/OIP-4.jpg',
      link_url: 'https://docs.qq.com/aio/DYXBaZW1KU0pLeHR2',
    },
    {
      id: 'remote-help',
      name: '远程帮助',
      subtitle: '电脑使用出现问题可让我来瞅瞅',
      accent: '#8a65d9',
      members: '0.9k',
      avatar_url: 'https://jijizizi.cn/wp-content/uploads/2025/04/OIP-4.jpg',
      link_url: 'https://hsfaka.cn/shop/jijizi',
    },
  ],
  featured: articles.slice(0, 3),
  latest: articles,
  highlight: articles[0],
};

export const fallbackDiscover = {
  items: articles,
  categories,
  categoriesFlat,
};

export const fallbackCommunity = {
  channels: fallbackHome.communityChannels,
  highlights: [
    {
      title: '频道内容如何同步到首页？',
      summary: '适合将每周精选和最新修复记录拆分成两个数据源，再在首页做聚合展示。',
    },
    {
      title: '为什么资源站需要社区页？',
      summary: '因为除了资源本身，交流和答疑也能帮助你更快解决使用过程中的问题。',
    },
    {
      title: '挑选资源时优先关注哪些信息？',
      summary: '可以先看标题、摘要、分类、标签、更新时间和权益标识，再决定是否深入查看。',
    },
  ],
  guides: [
    '先阅读站点公告与精选内容，再决定要进入的分类频道',
    '遇到版本兼容问题时，优先查看更新日志和工具答疑频道',
    '如果需要长期收藏，建议把会员内容和免费内容分开展示',
  ],
};

export const fallbackForumCategories = [
  {
    id: 1,
    name: '数码论坛',
    slug: 'digital-forum',
    description: '讨论手机、电脑、平板、外设与数码选购经验。',
    icon: '数',
    sort_order: 1,
    thread_count: 1,
    post_count: 2,
  },
  {
    id: 2,
    name: '影音论坛',
    slug: 'media-forum',
    description: '分享电影、剧集、音乐、播放器和观影设备相关话题。',
    icon: '影',
    sort_order: 2,
    thread_count: 1,
    post_count: 1,
  },
  {
    id: 3,
    name: 'AI 创作',
    slug: 'ai-creator',
    description: '交流 AI 工具、提示词、工作流和创作案例。',
    icon: 'AI',
    sort_order: 3,
    thread_count: 1,
    post_count: 1,
  },
]

export const fallbackForumThreads = [
  {
    id: 1,
    category_id: 1,
    category_name: '数码论坛',
    category_slug: 'digital-forum',
    author_nickname: '演示会员',
    author_avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=member',
    title: '2026 年轻薄本怎么选更均衡？',
    content: '最近想换一台通勤用的轻薄本，预算控制在 6000 到 8000，主要看重续航、屏幕和散热，大家有推荐的方向吗？',
    is_pinned: 1,
    is_locked: 0,
    view_count: 186,
    reply_count: 2,
    like_count: 8,
    created_at: '2026-04-18T10:00:00+08:00',
    last_reply_at: '2026-04-21T18:00:00+08:00',
  },
  {
    id: 2,
    category_id: 2,
    category_name: '影音论坛',
    category_slug: 'media-forum',
    author_nickname: '站点管理员',
    author_avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=admin',
    title: '家庭影音角落怎么搭更有沉浸感？',
    content: '客厅空间不大，想做一个轻量级的影音角落，投影、回音壁和幕布应该优先升级哪一个？欢迎分享实际踩坑经验。',
    is_pinned: 0,
    is_locked: 0,
    view_count: 92,
    reply_count: 1,
    like_count: 4,
    created_at: '2026-04-19T12:30:00+08:00',
    last_reply_at: '2026-04-22T09:40:00+08:00',
  },
  {
    id: 3,
    category_id: 3,
    category_name: 'AI 创作',
    category_slug: 'ai-creator',
    author_nickname: 'Mio',
    author_avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=mio',
    title: '最近常用的 AI 提示词整理方式',
    content: '我现在把常用提示词按“写作、图像、代码、办公”分文件夹归档，你们会怎么管理自己的提示词和工作流模板？',
    is_pinned: 0,
    is_locked: 0,
    view_count: 134,
    reply_count: 1,
    like_count: 6,
    created_at: '2026-04-20T08:45:00+08:00',
    last_reply_at: '2026-04-22T16:20:00+08:00',
  },
]

export function getFallbackForumThread(id) {
  const thread = fallbackForumThreads.find((item) => String(item.id) === String(id)) || null

  if (!thread) {
    return null
  }

  const postsByThreadId = {
    1: [
      {
        id: 1,
        thread_id: 1,
        author_nickname: '站点管理员',
        author_avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=admin',
        content: '如果更看重续航和便携，建议先锁定 14 英寸段位，再看接口和屏幕素质，很多机型的短板都在散热噪音。',
        created_at: '2026-04-20T11:00:00+08:00',
      },
      {
        id: 2,
        thread_id: 1,
        author_nickname: 'Mio',
        author_avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=mio',
        content: '预算 8000 左右可以多看看高分高刷屏的版本，出差办公体验会明显好不少。',
        created_at: '2026-04-21T18:00:00+08:00',
      },
    ],
    2: [
      {
        id: 3,
        thread_id: 2,
        author_nickname: '演示会员',
        author_avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=member',
        content: '小客厅建议先把声音补上，回音壁的提升往往比先升级投影更直接。',
        created_at: '2026-04-22T09:40:00+08:00',
      },
    ],
    3: [
      {
        id: 4,
        thread_id: 3,
        author_nickname: '站点管理员',
        author_avatar: 'https://api.dicebear.com/9.x/thumbs/svg?seed=admin',
        content: '我会再加一层“场景标签”，比如拆成选题、润色、总结、翻译，后续复用会更快。',
        created_at: '2026-04-22T16:20:00+08:00',
      },
    ],
  }

  return {
    thread,
    posts: postsByThreadId[thread.id] || [],
  }
}

export function getFallbackArticle(slug) {
  const article = articles.find((item) => item.slug === slug) || articles[0];
  return {
    article,
    related: articles.filter((item) => item.slug !== article.slug).slice(0, 3),
  };
}
