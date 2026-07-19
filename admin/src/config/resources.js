export const resourceConfigs = {
  articles: {
    title: '文章管理',
    description: '维护文章内容、标签、会员属性和外链访问策略。',
    endpoint: 'articles',
    createText: '新增文章',
    useTabs: true,
    tabs: [
      { name: 'basic', label: '基本信息' },
      { name: 'content', label: '正文内容' },
      { name: 'settings', label: '属性设置' },
      { name: 'external', label: '外链设置' },
    ],
    columns: [
      { prop: 'title', label: '标题', minWidth: 180 },
      { prop: 'category_name', label: '分类', minWidth: 100 },
      { prop: 'tags', label: '标签', minWidth: 140, type: 'tags' },
      { prop: 'price_label', label: '价格标签', minWidth: 80 },
      { prop: 'external_access_mode', label: '外链权限', minWidth: 90, type: 'status' },
      { prop: 'external_purchase_price', label: '购买金额', minWidth: 80 },
      { prop: 'required_plan_name', label: '会员等级', minWidth: 100 },
      { prop: 'status', label: '状态', width: 80, type: 'status' },
    ],
    fields: [
      { prop: 'title', label: '标题', component: 'input', required: true, tab: 'basic' },
      { prop: 'slug', label: 'Slug', component: 'input', tab: 'basic', placeholder: '自动生成或手动填写' },
      { prop: 'category_id', label: '分类', component: 'select', optionsKey: 'categories', required: true, tab: 'basic' },
      { prop: 'tags', label: '标签', component: 'input', placeholder: '用逗号分隔', tab: 'basic' },
      {
        prop: 'status',
        label: '状态',
        component: 'select',
        options: [
          { label: '已发布', value: 'published' },
          { label: '草稿', value: 'draft' },
        ],
        tab: 'basic',
      },
      { prop: 'published_at', label: '发布时间', component: 'datetime', placeholder: '选择发布时间', tab: 'basic' },
      { prop: 'excerpt', label: '摘要', component: 'textarea', full: true, rows: 3, tab: 'content' },
      { prop: 'content', label: '正文', component: 'richtext', full: true, tab: 'content' },
      { prop: 'cover_url', label: '封面图片', component: 'image-upload', full: true, tab: 'settings' },
      { prop: 'price_label', label: '价格标签', component: 'input', tab: 'settings' },
      { prop: 'is_featured', label: '精选内容', component: 'switch', tab: 'settings' },
      { prop: 'is_premium', label: '会员内容', component: 'switch', tab: 'settings' },
      {
        prop: 'article_detail_qq_group_link',
        label: '文章详情 QQ 群链接',
        component: 'input',
        full: true,
        placeholder: '例如：https://qm.qq.com/q/xxxxx',
        tab: 'settings',
      },
      {
        prop: 'external_link',
        label: '外链（网盘链接）',
        component: 'input',
        full: true,
        placeholder: 'https://example.com/share/xxx',
        tab: 'external',
      },
      {
        prop: 'external_access_mode',
        label: '外链访问策略',
        component: 'select',
        options: [
          { label: '所有人可查看', value: 'public' },
          { label: '付费购买后可查看', value: 'paid' },
          { label: '会员可查看', value: 'membership' },
        ],
        tab: 'external',
      },
      {
        prop: 'external_purchase_price',
        label: '外链购买金额（元）',
        component: 'number',
        min: 0,
        step: 0.01,
        placeholder: '如 9.9',
        visibleWhen: (formState) => formState.external_access_mode === 'paid',
        required: (formState) => Boolean(formState.external_link) && formState.external_access_mode === 'paid',
        tab: 'external',
      },
      {
        prop: 'required_plan_id',
        label: '可查看的最低会员等级',
        component: 'select',
        optionsKey: 'membershipPlans',
        visibleWhen: (formState) => formState.external_access_mode === 'membership',
        required: (formState) => Boolean(formState.external_link) && formState.external_access_mode === 'membership',
        tab: 'external',
      },
    ],
    createDefaults: () => ({
      title: '',
      slug: '',
      excerpt: '',
      content: '<p>请补充内容说明。</p>',
      cover_url: '',
      category_id: '',
      tags: '',
      price_label: '免费',
      status: 'published',
      published_at: '',
      is_featured: false,
      is_premium: false,
      article_detail_qq_group_link: '',
      external_link: '',
      external_access_mode: 'public',
      external_purchase_price: 0,
      required_plan_id: '',
    }),
    validate: (formState) => {
      if (!String(formState.title || '').trim()) {
        return '请输入文章标题'
      }

      if (!formState.category_id) {
        return '请选择文章分类'
      }

      const externalLink = String(formState.external_link || '').trim()

      if (!externalLink) {
        return ''
      }

      if (formState.external_access_mode === 'paid' && Number(formState.external_purchase_price || 0) <= 0) {
        return '付费购买模式必须设置大于 0 的购买金额'
      }

      if (formState.external_access_mode === 'membership' && !String(formState.required_plan_id || '').trim()) {
        return '会员可查看模式必须指定会员等级'
      }

      return ''
    },
  },
  categories: {
    title: '分类管理',
    description: '维护首页频道、分类描述、标识色和排序。',
    endpoint: 'categories',
    createText: '新增分类',
    columns: [
      { prop: 'name', label: '名称', minWidth: 150 },
      { prop: 'slug', label: 'Slug', minWidth: 120 },
      { prop: 'accent_color', label: '主色', minWidth: 90, type: 'color' },
      { prop: 'article_count', label: '资源数', width: 70 },
    ],
    fields: [
      { prop: 'name', label: '名称', component: 'input', required: true },
      { prop: 'slug', label: 'Slug', component: 'input' },
      { prop: 'description', label: '描述', component: 'textarea', full: true, rows: 4 },
      { prop: 'accent_color', label: '主色', component: 'input' },
      { prop: 'icon_text', label: '图标文案', component: 'input' },
      { prop: 'sort_order', label: '排序值', component: 'number' },
    ],
    createDefaults: () => ({
      name: '',
      slug: '',
      description: '',
      accent_color: '#6377ff',
      icon_text: '',
      sort_order: 0,
    }),
  },
  announcements: {
    title: '公告管理',
    description: '维护首页公告和站内提醒内容。',
    endpoint: 'announcements',
    createText: '新增公告',
    columns: [
      { prop: 'title', label: '标题', minWidth: 180 },
      { prop: 'type', label: '类型', width: 80, type: 'status' },
      { prop: 'is_active', label: '启用', width: 70, type: 'boolean' },
      { prop: 'sort_order', label: '排序', width: 70 },
    ],
    fields: [
      { prop: 'title', label: '标题', component: 'input', required: true },
      { prop: 'content', label: '内容', component: 'textarea', full: true, rows: 5 },
      {
        prop: 'type',
        label: '类型',
        component: 'select',
        options: [
          { label: 'info', value: 'info' },
          { label: 'warning', value: 'warning' },
          { label: 'success', value: 'success' },
        ],
      },
      { prop: 'sort_order', label: '排序值', component: 'number' },
      { prop: 'is_active', label: '是否启用', component: 'switch' },
    ],
    createDefaults: () => ({
      title: '',
      content: '',
      type: 'info',
      sort_order: 0,
      is_active: true,
    }),
  },
  forumCategories: {
    title: '论坛分类',
    description: '管理论坛板块分类。',
    endpoint: 'forum-categories',
    createText: '新增分类',
    columns: [
      { prop: 'name', label: '分类名称', minWidth: 150 },
      { prop: 'slug', label: 'Slug', minWidth: 120 },
      { prop: 'thread_count', label: '帖子数', width: 80 },
      { prop: 'post_count', label: '回复数', width: 80 },
      { prop: 'sort_order', label: '排序', width: 70 },
    ],
    fields: [
      { prop: 'name', label: '分类名称', component: 'input', required: true },
      { prop: 'slug', label: 'Slug', component: 'input', placeholder: '自动生成或手动填写' },
      { prop: 'description', label: '描述', component: 'textarea', full: true, rows: 3 },
      { prop: 'icon', label: '图标（Emoji）', component: 'input', placeholder: '例如：💬' },
      { prop: 'sort_order', label: '排序值', component: 'number' },
    ],
    createDefaults: () => ({
      name: '',
      slug: '',
      description: '',
      icon: '💬',
      sort_order: 0,
    }),
  },
  forumThreads: {
    title: '论坛帖子',
    description: '审核用户发布的帖子，处理违规内容、置顶和锁定回复。',
    endpoint: 'forum-threads',
    createText: '新增帖子',
    disableCreate: true,
    columns: [
      { prop: 'title', label: '标题', minWidth: 200 },
      { prop: 'category_name', label: '分类', minWidth: 100 },
      { prop: 'author_nickname', label: '作者', minWidth: 100 },
      { prop: 'content', label: '内容', minWidth: 180 },
      { prop: 'reply_count', label: '回复', width: 70 },
      { prop: 'like_count', label: '点赞', width: 70 },
      { prop: 'view_count', label: '浏览', width: 70 },
      { prop: 'is_pinned', label: '置顶', width: 70, type: 'boolean' },
      { prop: 'is_locked', label: '锁定', width: 70, type: 'boolean' },
      { prop: 'status', label: '状态', width: 90, type: 'status' },
    ],
    fields: [
      { prop: 'title', label: '标题', component: 'input', required: true },
      { prop: 'category_id', label: '分类', component: 'select', optionsKey: 'forumCategories', required: true },
      { prop: 'content', label: '内容', component: 'textarea', full: true, rows: 8, required: true },
      {
        prop: 'status',
        label: '状态',
        component: 'select',
        options: [
          { label: '已发布', value: 'published' },
          { label: '待审核', value: 'pending' },
          { label: '已隐藏', value: 'hidden' },
          { label: '已拒绝', value: 'rejected' },
        ],
      },
      { prop: 'is_pinned', label: '置顶', component: 'switch' },
      { prop: 'is_locked', label: '锁定回复', component: 'switch' },
    ],
    createDefaults: () => ({
      title: '',
      category_id: '',
      content: '',
      status: 'pending',
      is_pinned: false,
      is_locked: false,
    }),
    validate: (formState) => {
      if (!String(formState.title || '').trim()) {
        return '请输入帖子标题'
      }

      if (!formState.category_id) {
        return '请选择论坛分类'
      }

      if (!String(formState.content || '').trim()) {
        return '请输入帖子内容'
      }

      return ''
    },
  },
  forumPosts: {
    title: '帖子评论',
    description: '查看和管理帖子下的评论回复，支持审核、下架和删除。',
    endpoint: 'forum-posts',
    createText: '新增评论',
    disableCreate: true,
    columns: [
      { prop: 'thread_title', label: '所属帖子', minWidth: 180 },
      { prop: 'author_nickname', label: '评论用户', minWidth: 100 },
      { prop: 'content', label: '评论内容', minWidth: 240 },
      { prop: 'like_count', label: '点赞', width: 70 },
      { prop: 'status', label: '状态', width: 90, type: 'status' },
      { prop: 'created_at', label: '评论时间', minWidth: 160 },
    ],
    fields: [
      { prop: 'thread_title', label: '所属帖子', component: 'input', disabled: true },
      { prop: 'author_nickname', label: '评论用户', component: 'input', disabled: true },
      { prop: 'content', label: '评论内容', component: 'textarea', full: true, rows: 8, required: true },
      {
        prop: 'status',
        label: '状态',
        component: 'select',
        options: [
          { label: '已发布', value: 'published' },
          { label: '待审核', value: 'pending' },
          { label: '已隐藏', value: 'hidden' },
          { label: '已拒绝', value: 'rejected' },
        ],
      },
    ],
    createDefaults: () => ({
      thread_title: '',
      author_nickname: '',
      content: '',
      status: 'published',
    }),
    validate: (formState) => {
      if (!String(formState.content || '').trim()) {
        return '请输入评论内容'
      }

      return ''
    },
  },
}
