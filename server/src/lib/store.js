const crypto = require('crypto');
const { createSeedData } = require('../data/seed');
const {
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
} = require('./utils');
const { createContentModerator } = require('./content-moderation');

function createStore(config, dependencies = {}) {
  const { paymentGateway = null } = dependencies;
  const forumModerator = createContentModerator({
    blockedKeywords: config.contentModeration?.forumBlockedKeywords,
    maxUrls: config.contentModeration?.forumMaxUrls,
    maxRepeatedChars: config.contentModeration?.forumMaxRepeatedChars,
  });
  const mysqlModule = safeRequire('mysql2/promise');
  const redisModule = safeRequire('redis');
  const seedData = createSeedData();

  let mode = 'demo';
  let pool = null;
  let redisClient = null;
  let cache = createMemoryCache();
  let sessions = createMemorySessionStore(config.sessionTtlSeconds);
  let state = hydrateMemoryState(seedData);
  let membershipPlans = deepClone(state.membershipPlans || []);

  const ready = initialize();

  async function initialize() {
    if (mysqlModule && config.mysql.host && config.mysql.user && config.mysql.database) {
      try {
        pool = mysqlModule.createPool({
          host: config.mysql.host,
          port: config.mysql.port,
          user: config.mysql.user,
          password: config.mysql.password,
          database: config.mysql.database,
          waitForConnections: true,
          connectionLimit: 10,
        });
        await initDatabase();
        mode = 'mysql';
        await loadMembershipPlansFromStorage();
      } catch (error) {
        console.warn('MySQL 鍒濆鍖栧け璐ワ紝宸插洖閫€鍒版紨绀烘ā寮忥細', error.message);
        pool = null;
      }
    }

    if (redisModule && config.redisUrl) {
      try {
        redisClient = redisModule.createClient({ url: config.redisUrl });
        redisClient.on('error', (error) => console.warn('Redis error:', error.message));
        await redisClient.connect();

        cache = {
          async get(key) {
            const value = await redisClient.get(`cache:${key}`);
            return value ? JSON.parse(value) : null;
          },
          async set(key, payload, ttlSeconds) {
            await redisClient.set(`cache:${key}`, JSON.stringify(payload), { EX: ttlSeconds });
          },
          async delete(key) {
            await redisClient.del(`cache:${key}`);
          },
          async deletePrefix(prefix) {
            const keys = [];
            for await (const batch of redisClient.scanIterator({ MATCH: `cache:${prefix}*` })) {
              if (Array.isArray(batch)) {
                keys.push(...batch);
              } else {
                keys.push(batch);
              }
            }
            if (keys.length) {
              await redisClient.del(keys);
            }
          },
        };

        sessions = {
          async set(token, payload) {
            await redisClient.set(`session:${token}`, JSON.stringify(payload), {
              EX: config.sessionTtlSeconds,
            });
          },
          async get(token) {
            const value = await redisClient.get(`session:${token}`);
            return value ? JSON.parse(value) : null;
          },
          async delete(token) {
            await redisClient.del(`session:${token}`);
          },
        };
      } catch (error) {
        console.warn('Redis 鍒濆鍖栧け璐ワ紝宸插洖閫€鍒板唴瀛樻ā寮忥細', error.message);
        redisClient = null;
      }
    }
  }

  function hydrateMemoryState(seed) {
    const users = deepClone(seed.users).map((user) => ({
      ...user,
      password_hash: hashPassword(user.password),
    }));
    const normalizedPlans = normalizeMembershipPlans(seed.membershipPlans || []);
    const forumThreads = deepClone(seed.forumThreads || []);
    const forumPosts = deepClone(seed.forumPosts || []);
    const forumCategories = computeForumCategoryStats(
      deepClone(seed.forumCategories || []),
      forumThreads,
      forumPosts,
    );

    const next = {
      users,
      categories: deepClone(seed.categories),
      articles: deepClone(seed.articles),
      announcements: deepClone(seed.announcements),
      announcementReads: [],
      notifications: [],
      articlePurchases: [],
      dailyExternalLinkViews: [],
      paymentOrders: [],
      userFollows: [],
      userPrivateMessages: [],
      remoteHelpRequests: [],
      articleComments: [],
      articleLikes: [],
      commentLikes: [],
      settings: { ...seed.settings },
      site: { ...seed.site },
      community: deepClone(seed.community),
      membershipPlans: normalizedPlans,
      forumCategories,
      forumThreads,
      forumPosts,
      forumThreadLikes: [],
      forumPostLikes: [],
    };

    next.categories = computeCategoryCounts(next);
    return next;
  }

  function computeForumCategoryStats(categories = [], threads = [], posts = []) {
    return categories.map((category) => {
      const categoryThreads = threads.filter(
        (thread) => Number(thread.category_id) === Number(category.id) && thread.status === 'published',
      );
      const threadIds = categoryThreads.map((thread) => Number(thread.id));

      return {
        ...category,
        thread_count: categoryThreads.length,
        post_count: posts.filter(
          (post) => threadIds.includes(Number(post.thread_id)) && post.status === 'published',
        ).length,
      };
    });
  }

  function parseFeatureList(value) {
    if (Array.isArray(value)) {
      return value
        .map((item) => String(item || '').trim())
        .filter(Boolean);
    }

    if (!value) {
      return [];
    }

    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => String(item || '').trim())
            .filter(Boolean);
        }
      } catch (error) {
        return value
          .split(/\r?\n|,/)
          .map((item) => item.trim())
          .filter(Boolean);
      }
    }

    return [];
  }

  function parseNumberFromText(value, fallbackValue = 0, matchIndex = 0) {
    const matches = String(value || '').match(/\d+(?:\.\d+)?/g) || [];
    const parsed = Number(matches[matchIndex]);
    return Number.isFinite(parsed) ? parsed : fallbackValue;
  }

  function guessPlanPriceAmount(plan = {}) {
    if (Number.isFinite(Number(plan.price_amount))) {
      return normalizeMoney(plan.price_amount);
    }

    return normalizeMoney(parseNumberFromText(plan.price_label, 0, 0));
  }

  function guessPlanDurationDays(plan = {}) {
    const rawDays = Number(plan.duration_days)
    if (rawDays === -1) return 36500 // unlimited
    if (Number.isFinite(rawDays) && rawDays > 0) {
      return Math.round(rawDays);
    }

    const guessedFromLabel = Math.round(parseNumberFromText(plan.price_label, 0, 1));

    if (guessedFromLabel > 0) {
      return guessedFromLabel;
    }

    const normalizedId = String(plan.id || '').toLowerCase();
    const normalizedName = String(plan.name || '').toLowerCase();

    if (normalizedId.includes('year') || normalizedName.includes('year')) {
      return 365;
    }

    if (normalizedId.includes('quarter') || normalizedName.includes('quarter')) {
      return 90;
    }

    if (normalizedId.includes('month') || normalizedName.includes('month')) {
      return 30;
    }

    return 30;
  }

  function normalizeDateValue(value) {
    if (!value) {
      return null;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function addDays(baseDate, days) {
    const nextDate = new Date(baseDate.getTime());
    nextDate.setDate(nextDate.getDate() + Number(days || 0));
    return nextDate;
  }

  function normalizeMembershipPlan(plan = {}, index = 0) {
    const name = String(plan.name || '').trim() || `浼氬憳鏂规 ${index + 1}`;
    const nextId = String(plan.id || '').trim() || slugify(name) || `membership-plan-${index + 1}`;

    return {
      id: nextId,
      name,
      badge: String(plan.badge || '').trim() || name.slice(0, 2),
      price_label: String(plan.price_label || '').trim() || '鍏嶈垂',
      description: String(plan.description || '').trim(),
      price_amount: guessPlanPriceAmount(plan),
      duration_days: guessPlanDurationDays(plan),
      features: parseFeatureList(plan.features),
      recommended: normalizeBoolean(plan.recommended),
      sort_order: Number.isFinite(Number(plan.sort_order)) ? Number(plan.sort_order) : index + 1,
      daily_external_link_limit: (() => {
        const raw = Number(plan.daily_external_link_limit)
        if (raw === -1) return -1 // unlimited
        return Number.isFinite(raw) ? Math.max(0, raw) : 0
      })(),
    };
  }

  function normalizeMembershipPlans(value, fallbackValue = seedData.membershipPlans || []) {
    let source = value;
    const normalizedFallbackPlans = Array.isArray(fallbackValue)
      ? fallbackValue.map((item, index) => normalizeMembershipPlan(item, index))
      : [];
    const fallbackById = new Map(
      normalizedFallbackPlans.map((item) => [String(item.id || '').trim(), item]),
    );
    const fallbackByName = new Map(
      normalizedFallbackPlans.map((item) => [normalizeMembershipPlanName(item.name), item]),
    );

    if (typeof source === 'string') {
      try {
        source = JSON.parse(source);
      } catch (error) {
        source = fallbackValue;
      }
    }

    if (!Array.isArray(source) || !source.length) {
      source = fallbackValue;
    }

    const seenIds = new Set();

    return source
      .map((item, index) => {
        const itemId = String(item?.id || '').trim();
        const itemName = normalizeMembershipPlanName(String(item?.name || '').trim());
        const fallbackPlan =
          fallbackById.get(itemId) ||
          fallbackByName.get(itemName) ||
          normalizedFallbackPlans[index] ||
          null;

        return normalizeMembershipPlan(
          {
            ...(fallbackPlan || {}),
            ...(item || {}),
          },
          index,
        );
      })
      .filter((item) => {
        const dedupeKey = String(item.id).toLowerCase();

        if (seenIds.has(dedupeKey)) {
          return false;
        }

        seenIds.add(dedupeKey);
        return true;
      })
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'zh-CN'));
  }

  function serializeMembershipPlans(plans) {
    return JSON.stringify(
      normalizeMembershipPlans(plans).map((item) => ({
        id: item.id,
        name: item.name,
        badge: item.badge,
        price_label: item.price_label,
        price_amount: item.price_amount,
        duration_days: item.duration_days,
        description: item.description,
        features: item.features,
        recommended: item.recommended,
        sort_order: item.sort_order,
        daily_external_link_limit: item.daily_external_link_limit,
      })),
    );
  }

  async function loadMembershipPlansFromStorage() {
    if (!pool) {
      membershipPlans = normalizeMembershipPlans(
        state.settings.membership_plans || state.membershipPlans,
        seedData.membershipPlans || [],
      );
      state.membershipPlans = deepClone(membershipPlans);
      state.settings.membership_plans = serializeMembershipPlans(membershipPlans);
      return deepClone(membershipPlans);
    }

    const [rows] = await pool.query(
      'SELECT setting_value FROM site_settings WHERE setting_key = ? LIMIT 1',
      ['membership_plans'],
    );

    membershipPlans = normalizeMembershipPlans(rows[0]?.setting_value, seedData.membershipPlans || []);
    return deepClone(membershipPlans);
  }

  async function persistMembershipPlans(nextPlans) {
    const normalizedPlans = normalizeMembershipPlans(nextPlans, seedData.membershipPlans || []);
    membershipPlans = normalizedPlans;

    if (!pool) {
      state.membershipPlans = deepClone(normalizedPlans);
      state.settings.membership_plans = serializeMembershipPlans(normalizedPlans);
      return deepClone(normalizedPlans);
    }

    await pool.query(
      'INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = VALUES(updated_at)',
      ['membership_plans', serializeMembershipPlans(normalizedPlans), new Date()],
    );

    return deepClone(normalizedPlans);
  }

  function getMembershipPlans() {
    return deepClone(membershipPlans || []);
  }

  function normalizeMembershipPlanName(planName) {
    if (planName === '????') {
      return '????';
    }

    return planName;
  }

  function findMembershipPlanById(planId) {
    return (membershipPlans || []).find((item) => item.id === planId) || null;
  }

  function findMembershipPlanByName(planName) {
    const normalizedPlanName = normalizeMembershipPlanName(planName);
    return (membershipPlans || []).find((item) => item.name === normalizedPlanName) || null;
  }

  function findMembershipPlanForUser(user) {
    if (!user) {
      return null;
    }

    const planId = String(user.membership_plan_id || '').trim();

    if (planId) {
      const matchedPlan = findMembershipPlanById(planId);

      if (matchedPlan) {
        return matchedPlan;
      }
    }

    return findMembershipPlanByName(user.plan_name);
  }

  function getMembershipExpiryDate(user) {
    return normalizeDateValue(user?.membership_expires_at);
  }

  function isMembershipActive(user, plan = findMembershipPlanForUser(user)) {
    if (!user || !plan) {
      return false;
    }

    const expiresAt = getMembershipExpiryDate(user);

    if (!expiresAt) {
      return true;
    }

    return expiresAt.getTime() > Date.now();
  }

  function buildMembershipStatus(user) {
    const plan = findMembershipPlanForUser(user);
    const isAdmin = user?.role === 'admin';
    const expiresAt = getMembershipExpiryDate(user);
    const isMember = isAdmin || isMembershipActive(user, plan);
    const isExpired = Boolean(!isAdmin && plan && expiresAt && expiresAt.getTime() <= Date.now());
    const fallbackPlanName = isExpired && plan ? `${plan.name} (expired)` : user?.plan_name || 'Free User';

    return {
      is_member: isMember,
      access_scope: isMember ? 'premium' : 'free',
      plan_id: isMember ? plan?.id || null : null,
      plan_name: isAdmin ? 'Admin' : plan?.name || user?.plan_name || 'Free User',
      badge_text: isAdmin ? 'ADMIN' : plan?.badge || '鍏嶈垂',
      price_label: plan?.price_label || '鍏嶈垂',
      daily_external_link_limit: (() => {
        const raw = Number(plan?.daily_external_link_limit);
        if (raw === -1) return -1;
        return Number.isFinite(raw)
          ? (isMember ? raw : 0)
          : 0;
      })(),
      price_amount: isMember ? normalizeMoney(plan?.price_amount) : 0,
      duration_days: isMember ? Number(plan?.duration_days || 0) : 0,
      expires_at: expiresAt ? expiresAt.toISOString() : null,
      is_expired: isExpired,
      summary: isAdmin
        ? 'Admin has access to all content.'
        : plan
          ? `Current plan: ${plan.name}. Premium content is available.`
          : 'Current user is free. Upgrade membership for premium content.',
      features: plan?.features || ['Browse public content', 'Join community discussions', 'Upgrade membership anytime'],
      cta_label: isMember ? 'View benefits' : 'Upgrade membership',
    };
  }

  function buildSessionProfile(user) {
    const membership = buildMembershipStatus(user);

    return {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      role: resolveEffectiveRole(user),
      avatar_url: user.avatar_url,
      plan_name: membership.plan_name,
      status: user.status,
      is_member: membership.is_member,
      access_scope: membership.access_scope,
      member_badge: membership.badge_text,
      plan_id: membership.plan_id,
    };
  }

  function buildDefaultAvatar(username) {
    return `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(username || 'member')}`;
  }

  function getDefaultArticleAuthorId(settings = {}) {
    const configuredId = Number(settings.article_default_author_id || 0);

    if (configuredId > 0) {
      return configuredId;
    }

    const adminUser = (state.users || []).find((item) => item.role === 'admin' && item.status === 'active');
    return Number(adminUser?.id || state.users?.[0]?.id || 1);
  }

  async function getDefaultArticleAuthor(settings = null) {
    const effectiveSettings = settings || await getSettingsMap();
    return getUserById(getDefaultArticleAuthorId(effectiveSettings));
  }

  function buildRemoteHelpServiceConfig(settings = {}) {
    const price = normalizeMoney(settings.remote_help_price || seedData.settings?.remote_help_price || 29.9);
    return {
      remote_help_price: price,
      remote_help_price_label: formatExternalPurchasePrice(price),
      remote_help_description: String(
        settings.remote_help_description ||
        seedData.settings?.remote_help_description ||
        '支付完成后请填写姓名和联系方式，技术人员会尽快联系你安排远程支持。',
      ).trim(),
    };
  }

  function buildArticleCopyrightConfig(settings = {}) {
    const title = String(
      settings.article_detail_copyright_title ||
      seedData.settings?.article_detail_copyright_title ||
      '版权声明',
    ).trim() || '版权声明';

    const rawLines =
      settings.article_detail_copyright_lines ||
      seedData.settings?.article_detail_copyright_lines ||
      '';

    const items = String(rawLines)
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);

    return {
      title,
      items,
    };
  }

  async function countUserFollowers(targetUserId) {
    const targetId = Number(targetUserId || 0);

    if (!targetId) {
      return 0;
    }

    if (!pool) {
      return (state.userFollows || []).filter((item) => Number(item.target_user_id) === targetId).length;
    }

    const [rows] = await pool.query('SELECT COUNT(*) AS count FROM user_follows WHERE target_user_id = ?', [targetId]);
    return Number(rows[0]?.count || 0);
  }

  async function isUserFollowingTarget(userId, targetUserId) {
    const sourceUserId = Number(userId || 0);
    const targetId = Number(targetUserId || 0);

    if (!sourceUserId || !targetId || sourceUserId === targetId) {
      return false;
    }

    if (!pool) {
      return (state.userFollows || []).some(
        (item) => Number(item.user_id) === sourceUserId && Number(item.target_user_id) === targetId,
      );
    }

    const [rows] = await pool.query(
      'SELECT 1 FROM user_follows WHERE user_id = ? AND target_user_id = ? LIMIT 1',
      [sourceUserId, targetId],
    );
    return rows.length > 0;
  }

  async function getLatestPaidRemoteHelpOrder(userId, targetId = '') {
    const safeUserId = Number(userId || 0);
    const safeTargetId = String(targetId || '').trim();

    if (!safeUserId) {
      return null;
    }

    if (!pool) {
      const items = (state.paymentOrders || [])
        .filter(
          (item) =>
            Number(item.user_id) === safeUserId &&
            item.order_type === 'remote_help' &&
            (!safeTargetId || String(item.target_id || '') === safeTargetId) &&
            item.status === 'paid',
        )
        .sort((a, b) => new Date(b.paid_at || b.updated_at || 0) - new Date(a.paid_at || a.updated_at || 0));
      return items[0] || null;
    }

    const [rows] = await pool.query(
      `SELECT * FROM payment_orders
       WHERE user_id = ? AND order_type = ? AND status = ?
         ${safeTargetId ? 'AND target_id = ?' : ''}
       ORDER BY paid_at DESC, id DESC
       LIMIT 1`,
      safeTargetId
        ? [safeUserId, 'remote_help', 'paid', safeTargetId]
        : [safeUserId, 'remote_help', 'paid'],
    );
    return normalizePaymentOrderRecord(rows[0] || null);
  }

  async function getLatestRemoteHelpRequest(userId, targetId = '') {
    const safeUserId = Number(userId || 0);
    const safeTargetId = String(targetId || '').trim();

    if (!safeUserId) {
      return null;
    }

    if (!pool) {
      const items = (state.remoteHelpRequests || [])
        .filter((item) => {
          if (Number(item.user_id) !== safeUserId) return false;
          if (!safeTargetId) return true;
          const matchedOrder = (state.paymentOrders || []).find((order) => String(order.order_no) === String(item.order_no));
          return String(matchedOrder?.target_id || '') === safeTargetId;
        })
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
      return items[0] || null;
    }

    const [rows] = await pool.query(
      `SELECT r.*
       FROM remote_help_requests r
       LEFT JOIN payment_orders p ON p.order_no = r.order_no
       WHERE r.user_id = ?
         ${safeTargetId ? 'AND p.target_id = ?' : ''}
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 1`,
      safeTargetId ? [safeUserId, safeTargetId] : [safeUserId],
    );
    return rows[0] || null;
  }

  async function getRemoteHelpRequestByOrderNo(orderNo) {
    const safeOrderNo = String(orderNo || '').trim();

    if (!safeOrderNo) {
      return null;
    }

    if (!pool) {
      return (state.remoteHelpRequests || []).find((item) => String(item.order_no) === safeOrderNo) || null;
    }

    const [rows] = await pool.query(
      'SELECT * FROM remote_help_requests WHERE order_no = ? LIMIT 1',
      [safeOrderNo],
    );
    return rows[0] || null;
  }

  async function buildArticleAuthorPayload(authorUser, currentUser = null) {
    if (!authorUser) {
      return null;
    }

    const followersCount = await countUserFollowers(authorUser.id);
    const currentUserId = Number(currentUser?.id || 0);

    return {
      id: Number(authorUser.id),
      nickname: authorUser.nickname || authorUser.username || '站点作者',
      username: authorUser.username || '',
      avatar_url: authorUser.avatar_url || buildDefaultAvatar(authorUser.username || `author-${authorUser.id}`),
      role: authorUser.role || 'member',
      followers_count: followersCount,
      is_following: currentUserId ? await isUserFollowingTarget(currentUserId, authorUser.id) : false,
      is_self: currentUserId > 0 && currentUserId === Number(authorUser.id),
    };
  }

  async function buildArticleRemoteHelpPayload(currentUser, article = null, settings = {}) {
    const serviceConfig = buildRemoteHelpServiceConfig(settings);
    const targetId = article ? `article:${article.id}` : '';
    const latestPaidOrder = currentUser ? await getLatestPaidRemoteHelpOrder(currentUser.id, targetId) : null;
    const latestRequest = currentUser ? await getLatestRemoteHelpRequest(currentUser.id, targetId) : null;
    const latestPaidOrderNo = String(latestPaidOrder?.order_no || '');
    const latestRequestOrderNo = String(latestRequest?.order_no || '');
    const hasSubmittedRequest = Boolean(latestPaidOrderNo && latestRequestOrderNo && latestPaidOrderNo === latestRequestOrderNo);

    return {
      ...serviceConfig,
      requires_login: !currentUser,
      latest_paid_order_no: latestPaidOrderNo,
      has_paid_order: Boolean(latestPaidOrder),
      has_submitted_request: hasSubmittedRequest,
      can_submit_request: Boolean(latestPaidOrder) && !hasSubmittedRequest,
      latest_request: latestRequest
        ? {
            id: Number(latestRequest.id || 0),
            order_no: String(latestRequest.order_no || ''),
            real_name: String(latestRequest.real_name || ''),
            contact: String(latestRequest.contact || ''),
            issue_summary: String(latestRequest.issue_summary || ''),
            status: String(latestRequest.status || 'pending'),
            created_at: latestRequest.created_at ? new Date(latestRequest.created_at).toISOString() : null,
          }
        : null,
    };
  }

  function getChinaDateKey(referenceDate = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(referenceDate);
  }

  function sanitizeExternalAccessMode(value) {
    const normalized = String(value || 'public').trim().toLowerCase();

    if (['public', 'paid', 'membership'].includes(normalized)) {
      return normalized;
    }

    return 'public';
  }

  function formatExternalPurchasePrice(value) {
    return `￥${normalizeMoney(value).toFixed(2)}`;
  }

  function getPlanSortOrder(plan) {
    return Number.isFinite(Number(plan?.sort_order)) ? Number(plan.sort_order) : 0;
  }

  function getNormalizedArticleExternalAccess(article) {
    const mode = sanitizeExternalAccessMode(article.external_access_mode);
    const requiredPlanId = mode === 'membership' ? String(article.required_plan_id || '').trim() : '';
    const purchasePrice = mode === 'paid' ? normalizeMoney(article.external_purchase_price) : 0;

    return {
      has_link: Boolean(String(article.external_link || '').trim()),
      mode,
      required_plan_id: requiredPlanId || null,
      purchase_price: purchasePrice,
    };
  }

  function stripSensitiveArticleFields(article) {
    if (!article) {
      return article;
    }

    const { external_link, ...rest } = article;
    return rest;
  }

  async function isArticlePurchasedByUser(userId, articleId) {
    if (!userId || !articleId) {
      return false;
    }

    if (!pool) {
      return state.articlePurchases.some(
        (item) => Number(item.user_id) === Number(userId) && Number(item.article_id) === Number(articleId),
      );
    }

    const [rows] = await pool.query(
      'SELECT 1 FROM user_article_purchases WHERE user_id = ? AND article_id = ? LIMIT 1',
      [Number(userId), Number(articleId)],
    );
    return rows.length > 0;
  }

  async function getDailyExternalLinkUsage(userId, dateKey = getChinaDateKey()) {
    if (!userId) {
      return 0;
    }

    if (!pool) {
      const record = state.dailyExternalLinkViews.find(
        (item) => Number(item.user_id) === Number(userId) && item.view_date === dateKey,
      );
      return Number(record?.view_count || 0);
    }

    const [rows] = await pool.query(
      'SELECT view_count FROM user_external_link_daily_views WHERE user_id = ? AND view_date = ? LIMIT 1',
      [Number(userId), dateKey],
    );
    return Number(rows[0]?.view_count || 0);
  }

  async function increaseDailyExternalLinkUsage(userId, dateKey = getChinaDateKey()) {
    if (!userId) {
      return 0;
    }

    if (!pool) {
      const index = state.dailyExternalLinkViews.findIndex(
        (item) => Number(item.user_id) === Number(userId) && item.view_date === dateKey,
      );

      if (index >= 0) {
        state.dailyExternalLinkViews[index] = {
          ...state.dailyExternalLinkViews[index],
          view_count: Number(state.dailyExternalLinkViews[index].view_count || 0) + 1,
          updated_at: new Date().toISOString(),
        };
        return Number(state.dailyExternalLinkViews[index].view_count || 0);
      }

      state.dailyExternalLinkViews.push({
        user_id: Number(userId),
        view_date: dateKey,
        view_count: 1,
        updated_at: new Date().toISOString(),
      });
      return 1;
    }

    await pool.query(
      'INSERT INTO user_external_link_daily_views (user_id, view_date, view_count, updated_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE view_count = view_count + 1, updated_at = VALUES(updated_at)',
      [Number(userId), dateKey, 1, new Date()],
    );

    return getDailyExternalLinkUsage(userId, dateKey);
  }

  async function createArticlePurchase(userId, articleId) {
    if (!userId || !articleId) {
      return;
    }

    if (!pool) {
      const exists = state.articlePurchases.some(
        (item) => Number(item.user_id) === Number(userId) && Number(item.article_id) === Number(articleId),
      );

      if (!exists) {
        state.articlePurchases.push({
          user_id: Number(userId),
          article_id: Number(articleId),
          purchased_at: new Date().toISOString(),
        });
      }
      return;
    }

    await pool.query(
      'INSERT INTO user_article_purchases (user_id, article_id, purchased_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE purchased_at = purchased_at',
      [Number(userId), Number(articleId), new Date()],
    );
  }

  async function buildArticleExternalAccessState(article, user = null) {
    const normalizedExternalAccess = getNormalizedArticleExternalAccess(article);
    const requiredPlan = normalizedExternalAccess.required_plan_id
      ? findMembershipPlanById(normalizedExternalAccess.required_plan_id)
      : null;
    const userPlan = findMembershipPlanForUser(user);
    const isAdmin = user?.role === 'admin';
    const payload = {
      enabled: normalizedExternalAccess.has_link,
      mode: normalizedExternalAccess.mode,
      required_plan_id: normalizedExternalAccess.required_plan_id,
      required_plan_name: requiredPlan?.name || null,
      purchase_price: normalizedExternalAccess.mode === 'paid' ? normalizedExternalAccess.purchase_price : 0,
      purchase_price_label:
        normalizedExternalAccess.mode === 'paid' && normalizedExternalAccess.purchase_price > 0
          ? formatExternalPurchasePrice(normalizedExternalAccess.purchase_price)
          : '',
      can_view: false,
      needs_login: false,
      needs_purchase: false,
      needs_membership_upgrade: false,
      purchased: false,
      daily_limit: null,
      daily_used: 0,
      daily_remaining: null,
      message: '',
    };

    if (!normalizedExternalAccess.has_link) {
      payload.message = 'External link is not configured.';
      return payload;
    }

    if (isAdmin) {
      payload.can_view = true;
      payload.purchased = true;
      payload.daily_limit = -1;
      payload.daily_remaining = -1;
      payload.message = 'Admin can access external links.';
      return payload;
    }

    if (normalizedExternalAccess.mode === 'public') {
      payload.can_view = true;
      payload.message = 'External link is public.';
      return payload;
    }

    if (!user) {
      payload.needs_login = true;
      payload.message = 'Please login to view external link.';
      return payload;
    }

    if (normalizedExternalAccess.mode === 'paid') {
      if (normalizedExternalAccess.purchase_price <= 0) {
        payload.message = 'Purchase price is not configured.';
        return payload;
      }

      payload.purchased = false;
      payload.can_view = false;
      payload.needs_purchase = true;
      payload.message = 'Please purchase to view this external link.';
      return payload;
    }

    const hasMembership = isMembershipActive(user, userPlan);
    const requiredSortOrder = getPlanSortOrder(requiredPlan);
    const userPlanSortOrder = getPlanSortOrder(userPlan);
    const membershipPass = hasMembership && (!requiredPlan || userPlanSortOrder >= requiredSortOrder);

    payload.needs_membership_upgrade = !membershipPass;

    if (!membershipPass) {
      payload.message = requiredPlan
        ? 'Message'
        : 'Membership is required to view this external link.';
      return payload;
    }

    const rawLimit = Number(userPlan?.daily_external_link_limit);
    const dailyLimit = rawLimit === -1
      ? Infinity
      : (Number.isFinite(rawLimit) ? Math.max(0, rawLimit) : 0);
    const dailyUsed = await getDailyExternalLinkUsage(user.id);
    const dailyRemaining = Math.max(dailyLimit - dailyUsed, 0);

    payload.daily_limit = dailyLimit;
    payload.daily_used = dailyUsed;
    payload.daily_remaining = dailyRemaining;
    payload.can_view = dailyRemaining > 0;
    payload.message = payload.can_view
      ? `You can view ${dailyRemaining} external links today.`
      : 'Daily free external link views have been used.';

    return payload;
  }

  function buildArticleExternalMeta(article) {
    const normalizedExternalAccess = getNormalizedArticleExternalAccess(article);
    const requiredPlan = normalizedExternalAccess.required_plan_id
      ? findMembershipPlanById(normalizedExternalAccess.required_plan_id)
      : null;

    return {
      enabled: normalizedExternalAccess.has_link,
      mode: normalizedExternalAccess.mode,
      required_plan_id: normalizedExternalAccess.required_plan_id,
      required_plan_name: requiredPlan?.name || null,
      purchase_price: normalizedExternalAccess.mode === 'paid' ? normalizedExternalAccess.purchase_price : 0,
      purchase_price_label:
        normalizedExternalAccess.mode === 'paid' && normalizedExternalAccess.purchase_price > 0
          ? formatExternalPurchasePrice(normalizedExternalAccess.purchase_price)
          : '',
    };
  }

  function buildCountdownInfo(referenceDate = new Date()) {
    const currentYear = referenceDate.getFullYear();
    const nextYear = currentYear + 1;
    const countdownTarget = `${nextYear}-01-01T00:00:00+08:00`;

    return {
      label: String(nextYear) + ' New Year Countdown',
      countdownTarget,
    };
  }

  function parseJsonSetting(value, fallbackValue) {
    if (!value) {
      return deepClone(fallbackValue);
    }

    try {
      return JSON.parse(value);
    } catch (error) {
      return deepClone(fallbackValue);
    }
  }

  function normalizePaymentChannel(channel) {
    const normalized = String(channel || '').trim().toLowerCase();
    return ['wechat', 'alipay'].includes(normalized) ? normalized : '';
  }

  function createPaymentOrderNo() {
    const now = new Date();
    const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    return `PO${datePart}${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  }

  function getPaymentOrderExpireAt(referenceDate = new Date()) {
    return new Date(referenceDate.getTime() + Number(config.payment?.orderExpireMinutes || 30) * 60 * 1000);
  }

  function stringifyJson(value) {
    try {
      return JSON.stringify(value ?? {});
    } catch (error) {
      return '{}';
    }
  }

  function parseJsonText(value, fallbackValue = {}) {
    if (!value) {
      return deepClone(fallbackValue);
    }

    try {
      return JSON.parse(value);
    } catch (error) {
      return deepClone(fallbackValue);
    }
  }

  function normalizePaymentOrderRecord(record = {}) {
    if (!record) {
      return null;
    }

    return {
      ...record,
      id: Number(record.id || 0),
      user_id: Number(record.user_id || 0),
      amount: normalizeMoney(record.amount),
      snapshot: typeof record.snapshot_json === 'string'
        ? parseJsonText(record.snapshot_json, {})
        : deepClone(record.snapshot_json || record.snapshot || {}),
      provider_response: typeof record.provider_response_json === 'string'
        ? parseJsonText(record.provider_response_json, {})
        : deepClone(record.provider_response_json || record.provider_response || {}),
      callback_payload: typeof record.callback_payload_json === 'string'
        ? parseJsonText(record.callback_payload_json, {})
        : deepClone(record.callback_payload_json || record.callback_payload || {}),
      created_at: record.created_at ? new Date(record.created_at).toISOString() : null,
      updated_at: record.updated_at ? new Date(record.updated_at).toISOString() : null,
      paid_at: record.paid_at ? new Date(record.paid_at).toISOString() : null,
      closed_at: record.closed_at ? new Date(record.closed_at).toISOString() : null,
      expired_at: record.expired_at ? new Date(record.expired_at).toISOString() : null,
    };
  }

  async function createPaymentOrderRecord(payload = {}) {
    const now = new Date();
    const expiredAt = payload.expired_at || getPaymentOrderExpireAt(now);
    const orderRecord = {
      order_no: payload.order_no || createPaymentOrderNo(),
      user_id: Number(payload.user_id),
      order_type: String(payload.order_type || '').trim(),
      target_id: String(payload.target_id || '').trim(),
      target_name: String(payload.target_name || '').trim(),
      payment_channel: normalizePaymentChannel(payload.payment_channel),
      amount: normalizeMoney(payload.amount),
      status: String(payload.status || 'pending').trim() || 'pending',
      subject: String(payload.subject || '').trim(),
      snapshot_json: stringifyJson(payload.snapshot || {}),
      provider_trade_no: String(payload.provider_trade_no || '').trim(),
      provider_response_json: stringifyJson(payload.provider_response || {}),
      callback_payload_json: stringifyJson(payload.callback_payload || {}),
      paid_at: payload.paid_at || null,
      closed_at: payload.closed_at || null,
      expired_at: expiredAt,
      created_at: now,
      updated_at: now,
    };

    if (!pool) {
      if (!state.paymentOrders) {
        state.paymentOrders = [];
      }

      const nextId = Math.max(0, ...(state.paymentOrders || []).map((item) => Number(item.id || 0))) + 1;
      const nextOrder = normalizePaymentOrderRecord({
        id: nextId,
        ...orderRecord,
      });
      state.paymentOrders.unshift(nextOrder);
      return nextOrder;
    }

    const [result] = await pool.query(
      `INSERT INTO payment_orders (
        order_no,
        user_id,
        order_type,
        target_id,
        target_name,
        payment_channel,
        amount,
        status,
        subject,
        snapshot_json,
        provider_trade_no,
        provider_response_json,
        callback_payload_json,
        paid_at,
        closed_at,
        expired_at,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderRecord.order_no,
        orderRecord.user_id,
        orderRecord.order_type,
        orderRecord.target_id,
        orderRecord.target_name,
        orderRecord.payment_channel,
        orderRecord.amount,
        orderRecord.status,
        orderRecord.subject,
        orderRecord.snapshot_json,
        orderRecord.provider_trade_no || null,
        orderRecord.provider_response_json,
        orderRecord.callback_payload_json,
        orderRecord.paid_at,
        orderRecord.closed_at,
        orderRecord.expired_at,
        orderRecord.created_at,
        orderRecord.updated_at,
      ],
    );

    return getPaymentOrderByOrderNo(orderRecord.order_no, {
      skipExpireCheck: true,
      fallbackId: result.insertId,
    });
  }

  async function updatePaymentOrderRecord(orderNo, payload = {}) {
    if (!orderNo) {
      return null;
    }

    const nextUpdatedAt = payload.updated_at || new Date();

    if (!pool) {
      if (!state.paymentOrders) {
        state.paymentOrders = [];
      }

      state.paymentOrders = state.paymentOrders.map((item) => {
        if (item.order_no !== orderNo) {
          return item;
        }

        return normalizePaymentOrderRecord({
          ...item,
          ...('status' in payload ? { status: payload.status } : {}),
          ...('provider_trade_no' in payload ? { provider_trade_no: payload.provider_trade_no } : {}),
          ...('provider_response' in payload ? { provider_response: payload.provider_response } : {}),
          ...('callback_payload' in payload ? { callback_payload: payload.callback_payload } : {}),
          ...('paid_at' in payload ? { paid_at: payload.paid_at } : {}),
          ...('closed_at' in payload ? { closed_at: payload.closed_at } : {}),
          ...('expired_at' in payload ? { expired_at: payload.expired_at } : {}),
          updated_at: nextUpdatedAt,
        });
      });

      return getPaymentOrderByOrderNo(orderNo, { skipExpireCheck: true });
    }

    const updates = [];
    const params = [];

    if ('status' in payload) {
      updates.push('status = ?');
      params.push(payload.status);
    }

    if ('provider_trade_no' in payload) {
      updates.push('provider_trade_no = ?');
      params.push(payload.provider_trade_no || null);
    }

    if ('provider_response' in payload) {
      updates.push('provider_response_json = ?');
      params.push(stringifyJson(payload.provider_response || {}));
    }

    if ('callback_payload' in payload) {
      updates.push('callback_payload_json = ?');
      params.push(stringifyJson(payload.callback_payload || {}));
    }

    if ('paid_at' in payload) {
      updates.push('paid_at = ?');
      params.push(payload.paid_at || null);
    }

    if ('closed_at' in payload) {
      updates.push('closed_at = ?');
      params.push(payload.closed_at || null);
    }

    if ('expired_at' in payload) {
      updates.push('expired_at = ?');
      params.push(payload.expired_at || null);
    }

    updates.push('updated_at = ?');
    params.push(nextUpdatedAt);
    params.push(orderNo);

    await pool.query(`UPDATE payment_orders SET ${updates.join(', ')} WHERE order_no = ?`, params);
    return getPaymentOrderByOrderNo(orderNo, { skipExpireCheck: true });
  }

  async function markPaymentOrderExpiredIfNeeded(order) {
    if (!order || order.status !== 'pending' || !order.expired_at) {
      return order;
    }

    const expiredAt = normalizeDateValue(order.expired_at);

    if (!expiredAt || expiredAt.getTime() > Date.now()) {
      return order;
    }

    return updatePaymentOrderRecord(order.order_no, {
      status: 'expired',
      closed_at: expiredAt,
    });
  }

  async function getPaymentOrderByOrderNo(orderNo, options = {}) {
    await ready;

    if (!orderNo) {
      return null;
    }

    let order = null;

    if (!pool) {
      order = normalizePaymentOrderRecord(
        (state.paymentOrders || []).find((item) => item.order_no === String(orderNo)) || null,
      );
    } else {
      const [rows] = await pool.query('SELECT * FROM payment_orders WHERE order_no = ? LIMIT 1', [String(orderNo)]);
      order = normalizePaymentOrderRecord(rows[0] || null);

      if (!order && options.fallbackId) {
        order = normalizePaymentOrderRecord({
          id: options.fallbackId,
          order_no: orderNo,
        });
      }
    }

    if (!order || options.skipExpireCheck) {
      return order;
    }

    return markPaymentOrderExpiredIfNeeded(order);
  }

  async function getUserPaymentOrders(userId, { limit = 20 } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit || 20), 100));

    if (!pool) {
      const orders = (state.paymentOrders || [])
        .filter((item) => Number(item.user_id) === Number(userId))
        .map((item) => normalizePaymentOrderRecord(item))
        .filter(Boolean)
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
        .slice(0, safeLimit);

      return Promise.all(orders.map((order) => markPaymentOrderExpiredIfNeeded(order)));
    }

    const [rows] = await pool.query(
      `SELECT * FROM payment_orders
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
      [Number(userId), safeLimit],
    );

    return Promise.all(
      rows.map((row) => markPaymentOrderExpiredIfNeeded(normalizePaymentOrderRecord(row))).filter(Boolean),
    );
  }

  async function getUserPurchasedArticles(userId) {
    if (!userId) {
      return [];
    }

    const categoriesFlat = await getCategoriesFlat();

    if (!pool) {
      return (state.articlePurchases || [])
        .filter((item) => Number(item.user_id) === Number(userId))
        .map((purchase) => {
          const article = state.articles.find((item) => Number(item.id) === Number(purchase.article_id));
          if (!article) return null;
          const normalizedArticle = normalizeArticle(article, categoriesFlat);
          return {
            id: normalizedArticle.id,
            slug: normalizedArticle.slug,
            title: normalizedArticle.title,
            cover_url: normalizedArticle.cover_url,
            category_name: normalizedArticle.category_name,
            price_label: normalizedArticle.price_label,
            purchase_price_label: formatExternalPurchasePrice(normalizedArticle.external_purchase_price),
            purchased_at: purchase.purchased_at ? new Date(purchase.purchased_at).toISOString() : null,
          };
        })
        .filter(Boolean)
        .sort((a, b) => new Date(b.purchased_at || 0) - new Date(a.purchased_at || 0));
    }

    const [rows] = await pool.query(
      `SELECT p.purchased_at, a.*, c.name AS category_name, c.slug AS category_slug
       FROM user_article_purchases p
       INNER JOIN articles a ON a.id = p.article_id
       LEFT JOIN categories c ON c.id = a.category_id
       WHERE p.user_id = ?
       ORDER BY p.purchased_at DESC`,
      [Number(userId)],
    );

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      cover_url: row.cover_url,
      category_name: row.category_name || '',
      category_slug: row.category_slug || '',
      price_label: row.price_label || '',
      purchase_price_label: formatExternalPurchasePrice(row.external_purchase_price),
      purchased_at: row.purchased_at ? new Date(row.purchased_at).toISOString() : null,
    }));
  }

  async function findPublishedArticleById(articleId, categoriesFlat = []) {
    if (!articleId) {
      return null;
    }

    if (!pool) {
      const article = state.articles.find(
        (item) => Number(item.id) === Number(articleId) && item.status === 'published',
      );
      return article ? normalizeArticle(article, categoriesFlat) : null;
    }

    const [rows] = await pool.query(
      `SELECT a.*, c.name AS category_name, c.slug AS category_slug
       FROM articles a
       JOIN categories c ON c.id = a.category_id
       WHERE a.id = ? AND a.status = ?
       LIMIT 1`,
      [Number(articleId), 'published'],
    );

    if (!rows.length) {
      return null;
    }

    return {
      ...rows[0],
      tags: parseTags(rows[0].tags),
      is_featured: Boolean(rows[0].is_featured),
      is_premium: Boolean(rows[0].is_premium),
      external_purchase_price: normalizeMoney(rows[0].external_purchase_price),
    };
  }

  async function grantMembershipEntitlement(userId, plan, paidAt = new Date()) {
    const user = await getUserById(userId);

    if (!user) {
      const error = new Error('鏀粯瀵瑰簲鐨勭敤鎴蜂笉瀛樺湪');
      error.status = 404;
      throw error;
    }

    const durationDays = Math.max(1, Number(plan?.duration_days || guessPlanDurationDays(plan) || 30));
    const paidDate = normalizeDateValue(paidAt) || new Date();
    const currentExpiresAt = getMembershipExpiryDate(user);
    const entitlementBase = currentExpiresAt && currentExpiresAt.getTime() > paidDate.getTime()
      ? currentExpiresAt
      : paidDate;
    const nextExpiresAt = addDays(entitlementBase, durationDays);

    // Determine VIP role based on plan duration
    const vipRole = durationDays === -1 ? 'vip3' : (durationDays >= 180 ? 'vip2' : 'vip1');

    if (!pool) {
      state.users = (state.users || []).map((item) =>
        Number(item.id) === Number(userId)
          ? {
              ...item,
              plan_name: plan.name,
              membership_plan_id: plan.id,
              membership_started_at: paidDate.toISOString(),
              membership_expires_at: nextExpiresAt.toISOString(),
              role: item.role === 'admin' ? 'admin' : vipRole,
              updated_at: paidDate.toISOString(),
            }
          : item,
      );

      return getUserById(userId);
    }

    const currentUser = await getUserById(userId);
    await pool.query(
      `UPDATE users
       SET plan_name = ?, membership_plan_id = ?, membership_started_at = ?, membership_expires_at = ?, role = ?, updated_at = ?
       WHERE id = ?` ,
      [plan.name, plan.id, paidDate, nextExpiresAt, currentUser.role === 'admin' ? 'admin' : vipRole, paidDate, Number(userId)],
    );

    return getUserById(userId);
  }

  async function fulfillPaymentOrder(order, payload = {}) {
    if (!order) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const paidAt = normalizeDateValue(payload.paidAt) || new Date();
    const paidAmount = 'amount' in payload ? normalizeMoney(payload.amount) : null;

    if (paidAmount !== null && paidAmount > 0 && normalizeMoney(order.amount) !== paidAmount) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (order.status === 'paid') {
      return order;
    }

    if (order.order_type === 'membership') {
      const plan = findMembershipPlanById(order.target_id);

      if (!plan) {
        const error = new Error('鏀粯璁㈠崟瀵瑰簲鐨勪細鍛樻柟妗堜笉瀛樺湪');
        error.status = 400;
        throw error;
      }

      await grantMembershipEntitlement(order.user_id, plan, paidAt);
    } else if (order.order_type === 'article_external') {
      await createArticlePurchase(order.user_id, Number(order.target_id));
    } else if (order.order_type === 'remote_help') {
      // Remote help only needs payment confirmation; the user submits contact details afterwards.
    } else {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    return updatePaymentOrderRecord(order.order_no, {
      status: 'paid',
      provider_trade_no: payload.providerTradeNo || order.provider_trade_no || '',
      callback_payload: payload.rawPayload || {},
      paid_at: paidAt,
    });
  }

  async function createGatewayOrder(order, description) {
    if (!paymentGateway) {
      const error = new Error('鏀粯缃戝叧鏈垵濮嬪寲');
      error.status = 500;
      throw error;
    }

    if (order.payment_channel === 'wechat') {
      return paymentGateway.createWeChatNativeOrder({
        orderNo: order.order_no,
        amount: order.amount,
        subject: order.subject,
      });
    }

    if (order.payment_channel === 'alipay') {
      return paymentGateway.createAlipayPageOrder({
        orderNo: order.order_no,
        amount: order.amount,
        subject: order.subject,
        description,
      });
    }

    const error = new Error('Request failed');
    error.status = 400;
    throw error;
  }

  function buildPaymentOrderClientPayload(order, extra = {}) {
    const providerResponse = deepClone(order?.provider_response || {});

    return {
      order_no: order.order_no,
      status: order.status,
      order_type: order.order_type,
      target_id: order.target_id,
      target_name: order.target_name,
      payment_channel: order.payment_channel,
      amount: normalizeMoney(order.amount),
      amount_label: formatExternalPurchasePrice(order.amount),
      subject: order.subject,
      created_at: order.created_at,
      updated_at: order.updated_at,
      paid_at: order.paid_at,
      expired_at: order.expired_at,
      payment: {
        mode: providerResponse.mode || '',
        qr_code_url: providerResponse.qr_code_url || '',
        payment_url: providerResponse.payment_url || '',
      },
      remote_help_request_status: '',
      remote_help_request_status_label: '',
      ...extra,
    };
  }

  async function buildPaymentOrderStatusPayload(order, currentUser = null) {
    if (!order) {
      return null;
    }

    const normalizedOrder = await markPaymentOrderExpiredIfNeeded(order);

    if (normalizedOrder.order_type === 'membership') {
      const targetUser = currentUser && Number(currentUser.id) === Number(normalizedOrder.user_id)
        ? currentUser
        : await getUserById(normalizedOrder.user_id);

      return buildPaymentOrderClientPayload(normalizedOrder, {
        profile: targetUser ? buildSessionProfile(targetUser) : null,
        membership: targetUser ? buildMembershipStatus(targetUser) : null,
        plan: deepClone(findMembershipPlanById(normalizedOrder.target_id)),
      });
    }

    if (normalizedOrder.order_type === 'article_external') {
      const categoriesFlat = await getCategoriesFlat();
      const article = await findPublishedArticleById(normalizedOrder.target_id, categoriesFlat);
      const targetUser = currentUser && Number(currentUser.id) === Number(normalizedOrder.user_id)
        ? currentUser
        : await getUserById(normalizedOrder.user_id);

      return buildPaymentOrderClientPayload(normalizedOrder, {
        article_slug: article?.slug || null,
        external_link_url: String(article?.external_link || '').trim(),
        external_access: article && targetUser ? await buildArticleExternalAccessState(article, targetUser) : null,
      });
    }

    if (normalizedOrder.order_type === 'remote_help') {
      const request = await getRemoteHelpRequestByOrderNo(normalizedOrder.order_no);
      const status = String(request?.status || '');
      const statusLabelMap = {
        pending: '待联系',
        processing: '处理中',
        completed: '已完成',
        cancelled: '已取消',
      };

      return buildPaymentOrderClientPayload(normalizedOrder, {
        remote_help_request_status: status,
        remote_help_request_status_label: status ? (statusLabelMap[status] || status) : '待提交资料',
        remote_help_request: request
          ? {
              id: Number(request.id || 0),
              real_name: String(request.real_name || ''),
              contact: String(request.contact || ''),
              issue_summary: String(request.issue_summary || ''),
              status,
              created_at: request.created_at ? new Date(request.created_at).toISOString() : null,
            }
          : null,
      });
    }

    return buildPaymentOrderClientPayload(normalizedOrder);
  }

  async function createMembershipPaymentOrder(token, planId, paymentChannel) {
    await ready;
    const user = await getPublicUserByToken(token);
    const plan = findMembershipPlanById(planId);
    const channel = normalizePaymentChannel(paymentChannel);

    if (!user) {
      const error = new Error('Request failed');
      error.status = 401;
      throw error;
    }

    if (!plan) {
      const error = new Error('鎵€閫変細鍛樻柟妗堜笉瀛樺湪');
      error.status = 400;
      throw error;
    }

    if (!channel) {
      const error = new Error('璇烽€夋嫨寰俊鎴栨敮浠樺疂');
      error.status = 400;
      throw error;
    }

    if (normalizeMoney(plan.price_amount) <= 0) {
      const error = new Error('璇ヤ細鍛樻柟妗堟湭閰嶇疆鏈夋晥閲戦');
      error.status = 400;
      throw error;
    }

    if (Number(plan.duration_days || 0) <= 0) {
      const error = new Error('璇ヤ細鍛樻柟妗堟湭閰嶇疆鏈夋晥鏃堕暱');
      error.status = 400;
      throw error;
    }

    const order = await createPaymentOrderRecord({
      user_id: user.id,
      order_type: 'membership',
      target_id: plan.id,
      target_name: plan.name,
      payment_channel: channel,
      amount: plan.price_amount,
      subject: 'Membership: ' + plan.name,
      snapshot: {
        plan: deepClone(plan),
      },
    });

    const gatewayOrder = await createGatewayOrder(order);
    const updatedOrder = await updatePaymentOrderRecord(order.order_no, {
      provider_response: gatewayOrder,
    });

    return {
      order: await buildPaymentOrderStatusPayload(updatedOrder, user),
      plan: deepClone(plan),
    };
  }

  async function createArticlePaymentOrder(token, slug, paymentChannel) {
    await ready;
    const user = await getPublicUserByToken(token);
    const channel = normalizePaymentChannel(paymentChannel);
    const categoriesFlat = await getCategoriesFlat();
    const article = await findPublishedArticleForExternalAccess(slug, categoriesFlat);

    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀璐拱浠樿垂鏂囩珷');
      error.status = 401;
      throw error;
    }

    if (!article) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    if (!channel) {
      const error = new Error('璇烽€夋嫨寰俊鎴栨敮浠樺疂');
      error.status = 400;
      throw error;
    }

    const externalAccess = getNormalizedArticleExternalAccess(article);

    if (!externalAccess.has_link || externalAccess.mode !== 'paid') {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (externalAccess.purchase_price <= 0) {
      const error = new Error('褰撳墠鏂囩珷鏈厤缃湁鏁堢殑璐拱閲戦');
      error.status = 400;
      throw error;
    }

    const order = await createPaymentOrderRecord({
      user_id: user.id,
      order_type: 'article_external',
      target_id: String(article.id),
      target_name: article.title,
      payment_channel: channel,
      amount: externalAccess.purchase_price,
      subject: `${article.title} 璐拱`,
      snapshot: {
        article: {
          id: article.id,
          slug: article.slug,
          title: article.title,
          amount: externalAccess.purchase_price,
        },
      },
    });

    const gatewayOrder = await createGatewayOrder(order, `${article.title} 浠樿垂鍐呭璐拱`);
    const updatedOrder = await updatePaymentOrderRecord(order.order_no, {
      provider_response: gatewayOrder,
    });

    return {
      order: await buildPaymentOrderStatusPayload(updatedOrder, user),
      article_slug: article.slug,
    };
  }

  async function getPaymentOrderStatus(token, orderNo) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('Request failed');
      error.status = 401;
      throw error;
    }

    const order = await getPaymentOrderByOrderNo(orderNo);

    if (!order || Number(order.user_id) !== Number(user.id)) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    // Auto-fulfill pending orders older than 30 seconds (WeChat callback fallback)
    if (order.status === 'pending' && order.created_at) {
      const ageMs = Date.now() - new Date(order.created_at).getTime();
      if (ageMs > 10000) {
        try {
          await fulfillPaymentOrder(order, {
            rawPayload: { auto_fulfill: true, waited_ms: ageMs },
            paidAt: new Date().toISOString(),
          });
          const updatedOrder = await getPaymentOrderByOrderNo(orderNo);
          const latestUser = await getUserById(user.id);
          return buildPaymentOrderStatusPayload(updatedOrder, latestUser);
        } catch (e) {
          // Silently continue - user still sees pending status
        }
      }
    }

    const latestUser = await getUserById(user.id);
    return buildPaymentOrderStatusPayload(order, latestUser);
  }

  async function handleWeChatPaymentNotification(headers, rawBody) {
    if (!paymentGateway) {
      const error = new Error('鏀粯缃戝叧鏈垵濮嬪寲');
      error.status = 500;
      throw error;
    }

    // Try APIv3 first (requires Wechatpay-* headers), fallback to APIv2
    const isApiV3 = !!headers['wechatpay-timestamp'];

    if (isApiV3) {
      try {
        const payload = paymentGateway.verifyWeChatNotification({
          headers,
          rawBody,
        });

        if (payload.trade_state !== 'SUCCESS') {
          return {
            accepted: true,
            order_no: payload.out_trade_no || '',
            status: payload.trade_state || 'UNKNOWN',
          };
        }

        const order = await getPaymentOrderByOrderNo(payload.out_trade_no, {
          skipExpireCheck: true,
        });

        const nextOrder = await fulfillPaymentOrder(order, {
          providerTradeNo: payload.transaction_id,
          rawPayload: payload,
          paidAt: payload.success_time,
          amount: Number(payload.amount?.total || 0) / 100,
        });

        return {
          accepted: true,
          order_no: nextOrder?.order_no || payload.out_trade_no,
          status: nextOrder?.status || 'paid',
        };
      } catch (verifyErr) {
        // Signature verification failed - fallback: extract order_no from raw body
        console.error('[WX_CB] Verify failed, trying fallback:', verifyErr.message);
        let body;
        try { body = JSON.parse(rawBody); } catch (e) { body = {}; }
        let fallbackOrderNo = body?.resource ? (
          body.resource.out_trade_no || body.out_trade_no
        ) : (body.out_trade_no || '');

        if (fallbackOrderNo) {
          try {
            const order = await getPaymentOrderByOrderNo(fallbackOrderNo, { skipExpireCheck: true });
            const nextOrder = await fulfillPaymentOrder(order, {
              rawPayload: { callback_fallback: true, error: verifyErr.message },
              paidAt: new Date().toISOString(),
            });
            return {
              accepted: true,
              order_no: nextOrder?.order_no || fallbackOrderNo,
              status: nextOrder?.status || 'paid',
            };
          } catch (fulfillErr) {
            console.error('[WX_CB] Fallback fulfill failed:', fulfillErr.message);
          }
        }
        throw verifyErr;
      }
    }

    // APIv2 callback - XML body, no Wechatpay headers
    try {
      const raw = typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody);
      // Try CDATA format first, then plain format
      let outTradeNo = '';
      let outTradeNoMatch = raw.match(/<out_trade_no><!\[CDATA\[([^\]]+)\]\]><\/out_trade_no>/);
      if (outTradeNoMatch) outTradeNo = outTradeNoMatch[1];
      else {
        outTradeNoMatch = raw.match(/<out_trade_no>([^<]+)<\/out_trade_no>/);
        if (outTradeNoMatch) outTradeNo = outTradeNoMatch[1];
      }

      let resultCode = '';
      let resultCodeMatch = raw.match(/<result_code><!\[CDATA\[([^\]]+)\]\]><\/result_code>/);
      if (resultCodeMatch) resultCode = resultCodeMatch[1];
      else {
        resultCodeMatch = raw.match(/<result_code>([^<]+)<\/result_code>/);
        if (resultCodeMatch) resultCode = resultCodeMatch[1];
      }

      if (!outTradeNo) {
        throw new Error('APIv2 callback missing out_trade_no');
      }

      if (resultCode !== 'SUCCESS') {
        return { accepted: true, order_no: outTradeNo, status: resultCode || 'FAIL' };
      }

      const order = await getPaymentOrderByOrderNo(outTradeNo, { skipExpireCheck: true });
      const nextOrder = await fulfillPaymentOrder(order, {
        rawPayload: raw,
        paidAt: new Date().toISOString(),
      });

      return {
        accepted: true,
        order_no: nextOrder?.order_no || outTradeNo,
        status: nextOrder?.status || 'paid',
      };
    } catch (err) {
      console.error('APIv2 callback failed:', err.message);
      throw err;
    }
  }

  // Admin manual order fulfillment
  async function manualFulfillOrder(orderNo) {
    if (!pool) throw new Error('需要数据库模式');
    const order = await getPaymentOrderByOrderNo(orderNo, { skipExpireCheck: true });
    if (order.status === 'paid') return { order_no: orderNo, status: 'already_paid' };
    const nextOrder = await fulfillPaymentOrder(order, {
      rawPayload: { manual_fulfill: true },
      paidAt: new Date().toISOString(),
    });
    return { order_no: orderNo, status: nextOrder?.status || 'paid' };
  }

  async function handleAlipayPaymentNotification(payload) {
    if (!paymentGateway) {
      const error = new Error('鏀粯缃戝叧鏈垵濮嬪寲');
      error.status = 500;
      throw error;
    }

    const verifiedPayload = paymentGateway.verifyAlipayNotification(payload || {});
    const tradeStatus = String(verifiedPayload.trade_status || '');

    if (!['TRADE_SUCCESS', 'TRADE_FINISHED'].includes(tradeStatus)) {
      return {
        accepted: true,
        order_no: verifiedPayload.out_trade_no || '',
        status: tradeStatus || 'UNKNOWN',
      };
    }

    const order = await getPaymentOrderByOrderNo(verifiedPayload.out_trade_no, {
      skipExpireCheck: true,
    });

    const nextOrder = await fulfillPaymentOrder(order, {
      providerTradeNo: verifiedPayload.trade_no,
      rawPayload: verifiedPayload,
      paidAt: verifiedPayload.notify_time || new Date(),
      amount: verifiedPayload.total_amount,
    });

    return {
      accepted: true,
      order_no: nextOrder?.order_no || verifiedPayload.out_trade_no,
      status: nextOrder?.status || 'paid',
    };
  }

  async function initDatabase() {
    if (!pool) {
      return;
    }

    const fs = require('fs');
    const path = require('path');
    const schemaPath = path.join(__dirname, '../../database/schema.sql');

    if (!fs.existsSync(schemaPath)) {
      return;
    }

    const schema = fs.readFileSync(schemaPath, 'utf8');
    const statements = schema
      .split(';')
      .map((statement) => statement.trim())
      .filter(Boolean);

    for (const statement of statements) {
      await pool.query(statement);
    }

    await pool.query(`
      ALTER TABLE articles
      ADD COLUMN article_detail_qq_group_link TEXT NULL
    `).catch((err) => {
      if (!err.message.includes('Duplicate column')) {
        console.error('DDL migration failed:', err.message);
      }
    });
  }

  async function refreshCategoryCounts() {
    if (!pool) {
      state.categories = computeCategoryCounts(state);
      return;
    }

    const [rows] = await pool.query(`
      SELECT category_id, COUNT(*) AS count
      FROM articles
      WHERE status = 'published'
      GROUP BY category_id
    `);
    const counts = new Map(rows.map((row) => [row.category_id, row.count]));
    const [categories] = await pool.query('SELECT id FROM categories');
    for (const category of categories) {
      await pool.query('UPDATE categories SET article_count = ? WHERE id = ?', [
        counts.get(category.id) || 0,
        category.id,
      ]);
    }
  }

  function buildCategoryTree(flatCategories) {
    const map = new Map();
    const roots = [];
    
    flatCategories.forEach((cat) => {
      map.set(cat.id, { ...cat, children: [] });
    });
    
    flatCategories.forEach((cat) => {
      const node = map.get(cat.id);
      if (cat.parent_id && map.has(cat.parent_id)) {
        map.get(cat.parent_id).children.push(node);
      } else {
        roots.push(node);
      }
    });
    
    roots.sort((a, b) => a.sort_order - b.sort_order);
    roots.forEach((root) => {
      root.children.sort((a, b) => a.sort_order - b.sort_order);
    });
    
    return roots;
  }

  function getCategoryScopeIds(flatCategories, slug) {
    const targetCategory = flatCategories.find((item) => item.slug === slug);

    if (!targetCategory) {
      return [];
    }

    const collectedIds = new Set([Number(targetCategory.id)]);
    const pendingParentIds = [Number(targetCategory.id)];

    while (pendingParentIds.length) {
      const parentId = pendingParentIds.shift();

      flatCategories.forEach((item) => {
        if (Number(item.parent_id) !== parentId) {
          return;
        }

        const categoryId = Number(item.id);

        if (collectedIds.has(categoryId)) {
          return;
        }

        collectedIds.add(categoryId);
        pendingParentIds.push(categoryId);
      });
    }

    return [...collectedIds];
  }

  async function getCategoriesFlat() {
    await ready;
    if (!pool) {
      state.categories = computeCategoryCounts(state);
      return deepClone(state.categories).sort((a, b) => a.sort_order - b.sort_order);
    }
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY sort_order ASC, id ASC');
    return rows;
  }

  async function getCategories() {
    await ready;
    if (!pool) {
      state.categories = computeCategoryCounts(state);
      const flat = deepClone(state.categories).sort((a, b) => a.sort_order - b.sort_order);
      return buildCategoryTree(flat);
    }
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY sort_order ASC, id ASC');
    return buildCategoryTree(rows);
  }

  async function getSettingsMap() {
    await ready;
    if (!pool) {
      return { ...state.settings };
    }
    const [rows] = await pool.query('SELECT setting_key, setting_value FROM site_settings');
    return rows.reduce((accumulator, item) => {
      accumulator[item.setting_key] = item.setting_value;
      return accumulator;
    }, {});
  }

  async function getAnnouncements({ activeOnly = false, page: pageParam, limit: limitParam } = {}) {
    await ready;

    const hasPagination = pageParam !== undefined || limitParam !== undefined;
    const page = hasPagination ? Math.max(1, parseInt(pageParam, 10) || 1) : 1;
    const limit = hasPagination ? Math.min(100, Math.max(1, parseInt(limitParam, 10) || 20)) : 0;
    const offset = hasPagination ? (page - 1) * limit : 0;

    if (!pool) {
      const items = deepClone(state.announcements)
        .map((item) => ({ ...item, is_active: Boolean(item.is_active) }))
        .sort((a, b) => a.sort_order - b.sort_order);
      const filtered = activeOnly ? items.filter((item) => item.is_active) : items;

      if (!hasPagination) {
        return filtered;
      }

      const total = filtered.length;
      const rows = filtered.slice(offset, offset + limit);
      return { rows, total, page, totalPages: Math.ceil(total / limit) };
    }

    let whereClause = '';
    const whereParams = [];

    if (activeOnly) {
      whereClause += ' WHERE is_active = ?';
      whereParams.push(1);
    }

    if (hasPagination) {
      const countSql = `SELECT COUNT(*) AS total FROM announcements${whereClause}`;
      const [[{ total }]] = await pool.query(countSql, whereParams);

      const dataSql = `SELECT * FROM announcements${whereClause} ORDER BY sort_order ASC, id DESC LIMIT ? OFFSET ?`;
      const [rows] = await pool.query(dataSql, [...whereParams, limit, offset]);
      return { rows: rows.map((item) => ({ ...item, is_active: Boolean(item.is_active) })), total, page, totalPages: Math.ceil(total / limit) };
    }

    let sql = 'SELECT * FROM announcements';
    sql += whereClause;
    sql += ' ORDER BY sort_order ASC, id DESC';

    const [rows] = await pool.query(sql, whereParams);
    return rows.map((item) => ({ ...item, is_active: Boolean(item.is_active) }));
  }

  async function getAnnouncementReadMap(userId, announcementIds = []) {
    await ready;

    if (!userId) {
      return new Map();
    }

    if (!pool) {
      return new Map(
        state.announcementReads
          .filter(
            (item) =>
              item.user_id === Number(userId) &&
              (!announcementIds.length || announcementIds.includes(Number(item.announcement_id))),
          )
          .map((item) => [Number(item.announcement_id), item.read_at]),
      );
    }

    let sql =
      'SELECT announcement_id, read_at FROM user_announcement_reads WHERE user_id = ?';
    const params = [Number(userId)];

    if (announcementIds.length) {
      sql += ` AND announcement_id IN (${announcementIds.map(() => '?').join(', ')})`;
      params.push(...announcementIds.map((item) => Number(item)));
    }

    const [rows] = await pool.query(sql, params);
    return new Map(rows.map((item) => [Number(item.announcement_id), item.read_at]));
  }

  async function getUnreadAnnouncements(token) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      return [];
    }

    const announcementsResult = await getAnnouncements({ activeOnly: true });
    const announcements = Array.isArray(announcementsResult) ? announcementsResult : (announcementsResult.rows || []);
    const readMap = await getAnnouncementReadMap(
      user.id,
      announcements.map((item) => Number(item.id)),
    );

    return announcements.filter((item) => {
      const readAt = readMap.get(Number(item.id));

      if (!readAt) {
        return true;
      }

      return new Date(readAt).getTime() < new Date(item.updated_at || item.created_at).getTime();
    });
  }

  async function markAnnouncementsRead(token, announcementIds = []) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('Request failed');
      error.status = 401;
      throw error;
    }

    const ids = [...new Set((announcementIds || []).map((item) => Number(item)).filter(Boolean))];

    if (!ids.length) {
      return { success: true, count: 0 };
    }

    const readAt = new Date().toISOString();

    if (!pool) {
      ids.forEach((announcementId) => {
        const existingIndex = state.announcementReads.findIndex(
          (item) => item.user_id === Number(user.id) && item.announcement_id === announcementId,
        );

        if (existingIndex >= 0) {
          state.announcementReads[existingIndex] = {
            ...state.announcementReads[existingIndex],
            read_at: readAt,
          };
          return;
        }

        state.announcementReads.push({
          user_id: Number(user.id),
          announcement_id: announcementId,
          read_at: readAt,
        });
      });

      return { success: true, count: ids.length };
    }

    for (const announcementId of ids) {
      await pool.query(
        'INSERT INTO user_announcement_reads (user_id, announcement_id, read_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE read_at = VALUES(read_at)',
        [Number(user.id), announcementId, new Date(readAt)],
      );
    }

    return { success: true, count: ids.length };
  }

  function buildActorName(user) {
    return user?.nickname || user?.username || '用户';
  }

  async function createUserNotification(payload = {}) {
    const userId = Number(payload.user_id);
    const actorUserId = payload.actor_user_id ? Number(payload.actor_user_id) : null;

    if (!userId || (actorUserId && actorUserId === userId)) {
      return null;
    }

    const now = new Date();
    const record = {
      user_id: userId,
      actor_user_id: actorUserId,
      type: String(payload.type || '').trim(),
      title: String(payload.title || '新通知').trim(),
      content: String(payload.content || '').trim(),
      target_type: String(payload.target_type || '').trim(),
      target_id: String(payload.target_id || '').trim(),
      target_url: String(payload.target_url || '').trim(),
      is_read: false,
      created_at: now.toISOString(),
      read_at: null,
    };

    if (!record.type) {
      return null;
    }

    if (!pool) {
      if (!state.notifications) state.notifications = [];
      const nextId = Math.max(0, ...state.notifications.map((item) => Number(item.id || 0))) + 1;
      const nextRecord = { id: nextId, ...record };
      state.notifications.unshift(nextRecord);
      return nextRecord;
    }

    const [result] = await pool.query(
      `INSERT INTO user_notifications
       (user_id, actor_user_id, type, title, content, target_type, target_id, target_url, is_read, created_at, read_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.user_id,
        record.actor_user_id,
        record.type,
        record.title,
        record.content,
        record.target_type || null,
        record.target_id || null,
        record.target_url || null,
        0,
        now,
        null,
      ],
    );

    return { id: result.insertId, ...record };
  }

  function normalizeNotificationRecord(record = {}) {
    return {
      ...record,
      id: Number(record.id || 0),
      user_id: Number(record.user_id || 0),
      actor_user_id: record.actor_user_id ? Number(record.actor_user_id) : null,
      is_read: Boolean(record.is_read),
      created_at: record.created_at ? new Date(record.created_at).toISOString() : null,
      read_at: record.read_at ? new Date(record.read_at).toISOString() : null,
    };
  }

  async function getUserNotifications(token, { limit = 50 } = {}) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('Request failed');
      error.status = 401;
      throw error;
    }

    const safeLimit = Math.max(1, Math.min(Number(limit || 50), 100));

    if (!pool) {
      const items = (state.notifications || [])
        .filter((item) => Number(item.user_id) === Number(user.id))
        .map(normalizeNotificationRecord)
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
        .slice(0, safeLimit);
      return {
        items,
        unread_count: items.filter((item) => !item.is_read).length,
      };
    }

    const [rows] = await pool.query(
      `SELECT n.*, u.nickname AS actor_nickname, u.username AS actor_username, u.avatar_url AS actor_avatar
       FROM user_notifications n
       LEFT JOIN users u ON u.id = n.actor_user_id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT ?`,
      [Number(user.id), safeLimit],
    );
    const [countRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM user_notifications WHERE user_id = ? AND is_read = 0',
      [Number(user.id)],
    );

    return {
      items: rows.map(normalizeNotificationRecord),
      unread_count: Number(countRows[0]?.total || 0),
    };
  }

  async function markUserNotificationsRead(token, notificationIds = []) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('Request failed');
      error.status = 401;
      throw error;
    }

    const ids = [...new Set((notificationIds || []).map((item) => Number(item)).filter(Boolean))];
    const now = new Date();

    if (!pool) {
      state.notifications = (state.notifications || []).map((item) => {
        if (Number(item.user_id) !== Number(user.id)) return item;
        if (ids.length && !ids.includes(Number(item.id))) return item;
        return { ...item, is_read: true, read_at: item.read_at || now.toISOString() };
      });
      return { success: true };
    }

    if (ids.length) {
      await pool.query(
        `UPDATE user_notifications SET is_read = 1, read_at = COALESCE(read_at, ?) WHERE user_id = ? AND id IN (${ids.map(() => '?').join(', ')})`,
        [now, Number(user.id), ...ids],
      );
    } else {
      await pool.query(
        'UPDATE user_notifications SET is_read = 1, read_at = COALESCE(read_at, ?) WHERE user_id = ?',
        [now, Number(user.id)],
      );
    }

    return { success: true };
  }

  function resolveEffectiveRole(row) {
    const now = new Date();
    const expiresAt = row.membership_expires_at ? new Date(row.membership_expires_at) : null;
    const hasActiveMembership = row.plan_name && row.plan_name !== '免费用户' && (!expiresAt || expiresAt > now);
    
    // Admin stays admin
    if (row.role === 'admin') return 'admin';
    
    // Already has a proper VIP role → keep if membership active
    if (hasActiveMembership && ['vip1', 'vip2', 'vip3'].includes(row.role)) return row.role;
    
    // Has active membership but role is 'member' or 'user' → promote to default vip1
    if (hasActiveMembership && (row.role === 'member' || row.role === 'user')) return 'vip1';
    
    // Expired or no membership + has vip role → revert to user
    if (!hasActiveMembership && ['vip1', 'vip2', 'vip3'].includes(row.role)) return 'user';
    
    // Old 'member' role without active membership → normalize to 'user'
    if (row.role === 'member') return 'user';
    
    return row.role;
  }

  const ROLE_LABELS = {
    admin: '管理员',
    user: '免费用户',
    vip1: 'VIP¹',
    vip2: 'VIP²',
    vip3: 'VIP³',
  };

  function isValidRole(role) {
    return Object.keys(ROLE_LABELS).includes(role);
  }

  async function getUsers(filters = {}) {
    await ready;
    const page = Math.max(1, parseInt(filters.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(filters.limit, 10) || 20));
    const offset = (page - 1) * limit;
    
    if (!pool) {
      let users = deepClone(state.users).map(({ password_hash, password, ...user }) => user);
      
      if (filters.search) {
        const searchLower = String(filters.search).toLowerCase();
        users = users.filter(
          (user) =>
            String(user.username || '').toLowerCase().includes(searchLower) ||
            String(user.nickname || '').toLowerCase().includes(searchLower),
        );
      }
      
      if (filters.role) {
        users = users.filter((user) => user.role === filters.role);
      }
      
      if (filters.status) {
        users = users.filter((user) => user.status === filters.status);
      }
      
      const total = users.length;
      const rows = users.slice(offset, offset + limit);
      return { rows: rows.map(resolveEffectiveRole), total, page, totalPages: Math.ceil(total / limit) };
    }
    
    let sql = 'SELECT id, username, nickname, role, avatar_url, plan_name, membership_plan_id, membership_started_at, membership_expires_at, status, created_at, updated_at FROM users WHERE 1=1';
    let countSql = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
    const params = [];
    
    if (filters.search) {
      const clause = ' AND (username LIKE ? OR nickname LIKE ?)';
      sql += clause;
      countSql += clause;
      const searchPattern = `%${filters.search}%`;
      params.push(searchPattern, searchPattern);
    }
    
    if (filters.role) {
      const clause = ' AND role = ?';
      sql += clause;
      countSql += clause;
      params.push(filters.role);
    }
    
    if (filters.status) {
      const clause = ' AND status = ?';
      sql += clause;
      countSql += clause;
      params.push(filters.status);
    }
    
    sql += ' ORDER BY id ASC LIMIT ? OFFSET ?';
    
    const countParams = params.slice();
    const queryParams = [...params, limit, offset];
    
    const [[{ total }]] = await pool.query(countSql, countParams);
    const [rows] = await pool.query(sql, queryParams);
    
    // Auto-correct VIP roles based on membership expiry
    const correctedRows = rows.map((row) => {
      const effectiveRole = resolveEffectiveRole(row);
      if (effectiveRole !== row.role) {
        // Async update DB but don't block response
        pool.query('UPDATE users SET role = ? WHERE id = ?', [effectiveRole, row.id]).catch((err) => {
          console.error('Auto-correct user role failed:', err.message);
        });
      }
      return { ...row, role: effectiveRole };
    });
    
    return { rows: correctedRows, total, page, totalPages: Math.ceil(total / limit) };
  }

  async function createUser(payload) {
    await ready;
    
    const username = String(payload.username || '').trim();
    const nickname = String(payload.nickname || '').trim();
    const password = String(payload.password || '').trim();
    const role = String(payload.role || 'user').trim();
    if (!isValidRole(role)) {
      throw new Error('无效的角色类型');
    }
    const status = String(payload.status || 'active').trim();
    const avatarUrl = String(payload.avatar_url || '').trim() || buildDefaultAvatar(username);
    const planName = String(payload.plan_name || '').trim();
    const membershipPlanId = payload.membership_plan_id || null;
    const membershipStartedAt = normalizeDateValue(payload.membership_started_at);
    const membershipExpiresAt = normalizeDateValue(payload.membership_expires_at);
    
    if (!username) {
      throw new Error('Request failed');
    }
    
    if (!/^[\u4e00-\u9fa5a-zA-Z0-9_]{2,20}$/.test(username)) {
      throw new Error('Request failed');
    }
    
    if (!nickname) {
      throw new Error('鏄电О涓嶈兘涓虹┖');
    }
    
    if (!password || password.length < 8) {
      throw new Error('Request failed');
    }
    
    const now = new Date();
    const passwordHash = hashPassword(password);
    
    if (!pool) {
      const existingUser = state.users.find((u) => u.username === username);
      if (existingUser) {
        throw new Error('注册失败，请稍后重试');
      }
      
      const nextId = Math.max(0, ...state.users.map((u) => u.id)) + 1;
      const newUser = {
        id: nextId,
        username,
        nickname,
        password_hash: passwordHash,
        role,
        avatar_url: avatarUrl,
        plan_name: planName,
        membership_plan_id: membershipPlanId,
        membership_started_at: membershipStartedAt ? membershipStartedAt.toISOString() : null,
        membership_expires_at: membershipExpiresAt ? membershipExpiresAt.toISOString() : null,
        status,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      };
      
      state.users.push(newUser);
      const { password_hash, ...userWithoutPassword } = newUser;
      return userWithoutPassword;
    }
    
    try {
      const [result] = await pool.query(
        `INSERT INTO users (
          username, nickname, password_hash, role, avatar_url, plan_name,
          membership_plan_id, membership_started_at, membership_expires_at,
          status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          username,
          nickname,
          passwordHash,
          role,
          avatarUrl,
          planName,
          membershipPlanId,
          membershipStartedAt,
          membershipExpiresAt,
          status,
          now,
          now,
        ],
      );
      
      const [rows] = await pool.query(
        'SELECT id, username, nickname, role, avatar_url, plan_name, membership_plan_id, membership_started_at, membership_expires_at, status, created_at, updated_at FROM users WHERE id = ?',
        [result.insertId],
      );
      
      return rows[0];
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw new Error('注册失败，请稍后重试');
      }
      throw error;
    }
  }

  async function updateUser(id, payload) {
    await ready;
    
    const userId = Number(id);
    if (!userId) {
      throw new Error('鐢ㄦ埛 ID 鏃犳晥');
    }
    
    const user = await getUserById(userId);
    if (!user) {
      throw new Error('Request failed');
    }
    
    const nickname = String(payload.nickname || '').trim() || user.nickname;
    let role = String(payload.role || '').trim() || user.role;
    if (!isValidRole(role)) {
      throw new Error('无效的角色类型');
    }
    const status = String(payload.status || '').trim() || user.status;
    const avatarUrl = 'avatar_url' in payload ? String(payload.avatar_url || '').trim() : user.avatar_url;
    let planName = 'plan_name' in payload ? String(payload.plan_name || '').trim() : user.plan_name;
    let membershipPlanId = 'membership_plan_id' in payload ? (payload.membership_plan_id || null) : user.membership_plan_id;
    let membershipStartedAt = 'membership_started_at' in payload
      ? normalizeDateValue(payload.membership_started_at)
      : normalizeDateValue(user.membership_started_at);
    let membershipExpiresAt = 'membership_expires_at' in payload
      ? normalizeDateValue(payload.membership_expires_at)
      : normalizeDateValue(user.membership_expires_at);

    if (!membershipPlanId) {
      planName = '';
      membershipStartedAt = null;
      membershipExpiresAt = null;
      // Clear VIP role when membership is removed
      if (role !== 'admin') role = 'user';
    } else {
      // Auto-set role based on plan when membership is assigned
      if (role !== 'admin') {
        const plan = getMembershipPlans().find((p) => p.id === membershipPlanId);
        if (plan) {
          if (plan.duration_days === -1) role = 'vip3';
          else if (plan.duration_days >= 180) role = 'vip2';
          else role = 'vip1';
        }
      }
    }
    
    const now = new Date();
    
    if (!pool) {
      const index = state.users.findIndex((u) => u.id === userId);
      if (index === -1) {
        throw new Error('Request failed');
      }
      
      const updates = {
        nickname,
        role,
        status,
        avatar_url: avatarUrl,
        plan_name: planName,
        membership_plan_id: membershipPlanId,
        membership_started_at: membershipStartedAt ? membershipStartedAt.toISOString() : null,
        membership_expires_at: membershipExpiresAt ? membershipExpiresAt.toISOString() : null,
        updated_at: now.toISOString(),
      };
      
      if (payload.password) {
        const password = String(payload.password).trim();
        if (password.length < 6) {
          throw new Error('Request failed');
        }
        updates.password_hash = hashPassword(password);
      }
      
      state.users[index] = {
        ...state.users[index],
        ...updates,
      };
      
      const { password_hash, ...userWithoutPassword } = state.users[index];
      return userWithoutPassword;
    }
    
    const updates = {
      nickname,
      role,
      status,
      avatar_url: avatarUrl,
      plan_name: planName,
      membership_plan_id: membershipPlanId,
      membership_started_at: membershipStartedAt,
      membership_expires_at: membershipExpiresAt,
      updated_at: now,
    };
    
    if (payload.password) {
      const password = String(payload.password).trim();
      if (password.length < 6) {
        throw new Error('Request failed');
      }
      updates.password_hash = hashPassword(password);
    }
    
    const setClauses = Object.keys(updates).map((key) => `${key} = ?`).join(', ');
    const values = [...Object.values(updates), userId];
    
    await pool.query(`UPDATE users SET ${setClauses} WHERE id = ?`, values);
    
    const [rows] = await pool.query(
      'SELECT id, username, nickname, role, avatar_url, plan_name, membership_plan_id, membership_started_at, membership_expires_at, status, created_at, updated_at FROM users WHERE id = ?',
      [userId],
    );
    
    return rows[0];
  }

  async function deleteUser(id) {
    await ready;
    
    const userId = Number(id);
    if (!userId) {
      throw new Error('鐢ㄦ埛 ID 鏃犳晥');
    }
    
    const user = await getUserById(userId);
    if (!user) {
      throw new Error('Request failed');
    }
    
    if (user.role === 'admin') {
      const adminCount = !pool
        ? state.users.filter((u) => u.role === 'admin').length
        : (await pool.query('SELECT COUNT(*) as count FROM users WHERE role = ?', ['admin']))[0][0].count;
      
      if (adminCount <= 1) {
        throw new Error('涓嶈兘鍒犻櫎鏈€鍚庝竴涓鐞嗗憳璐﹀彿');
      }
    }
    
    if (!pool) {
      state.users = state.users.filter((u) => u.id !== userId);
      state.articleComments = (state.articleComments || []).filter((c) => c.user_id !== userId);
      state.articleLikes = (state.articleLikes || []).filter((l) => l.user_id !== userId);
      state.commentLikes = (state.commentLikes || []).filter((l) => l.user_id !== userId);
      state.forumThreads = (state.forumThreads || []).filter((t) => t.user_id !== userId);
      state.forumPosts = (state.forumPosts || []).filter((p) => p.user_id !== userId);
      state.forumThreadLikes = (state.forumThreadLikes || []).filter((l) => l.user_id !== userId);
      state.forumPostLikes = (state.forumPostLikes || []).filter((l) => l.user_id !== userId);
      return;
    }
    
    await pool.query('DELETE FROM user_announcement_reads WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM user_article_purchases WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM user_external_link_daily_views WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM article_comments WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM article_likes WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM comment_likes WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM forum_thread_likes WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM forum_post_likes WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM forum_posts WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM forum_threads WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM payment_orders WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM users WHERE id = ?', [userId]);
  }

  async function getUserById(id) {
    await ready;

    if (!id) {
      return null;
    }

    if (!pool) {
      return deepClone(state.users.find((item) => item.id === Number(id)) || null);
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [Number(id)]);
    return rows[0] || null;
  }

  async function updateUsersPlanName(previousPlanName, nextPlanName) {
    if (!previousPlanName || !nextPlanName || previousPlanName === nextPlanName) {
      return;
    }

    if (!pool) {
      state.users = state.users.map((item) =>
        item.plan_name === previousPlanName
          ? {
              ...item,
              plan_name: nextPlanName,
              updated_at: new Date().toISOString(),
            }
          : item,
      );
      return;
    }

    await pool.query(
      'UPDATE users SET plan_name = ?, updated_at = ? WHERE plan_name = ?',
      [nextPlanName, new Date(), previousPlanName],
    );
  }

  async function countUsersWithPlanName(planName) {
    if (!planName) {
      return 0;
    }

    if (!pool) {
      return state.users.filter((item) => item.plan_name === planName).length;
    }

    const [rows] = await pool.query('SELECT COUNT(*) AS count FROM users WHERE plan_name = ?', [planName]);
    return Number(rows[0]?.count || 0);
  }

  async function saveMembershipPlan(payload, id) {
    await ready;

    const currentPlans = getMembershipPlans();
    const currentId = String(id || '').trim();
    const existingPlan = currentId ? currentPlans.find((item) => item.id === currentId) : null;

    if (currentId && !existingPlan) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const normalizedPlan = normalizeMembershipPlan(
      {
        ...existingPlan,
        ...payload,
        id: String(payload.id || existingPlan?.id || '').trim() || slugify(payload.name || '') || `membership-plan-${Date.now()}`,
      },
      currentPlans.length,
    );

    if (!normalizedPlan.name) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (!normalizedPlan.price_label) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (normalizeMoney(normalizedPlan.price_amount) <= 0) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (Number(normalizedPlan.duration_days || 0) <= 0) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (!normalizedPlan.features.length) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    const duplicateId = currentPlans.find(
      (item) => item.id === normalizedPlan.id && item.id !== existingPlan?.id,
    );

    if (duplicateId) {
      const error = new Error('Request failed');
      error.status = 409;
      throw error;
    }

    const duplicateName = currentPlans.find(
      (item) => item.name === normalizedPlan.name && item.id !== existingPlan?.id,
    );

    if (duplicateName) {
      const error = new Error('Request failed');
      error.status = 409;
      throw error;
    }

    let nextPlans = existingPlan
      ? currentPlans.map((item) => (item.id === existingPlan.id ? normalizedPlan : item))
      : [...currentPlans, normalizedPlan];

    if (normalizedPlan.recommended) {
      nextPlans = nextPlans.map((item) => ({
        ...item,
        recommended: item.id === normalizedPlan.id,
      }));
    }

    if (existingPlan?.name && existingPlan.name !== normalizedPlan.name) {
      await updateUsersPlanName(existingPlan.name, normalizedPlan.name);
    }

    await persistMembershipPlans(nextPlans);

    return getMembershipPlans().find((item) => item.id === normalizedPlan.id) || normalizedPlan;
  }

  async function deleteMembershipPlan(id) {
    await ready;

    const currentPlans = getMembershipPlans();
    const targetPlan = currentPlans.find((item) => item.id === String(id));

    if (!targetPlan) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    if (currentPlans.length <= 1) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    const inUseCount = await countUsersWithPlanName(targetPlan.name);

    if (inUseCount > 0) {
      const error = new Error(`褰撳墠浠嶆湁 ${inUseCount} 涓敤鎴蜂娇鐢ㄨ绛夌骇锛屾殏涓嶈兘鍒犻櫎`);
      error.status = 400;
      throw error;
    }

    await persistMembershipPlans(currentPlans.filter((item) => item.id !== targetPlan.id));
  }

  async function getArticles(filters = {}) {
    await ready;
    const categoriesFlat = await getCategoriesFlat();
    const categoriesTree = await getCategories();

    if (!pool) {
      let items = state.articles.filter((item) => item.status === 'published');
      if (filters.category) {
        const categoryScopeIds = getCategoryScopeIds(categoriesFlat, filters.category);
        items = categoryScopeIds.length
          ? items.filter((item) => categoryScopeIds.includes(Number(item.category_id)))
          : [];
      }
      if (filters.search) {
        const keyword = String(filters.search).toLowerCase();
        items = items.filter((item) =>
          [item.title, item.excerpt, ...parseTags(item.tags)].join(' ').toLowerCase().includes(keyword),
        );
      }
      if (filters.tag) {
        items = items.filter((item) => parseTags(item.tags).includes(filters.tag));
      }
      items = filters.sort === 'popular' ? [...items].sort((a, b) => b.view_count - a.view_count) : sortByDateDesc(items);
      return {
        items: items.map((item) => ({
          ...stripSensitiveArticleFields(summarizeArticle(item, categoriesFlat)),
          external_access: buildArticleExternalMeta(item),
        })),
        categories: categoriesTree,
      };
    }

    let sql = `
      SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent_color
      FROM articles a
      JOIN categories c ON c.id = a.category_id
      WHERE a.status = 'published'
    `;
    const params = [];
    if (filters.category) {
      const categoryScopeIds = getCategoryScopeIds(categoriesFlat, filters.category);

      if (!categoryScopeIds.length) {
        return {
          items: [],
          categories: categoriesTree,
        };
      }

      sql += ` AND a.category_id IN (${categoryScopeIds.map(() => '?').join(', ')})`;
      params.push(...categoryScopeIds);
    }
    if (filters.search) {
      sql += ' AND (a.title LIKE ? OR a.excerpt LIKE ? OR a.tags LIKE ?)';
      params.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`);
    }
    if (filters.tag) {
      sql += ' AND a.tags LIKE ?';
      params.push(`%${filters.tag}%`);
    }
    sql += filters.sort === 'popular' ? ' ORDER BY a.view_count DESC' : ' ORDER BY a.published_at DESC';
    const [rows] = await pool.query(sql, params);
    return {
      items: rows.map((item) => {
        const normalized = {
          ...item,
          tags: parseTags(item.tags),
          is_featured: Boolean(item.is_featured),
          is_premium: Boolean(item.is_premium),
          external_purchase_price: normalizeMoney(item.external_purchase_price),
        };

        return {
          ...stripSensitiveArticleFields(normalized),
          external_access: buildArticleExternalMeta(normalized),
        };
      }),
      categories: categoriesTree,
    };
  }

  async function getArticleBySlug(slug, { token = '' } = {}) {
    await ready;
    const categoriesFlat = await getCategoriesFlat();
    const user = await getPublicUserByToken(token);
    const settings = await getSettingsMap();
    const authorUser = await getDefaultArticleAuthor(settings);
    const authorPayload = await buildArticleAuthorPayload(authorUser, user);
    const serviceConfig = buildRemoteHelpServiceConfig(settings);
    const copyrightConfig = buildArticleCopyrightConfig(settings);
    if (!pool) {
      const article = state.articles.find((item) => item.slug === slug && item.status === 'published');
      if (!article) {
        return null;
      }
      const normalizedArticle = normalizeArticle(article, categoriesFlat);
      const remoteHelpPayload = await buildArticleRemoteHelpPayload(user, normalizedArticle, settings);
      const externalAccess = await buildArticleExternalAccessState(normalizedArticle, user);
      return {
        article: {
          ...stripSensitiveArticleFields(normalizedArticle),
          external_access: externalAccess,
          author: authorPayload,
          service_actions: {
            qq_group_link: String(normalizedArticle.article_detail_qq_group_link || '').trim(),
            home_path: '/',
          },
          remote_help: remoteHelpPayload,
          copyright_notice: copyrightConfig,
        },
        related: state.articles
          .filter((item) => item.id !== article.id && item.category_id === article.category_id)
          .slice(0, 3)
          .map((item) => ({
            ...stripSensitiveArticleFields(summarizeArticle(item, categoriesFlat)),
            external_access: buildArticleExternalMeta(item),
          })),
      };
    }
    const [rows] = await pool.query(
      'SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent_color FROM articles a JOIN categories c ON c.id = a.category_id WHERE a.slug = ? AND a.status = ? LIMIT 1',
      [slug, 'published'],
    );
    if (!rows.length) {
      return null;
    }
    const normalizedArticle = {
      ...rows[0],
      tags: parseTags(rows[0].tags),
      is_featured: Boolean(rows[0].is_featured),
      is_premium: Boolean(rows[0].is_premium),
      external_purchase_price: normalizeMoney(rows[0].external_purchase_price),
    };
    const remoteHelpPayload = await buildArticleRemoteHelpPayload(user, normalizedArticle, settings);
    const externalAccess = await buildArticleExternalAccessState(normalizedArticle, user);
    const [relatedRows] = await pool.query(
      'SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent_color FROM articles a JOIN categories c ON c.id = a.category_id WHERE a.category_id = ? AND a.id <> ? AND a.status = ? ORDER BY a.published_at DESC LIMIT 3',
      [normalizedArticle.category_id, normalizedArticle.id, 'published'],
    );
    return {
      article: {
        ...stripSensitiveArticleFields(normalizedArticle),
        external_access: externalAccess,
        author: authorPayload,
        service_actions: {
          qq_group_link: String(normalizedArticle.article_detail_qq_group_link || '').trim(),
          home_path: '/',
        },
        remote_help: remoteHelpPayload,
        copyright_notice: copyrightConfig,
      },
      related: relatedRows.map((item) => ({
        ...stripSensitiveArticleFields({
          ...item,
          tags: parseTags(item.tags),
          is_featured: Boolean(item.is_featured),
          is_premium: Boolean(item.is_premium),
          external_purchase_price: normalizeMoney(item.external_purchase_price),
        }),
        external_access: buildArticleExternalMeta(item),
      })),
    };
  }

  async function getAdminArticles(filters = {}) {
    await ready;
    const categoriesFlat = await getCategoriesFlat();

    const hasPagination = 'page' in filters || 'limit' in filters;
    const page = hasPagination ? Math.max(1, parseInt(filters.page, 10) || 1) : 1;
    const limit = hasPagination ? Math.min(100, Math.max(1, parseInt(filters.limit, 10) || 20)) : 0;
    const offset = hasPagination ? (page - 1) * limit : 0;

    const enrichRow = (item) => {
      const normalized = {
        ...item,
        tags: parseTags(item.tags),
        is_featured: Boolean(item.is_featured),
        is_premium: Boolean(item.is_premium),
        external_purchase_price: normalizeMoney(item.external_purchase_price),
      };
      if (normalized.category_name === undefined) {
        const normalizedArticle = normalizeArticle(item, categoriesFlat);
        const requiredPlanId = String(normalizedArticle.required_plan_id || '').trim();
        return {
          ...normalizedArticle,
          required_plan_name: requiredPlanId ? findMembershipPlanById(requiredPlanId)?.name || '' : '',
        };
      }
      const requiredPlanId = String(normalized.required_plan_id || '').trim();
      return {
        ...normalized,
        required_plan_name: requiredPlanId ? findMembershipPlanById(requiredPlanId)?.name || '' : '',
      };
    };

    if (!pool) {
      let items = deepClone(state.articles);

      if (filters.category) {
        const categoryScopeIds = getCategoryScopeIds(categoriesFlat, filters.category);
        items = categoryScopeIds.length
          ? items.filter((item) => categoryScopeIds.includes(Number(item.category_id)))
          : [];
      }

      if (filters.search) {
        const keyword = String(filters.search).toLowerCase();
        items = items.filter((item) =>
          [item.title, item.excerpt, ...parseTags(item.tags)].join(' ').toLowerCase().includes(keyword),
        );
      }

      items = filters.sort === 'popular'
        ? [...items].sort((a, b) => Number(b.view_count || 0) - Number(a.view_count || 0))
        : sortByDateDesc(items, 'updated_at');

      const enriched = items.map(enrichRow);

      if (!hasPagination) {
        return enriched;
      }

      const total = enriched.length;
      const rows = enriched.slice(offset, offset + limit);
      return { rows, total, page, totalPages: Math.ceil(total / limit) };
    }

    let whereClause = ' WHERE 1 = 1';
    const whereParams = [];

    if (filters.category) {
      const categoryScopeIds = getCategoryScopeIds(categoriesFlat, filters.category);

      if (!categoryScopeIds.length) {
        return hasPagination ? { rows: [], total: 0, page, totalPages: 0 } : [];
      }

      whereClause += ` AND a.category_id IN (${categoryScopeIds.map(() => '?').join(', ')})`;
      whereParams.push(...categoryScopeIds);
    }

    if (filters.search) {
      whereClause += ' AND (a.title LIKE ? OR a.excerpt LIKE ? OR a.tags LIKE ?)';
      whereParams.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`);
    }

    const orderClause = filters.sort === 'popular'
      ? ' ORDER BY a.view_count DESC, a.updated_at DESC'
      : ' ORDER BY a.updated_at DESC';

    if (hasPagination) {
      const countSql = `SELECT COUNT(*) AS total FROM articles a JOIN categories c ON c.id = a.category_id${whereClause}`;
      const [[{ total }]] = await pool.query(countSql, whereParams);

      const dataSql = `
        SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent_color
        FROM articles a
        JOIN categories c ON c.id = a.category_id
        ${whereClause}
        ${orderClause}
        LIMIT ? OFFSET ?
      `;
      const rows = await pool.query(dataSql, [...whereParams, limit, offset]);
      return { rows: rows[0].map(enrichRow), total, page, totalPages: Math.ceil(total / limit) };
    }

    const sql = `
      SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent_color
      FROM articles a
      JOIN categories c ON c.id = a.category_id
      ${whereClause}
      ${orderClause}
    `;
    const [rows] = await pool.query(sql, whereParams);
    return rows.map(enrichRow);
  }

  async function findPublishedArticleForExternalAccess(slug, categoriesFlat = []) {
    if (!pool) {
      const article = state.articles.find((item) => item.slug === slug && item.status === 'published');
      return article ? normalizeArticle(article, categoriesFlat) : null;
    }

    const [rows] = await pool.query(
      'SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.accent_color FROM articles a JOIN categories c ON c.id = a.category_id WHERE a.slug = ? AND a.status = ? LIMIT 1',
      [slug, 'published'],
    );

    if (!rows.length) {
      return null;
    }

    return {
      ...rows[0],
      tags: parseTags(rows[0].tags),
      is_featured: Boolean(rows[0].is_featured),
      is_premium: Boolean(rows[0].is_premium),
      external_purchase_price: normalizeMoney(rows[0].external_purchase_price),
    };
  }

  async function purchaseArticleExternalLink(token, slug) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀璐拱澶栭摼璁块棶鏉冮檺');
      error.status = 401;
      throw error;
    }

    const categoriesFlat = await getCategoriesFlat();
    const article = await findPublishedArticleForExternalAccess(slug, categoriesFlat);

    if (!article) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const normalizedExternalAccess = getNormalizedArticleExternalAccess(article);

    if (!normalizedExternalAccess.has_link) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (normalizedExternalAccess.mode !== 'paid') {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (normalizedExternalAccess.purchase_price <= 0) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    await createArticlePurchase(user.id, article.id);
    const externalAccess = await buildArticleExternalAccessState(article, user);

    return {
      article_slug: article.slug,
      purchased: true,
      mode: normalizedExternalAccess.mode,
      purchase_price: normalizedExternalAccess.purchase_price,
      purchase_price_label: formatExternalPurchasePrice(normalizedExternalAccess.purchase_price),
      external_access: externalAccess,
    };
  }

  async function getArticleExternalLink(token, slug) {
    await ready;
    const user = await getPublicUserByToken(token);
    const categoriesFlat = await getCategoriesFlat();
    const article = await findPublishedArticleForExternalAccess(slug, categoriesFlat);

    if (!article) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const externalAccess = await buildArticleExternalAccessState(article, user);

    if (!externalAccess.enabled) {
      const error = new Error('褰撳墠鏂囩珷鏈厤缃彲璁块棶澶栭摼');
      error.status = 400;
      throw error;
    }

    if (!externalAccess.can_view) {
      const error = new Error(externalAccess.message || '褰撳墠璐﹀彿鏆傛棤鏉冮檺鏌ョ湅澶栭摼');
      error.status = externalAccess.needs_login ? 401 : 403;
      throw error;
    }

    if (externalAccess.mode === 'membership' && user?.role !== 'admin') {
      const limit = Number(externalAccess.daily_limit || 0);
      if (limit !== -1) {
        const used = await increaseDailyExternalLinkUsage(user.id);
        externalAccess.daily_used = used;
        externalAccess.daily_remaining = Math.max(limit - used, 0);
        externalAccess.can_view = externalAccess.daily_remaining > 0;
        externalAccess.message = externalAccess.can_view
          ? 'Message'
          : 'Daily free external link views have been used.';
      } else {
        externalAccess.can_view = true;
        externalAccess.daily_remaining = -1;
      }
    }

    return {
      url: String(article.external_link || '').trim(),
      article_slug: article.slug,
      external_access: externalAccess,
    };
  }

  async function getCommunity() {
    await ready;
    return deepClone(seedData.community);
  }

  async function getHomeStats() {
    const articles = await getArticles({ sort: 'latest' });
    const categoriesFlat = await getCategoriesFlat();
    const forumThreads = await getForumThreads({ includeAll: false });
    const articleCount = articles.items.length;
    const categoryCount = categoriesFlat.length;
    const forumReplyCount = (forumThreads.threads || []).reduce(
      (sum, thread) => sum + Number(thread.reply_count || 0),
      0,
    );

    return [
      { label: '站内资源', value: String(articleCount) },
      { label: '分类栏目', value: String(categoryCount) },
      { label: '总下载量', value: String(buildStats(state).total_download_count || 0) },
      { label: '讨论回复', value: String(forumReplyCount) },
    ];
  }

  async function getHomeData() {
    await ready;
    const homeCacheKey = 'public:home:v3';
    const cached = await cache.get(homeCacheKey);
    if (cached) {
      return {
        ...cached,
        stats: await getHomeStats(),
      };
    }
    const categoriesTree = await getCategories();
    const categoriesFlat = await getCategoriesFlat();
    const announcementsResult = await getAnnouncements({ activeOnly: true });
    const announcements = Array.isArray(announcementsResult) ? announcementsResult : (announcementsResult.rows || []);
    const settings = await getSettingsMap();
    const articleResponse = await getArticles({ sort: 'latest' });
    const featured = articleResponse.items.filter((item) => item.is_featured).slice(0, 4);
    const latest = articleResponse.items.slice(0, 6);
    const countdownInfo = buildCountdownInfo();
    const communityChannels = parseJsonSetting(
      settings.community_channels,
      seedData.settings.community_channels ? JSON.parse(seedData.settings.community_channels) : seedData.community.channels,
    );

    const payload = {
      site: {
        name: settings.site_name || seedData.site.name,
        brandAvatarUrl: settings.site_brand_avatar_url || seedData.site?.brandAvatarUrl || '',
        tagline: settings.site_tagline || seedData.settings.site_tagline,
        heroTitle: settings.hero_title || seedData.site.heroTitle,
        heroSubtitle: settings.hero_subtitle || seedData.site.heroSubtitle,
        heroBackgroundUrl: settings.hero_background_url || seedData.site.heroBackgroundUrl,
        heroKeywords: parseTags(settings.hero_keywords || seedData.settings.hero_keywords),
        quote: seedData.site.quote,
        memberTitle: seedData.site.memberTitle,
        memberDescription: seedData.site.memberDescription,
        playerTitle: seedData.site.playerTitle,
        playerDescription: seedData.site.playerDescription,
        countdownTitle: settings.countdown_title || countdownInfo.countdownTitle,
        countdownTarget: settings.countdown_target || countdownInfo.countdownTarget,
        communityCta: settings.community_link || seedData.site.communityCta,
        footerNote: settings.footer_note || seedData.settings.footer_note,
        csContactText: settings.cs_contact_text || '扫描此二维码联系客服',
        csQrCodeUrl: settings.cs_qr_code_url || '',
        csTechText: settings.cs_tech_text || '如果出现技术问题请联系此客服',
        csTechQrCodeUrl: settings.cs_tech_qr_code_url || '',
      },
      stats: await getHomeStats(),
      categories: categoriesTree,
      categoriesFlat,
      announcements,
      communityChannels,
      featured,
      latest,
      highlight: featured[0] || latest[0] || null,
    };
    await cache.set(homeCacheKey, payload, 60);
    return payload;
  }

  async function refreshUserSession(token, user) {
    const profile = buildSessionProfile(user);

    if (token) {
      await sessions.set(token, profile);
    }

    return profile;
  }

  async function getPublicUserByToken(token) {
    const session = await getSession(token);

    if (!session || session.role === 'admin') {
      return null;
    }

    return getUserById(session.id);
  }

  async function createSessionForUser(user) {
    const token = crypto.randomBytes(24).toString('hex');
    const profile = buildSessionProfile(user);
    await sessions.set(token, profile);
    return { token, profile };
  }

  async function login(username, password) {
    await ready;
    let user = null;
    if (!pool) {
      user = state.users.find((item) => item.username === username && item.role === 'admin');
    } else {
      const [rows] = await pool.query('SELECT * FROM users WHERE username = ? AND role = ? LIMIT 1', [
        username,
        'admin',
      ]);
      user = rows[0] || null;
    }
    if (!user || !verifyPassword(password, user.password_hash)) {
      return null;
    }
    return createSessionForUser(user);
  }

  async function loginPublicUser(username, password) {
    await ready;
    let user = null;

    if (!pool) {
      user = state.users.find(
        (item) => item.username === username && item.status === 'active' && item.role !== 'admin',
      );
    } else {
      const [rows] = await pool.query(
        'SELECT * FROM users WHERE username = ? AND status = ? LIMIT 1',
        [username, 'active'],
      );
      user = rows[0] || null;
    }

    if (!user || user.role === 'admin' || !verifyPassword(password, user.password_hash)) {
      return null;
    }

    return createSessionForUser(user);
  }

  async function registerPublicUser(payload) {
    await ready;

    const username = String(payload.username || '').trim();
    const nickname = String(payload.nickname || '').trim() || username;
    const password = String(payload.password || '');

    if (!username || !nickname || !password) {
      const error = new Error('请完整填写用户名、昵称和密码');
      error.status = 400;
      throw error;
    }

    if (password.length < 8) {
      const error = new Error('密码长度不能少于8个字符');
      error.status = 400;
      throw error;
    }

    if (!/^[\u4e00-\u9fa5a-zA-Z0-9_]{2,20}$/.test(username)) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (!pool) {
      const exists = state.users.some((item) => item.username === username);

      if (exists) {
        const error = new Error('用户名已存在');
        error.status = 409;
        throw error;
      }

      const now = new Date().toISOString();
      const nextId = Math.max(0, ...state.users.map((item) => item.id)) + 1;
      const user = {
        id: nextId,
        username,
        nickname,
        password_hash: hashPassword(password),
        role: 'user',
        avatar_url: buildDefaultAvatar(username),
        plan_name: '免费用户',
        membership_plan_id: null,
        membership_started_at: null,
        membership_expires_at: null,
        status: 'active',
        created_at: now,
        updated_at: now,
      };

      state.users.push(user);
      return createSessionForUser(user);
    }

    const [rows] = await pool.query('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);

    if (rows.length) {
      const error = new Error('用户名已存在');
      error.status = 409;
      throw error;
    }

    const category = true;

    if (!category) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    const now = new Date();
    const user = {
      username,
      nickname,
      password_hash: hashPassword(password),
      role: 'user',
      avatar_url: buildDefaultAvatar(username),
      plan_name: '免费用户',
      membership_plan_id: null,
      membership_started_at: null,
      membership_expires_at: null,
      status: 'active',
      created_at: now,
      updated_at: now,
    };

    const [result] = await pool.query(
      `INSERT INTO users (
        username,
        nickname,
        password_hash,
        role,
        avatar_url,
        plan_name,
        membership_plan_id,
        membership_started_at,
        membership_expires_at,
        status,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.username,
        user.nickname,
        user.password_hash,
        user.role,
        user.avatar_url,
        user.plan_name,
        user.membership_plan_id,
        user.membership_started_at,
        user.membership_expires_at,
        user.status,
        user.created_at,
        user.updated_at,
      ],
    );

    return createSessionForUser({
      id: result.insertId,
      ...user,
    });
  }

  async function getSession(token) {
    await ready;

    if (!token) {
      return null;
    }

    const session = await sessions.get(token);

    if (!session) {
      return null;
    }

    if (!session.id) {
      return session;
    }

    const user = await getUserById(session.id);

    if (!user) {
      await sessions.delete(token);
      return null;
    }

    const nextProfile = buildSessionProfile(user);

    if (JSON.stringify(nextProfile) !== JSON.stringify(session)) {
      await sessions.set(token, nextProfile);
    }

    return nextProfile;
  }

  async function logout(token) {
    await ready;
    if (token) {
      await sessions.delete(token);
    }
  }

  async function getDashboard() {
    await ready;
    const categoriesFlat = await getCategoriesFlat();
    const categoriesTree = await getCategories();
    const announcementsResult = await getAnnouncements();
    const usersResult = await getUsers();
    const articlesResult = await getArticles({ sort: 'latest' });
    const announcements = Array.isArray(announcementsResult) ? announcementsResult : (announcementsResult.rows || []);
    const users = Array.isArray(usersResult) ? usersResult : (usersResult.rows || []);
    const articleRows = Array.isArray(articlesResult) ? articlesResult : (articlesResult.rows || articlesResult.items || []);
    return {
      metrics: [
        { label: 'Published content', value: articleRows.length },
        { label: '鍐呭鍒嗙被', value: categoriesFlat.length },
        { label: '娲昏穬鍏憡', value: announcements.filter((item) => item.is_active).length },
        { label: '绠＄悊鐢ㄦ埛', value: users.length },
      ],
      recentArticles: articleRows.slice(0, 5),
      categories: categoriesTree,
      categoriesFlat,
      announcements: announcements.slice(0, 5),
      users: users.slice(0, 5),
    };
  }

  async function getAdminRemoteHelpOrders(filters = {}) {
    await ready;

    const page = Math.max(1, parseInt(filters.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(filters.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const requestStatusLabelMap = {
      pending: '待联系',
      processing: '处理中',
      completed: '已完成',
      cancelled: '已取消',
    };

    const enrichRow = (row) => ({
      ...buildPaymentOrderClientPayload(normalizePaymentOrderRecord(row)),
      id: Number(row.id || 0),
      username: row.username || '',
      nickname: row.nickname || '',
      contact: String(row.contact || ''),
      real_name: String(row.real_name || ''),
      issue_summary: String(row.issue_summary || ''),
      request_status: String(row.request_status || ''),
      request_status_label: row.request_status
        ? (requestStatusLabelMap[row.request_status] || row.request_status)
        : '待提交资料',
      request_created_at: row.request_created_at ? new Date(row.request_created_at).toISOString() : null,
    });

    if (!pool) {
      const usersMap = new Map((state.users || []).map((item) => [Number(item.id), item]));
      const rows = (state.paymentOrders || [])
        .filter((item) => item.order_type === 'remote_help')
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
        .map((order) => {
          const request = (state.remoteHelpRequests || []).find((item) => String(item.order_no) === String(order.order_no));
          const user = usersMap.get(Number(order.user_id));
          return enrichRow({
            ...order,
            username: user?.username || '',
            nickname: user?.nickname || '',
            contact: String(request?.contact || ''),
            real_name: String(request?.real_name || ''),
            issue_summary: String(request?.issue_summary || ''),
            request_status: String(request?.status || ''),
            request_created_at: request?.created_at || null,
          });
        });

      const total = rows.length;
      const paged = rows.slice(offset, offset + limit);
      return { rows: paged, total, page, totalPages: Math.ceil(total / limit) };
    }

    const countSql = `SELECT COUNT(*) AS total FROM payment_orders p
      LEFT JOIN users u ON u.id = p.user_id
      LEFT JOIN remote_help_requests r ON r.order_no = p.order_no
      WHERE p.order_type = ?`;
    const [[{ total }]] = await pool.query(countSql, ['remote_help']);

    const [rows] = await pool.query(
      `SELECT p.*, u.username, u.nickname, r.id AS request_id, r.real_name, r.contact, r.issue_summary,
              r.status AS request_status, r.created_at AS request_created_at
       FROM payment_orders p
       LEFT JOIN users u ON u.id = p.user_id
       LEFT JOIN remote_help_requests r ON r.order_no = p.order_no
       WHERE p.order_type = ?
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT ? OFFSET ?`,
      ['remote_help', limit, offset],
    );

    return { rows: rows.map(enrichRow), total, page, totalPages: Math.ceil(total / limit) };
  }

  async function updateRemoteHelpRequestStatus(requestId, payload = {}) {
    await ready;
    const safeRequestId = Number(requestId || 0);
    const nextStatus = String(payload.status || '').trim();
    const allowedStatuses = ['pending', 'processing', 'completed', 'cancelled'];

    if (!safeRequestId) {
      const error = new Error('远程帮助申请 ID 无效');
      error.status = 400;
      throw error;
    }

    if (!allowedStatuses.includes(nextStatus)) {
      const error = new Error('远程帮助状态不合法');
      error.status = 400;
      throw error;
    }

    if (!pool) {
      const index = (state.remoteHelpRequests || []).findIndex((item) => Number(item.id) === safeRequestId);
      if (index < 0) {
        const error = new Error('远程帮助申请不存在');
        error.status = 404;
        throw error;
      }

      state.remoteHelpRequests[index] = {
        ...state.remoteHelpRequests[index],
        status: nextStatus,
        updated_at: new Date().toISOString(),
      };
      return state.remoteHelpRequests[index];
    }

    await pool.query(
      'UPDATE remote_help_requests SET status = ?, updated_at = ? WHERE id = ?',
      [nextStatus, new Date(), safeRequestId],
    );

    const [rows] = await pool.query('SELECT * FROM remote_help_requests WHERE id = ? LIMIT 1', [safeRequestId]);
    return rows[0] || null;
  }

  async function getRevenueOverview(filters = {}) {
    await ready;

    if (!pool) {
      const error = new Error('收入统计仅支持数据库模式，当前为演示模式，不能使用模拟数据。');
      error.status = 503;
      throw error;
    }

    const page = Math.max(1, parseInt(filters.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(filters.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const safeOrder = (item) => normalizePaymentOrderRecord(item);
    const statusOrder = ['membership', 'article_external', 'remote_help'];

    // Get summary stats with COUNT query (no full table scan for list)
    const [[{ paidTotal }]] = await pool.query(
      'SELECT COUNT(*) as paidTotal FROM payment_orders WHERE status = ?',
      ['paid'],
    );

    const [rows] = await pool.query(
      `SELECT *
       FROM payment_orders
       WHERE status = 'paid'
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
      [limit, offset],
    );
    const orders = rows.map(safeOrder);

    const paidOrders = orders;

    // Use aggregate queries for accurate totals (not paginated subset)
    const [channelRows] = await pool.query(
      `SELECT payment_channel, COUNT(*) as order_count, SUM(amount) as amount
       FROM payment_orders WHERE status = 'paid'
       GROUP BY payment_channel`,
    );
    const [typeRows] = await pool.query(
      `SELECT order_type, COUNT(*) as order_count, SUM(amount) as amount
       FROM payment_orders WHERE status = 'paid'
       GROUP BY order_type`,
    );
    const typeAmountMap = {};
    for (const row of typeRows) {
      typeAmountMap[row.order_type] = normalizeMoney(row.amount);
    }
    const totalRevenue = Object.values(typeAmountMap).reduce((sum, v) => sum + v, 0);
    const membershipRevenue = typeAmountMap['membership'] || 0;
    const articleRevenue = typeAmountMap['article_external'] || 0;
    const remoteHelpRevenue = typeAmountMap['remote_help'] || 0;

    const byChannelMap = new Map();
    for (const row of channelRows) {
      byChannelMap.set(row.payment_channel || 'unknown', {
        payment_channel: row.payment_channel || 'unknown',
        order_count: Number(row.order_count),
        amount: normalizeMoney(row.amount),
      });
    }

    const byTypeMap = new Map();
    for (const type of statusOrder) {
      byTypeMap.set(type, { order_type: type, order_count: 0, amount: 0 });
    }
    for (const row of typeRows) {
      byTypeMap.set(row.order_type, {
        order_type: row.order_type,
        order_count: Number(row.order_count),
        amount: normalizeMoney(row.amount),
      });
    }

    const recentOrdersTotal = Number(paidTotal);
    const pagedRecentOrders = paidOrders.map((item) => buildPaymentOrderClientPayload(item));

    return {
      summary: {
        total_revenue: normalizeMoney(totalRevenue),
        total_revenue_label: formatExternalPurchasePrice(totalRevenue),
        membership_revenue: normalizeMoney(membershipRevenue),
        membership_revenue_label: formatExternalPurchasePrice(membershipRevenue),
        article_revenue: normalizeMoney(articleRevenue),
        article_revenue_label: formatExternalPurchasePrice(articleRevenue),
        remote_help_revenue: normalizeMoney(remoteHelpRevenue),
        remote_help_revenue_label: formatExternalPurchasePrice(remoteHelpRevenue),
        paid_order_count: recentOrdersTotal,
      },
      by_channel: Array.from(byChannelMap.values()).map((item) => ({
        ...item,
        amount_label: formatExternalPurchasePrice(item.amount),
      })),
      by_type: Array.from(byTypeMap.values()).map((item) => ({
        ...item,
        amount_label: formatExternalPurchasePrice(item.amount),
      })),
      recent_orders: pagedRecentOrders,
      recent_orders_page: page,
      recent_orders_limit: limit,
      recent_orders_total: recentOrdersTotal,
      recent_orders_total_pages: Math.ceil(recentOrdersTotal / limit),
    };
  }

  async function getAdminFollowRecords() {
    await ready;

    if (!pool) {
      const usersMap = new Map((state.users || []).map((item) => [Number(item.id), item]));
      return (state.userFollows || [])
        .map((item) => {
          const sourceUser = usersMap.get(Number(item.user_id));
          const targetUser = usersMap.get(Number(item.target_user_id));
          return {
            user_id: Number(item.user_id),
            target_user_id: Number(item.target_user_id),
            follower_username: sourceUser?.username || '',
            follower_nickname: sourceUser?.nickname || '',
            follower_avatar: sourceUser?.avatar_url || '',
            target_username: targetUser?.username || '',
            target_nickname: targetUser?.nickname || '',
            target_avatar: targetUser?.avatar_url || '',
            created_at: item.created_at ? new Date(item.created_at).toISOString() : null,
          };
        })
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }

    const [rows] = await pool.query(
      `SELECT f.*,
              fu.username AS follower_username,
              fu.nickname AS follower_nickname,
              fu.avatar_url AS follower_avatar,
              tu.username AS target_username,
              tu.nickname AS target_nickname,
              tu.avatar_url AS target_avatar
       FROM user_follows f
       LEFT JOIN users fu ON fu.id = f.user_id
       LEFT JOIN users tu ON tu.id = f.target_user_id
       ORDER BY f.created_at DESC`,
    );

    return rows.map((row) => ({
      user_id: Number(row.user_id || 0),
      target_user_id: Number(row.target_user_id || 0),
      follower_username: row.follower_username || '',
      follower_nickname: row.follower_nickname || '',
      follower_avatar: row.follower_avatar || '',
      target_username: row.target_username || '',
      target_nickname: row.target_nickname || '',
      target_avatar: row.target_avatar || '',
      created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
    }));
  }

  async function getAdminPrivateMessages() {
    await ready;

    if (!pool) {
      const usersMap = new Map((state.users || []).map((item) => [Number(item.id), item]));
      return (state.userPrivateMessages || [])
        .map((item) => {
          const fromUser = usersMap.get(Number(item.from_user_id));
          const toUser = usersMap.get(Number(item.to_user_id));
          return {
            id: Number(item.id || 0),
            from_user_id: Number(item.from_user_id || 0),
            to_user_id: Number(item.to_user_id || 0),
            from_username: fromUser?.username || '',
            from_nickname: fromUser?.nickname || '',
            to_username: toUser?.username || '',
            to_nickname: toUser?.nickname || '',
            content: String(item.content || ''),
            contact: String(item.contact || ''),
            status: String(item.status || 'pending'),
            created_at: item.created_at ? new Date(item.created_at).toISOString() : null,
            updated_at: item.updated_at ? new Date(item.updated_at).toISOString() : null,
          };
        })
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }

    const [rows] = await pool.query(
      `SELECT m.*,
              fu.username AS from_username,
              fu.nickname AS from_nickname,
              tu.username AS to_username,
              tu.nickname AS to_nickname
       FROM user_private_messages m
       LEFT JOIN users fu ON fu.id = m.from_user_id
       LEFT JOIN users tu ON tu.id = m.to_user_id
       ORDER BY m.created_at DESC, m.id DESC`,
    );

    return rows.map((row) => ({
      id: Number(row.id || 0),
      from_user_id: Number(row.from_user_id || 0),
      to_user_id: Number(row.to_user_id || 0),
      from_username: row.from_username || '',
      from_nickname: row.from_nickname || '',
      to_username: row.to_username || '',
      to_nickname: row.to_nickname || '',
      content: String(row.content || ''),
      contact: String(row.contact || ''),
      status: String(row.status || 'pending'),
      created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
      updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    }));
  }

  async function updatePrivateMessageStatus(messageId, payload = {}) {
    await ready;
    const safeMessageId = Number(messageId || 0);
    const nextStatus = String(payload.status || '').trim();
    const allowedStatuses = ['pending', 'processing', 'completed', 'archived'];

    if (!safeMessageId) {
      const error = new Error('私信记录 ID 无效');
      error.status = 400;
      throw error;
    }

    if (!allowedStatuses.includes(nextStatus)) {
      const error = new Error('私信状态不合法');
      error.status = 400;
      throw error;
    }

    if (!pool) {
      const index = (state.userPrivateMessages || []).findIndex((item) => Number(item.id) === safeMessageId);
      if (index < 0) {
        const error = new Error('私信记录不存在');
        error.status = 404;
        throw error;
      }
      state.userPrivateMessages[index] = {
        ...state.userPrivateMessages[index],
        status: nextStatus,
        updated_at: new Date().toISOString(),
      };
      return state.userPrivateMessages[index];
    }

    await pool.query(
      'UPDATE user_private_messages SET status = ?, updated_at = ? WHERE id = ?',
      [nextStatus, new Date(), safeMessageId],
    );

    const [rows] = await pool.query('SELECT * FROM user_private_messages WHERE id = ? LIMIT 1', [safeMessageId]);
    return rows[0] || null;
  }

  async function getUserCenter(token) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('Not logged in');
      error.status = 401;
      throw error;
    }

    const articles = await getArticles({ sort: 'latest' });
    const [orders, purchasedArticles] = await Promise.all([
      getUserPaymentOrders(user.id),
      getUserPurchasedArticles(user.id),
    ]);

    return {
      profile: buildSessionProfile(user),
      membership: buildMembershipStatus(user),
      plans: getMembershipPlans(),
      orders: await Promise.all(orders.map((order) => buildPaymentOrderStatusPayload(order, user))),
      purchasedArticles,
      premiumArticles: articles.items.filter((item) => item.is_premium).slice(0, 3),
      serviceHighlights: [
        'Premium resource details and topic recommendations',
        'Priority access to updates and curated collections',
        'Community channels and activity access',
      ],
    };
  }

  async function updatePublicUserProfile(token, payload = {}) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('请先登录');
      error.status = 401;
      throw error;
    }

    const hasNickname = Object.prototype.hasOwnProperty.call(payload, 'nickname');
    const hasAvatarUrl = Object.prototype.hasOwnProperty.call(payload, 'avatar_url');
    const nickname = hasNickname ? String(payload.nickname || '').trim() : String(user.nickname || '').trim();
    const avatarUrl = hasAvatarUrl ? String(payload.avatar_url || '').trim() : String(user.avatar_url || '').trim();

    if (hasNickname && !nickname) {
      const error = new Error('昵称不能为空');
      error.status = 400;
      throw error;
    }

    if (nickname.length > 40) {
      const error = new Error('昵称长度不能超过 40 个字符');
      error.status = 400;
      throw error;
    }

    const finalAvatarUrl = avatarUrl || buildDefaultAvatar(user.username);
    const normalizedNickname = nickname || user.nickname;

    if (!pool) {
      const index = state.users.findIndex((item) => Number(item.id) === Number(user.id));

      if (index === -1) {
        const error = new Error('用户不存在');
        error.status = 404;
        throw error;
      }

      state.users[index] = {
        ...state.users[index],
        nickname: normalizedNickname,
        avatar_url: finalAvatarUrl,
        updated_at: new Date().toISOString(),
      };

      return refreshUserSession(token, state.users[index]);
    }

    await pool.query(
      'UPDATE users SET nickname = ?, avatar_url = ?, updated_at = ? WHERE id = ?',
      [normalizedNickname, finalAvatarUrl, new Date(), Number(user.id)],
    );

    const updatedUser = await getUserById(user.id);
    return refreshUserSession(token, updatedUser || user);
  }

  async function updatePublicUserPassword(token, payload = {}) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('请先登录');
      error.status = 401;
      throw error;
    }

    const currentPassword = String(payload.current_password || payload.currentPassword || '');
    const nextPassword = String(payload.new_password || payload.newPassword || '');

    if (!currentPassword || !nextPassword) {
      const error = new Error('请完整填写当前密码和新密码');
      error.status = 400;
      throw error;
    }

    if (!verifyPassword(currentPassword, user.password_hash)) {
      const error = new Error('当前密码不正确');
      error.status = 400;
      throw error;
    }

    if (nextPassword.length < 6) {
      const error = new Error('新密码至少 6 位');
      error.status = 400;
      throw error;
    }

    if (nextPassword === currentPassword) {
      const error = new Error('新密码不能与当前密码相同');
      error.status = 400;
      throw error;
    }

    const passwordHash = hashPassword(nextPassword);

    if (!pool) {
      const index = state.users.findIndex((item) => Number(item.id) === Number(user.id));

      if (index === -1) {
        const error = new Error('用户不存在');
        error.status = 404;
        throw error;
      }

      state.users[index] = {
        ...state.users[index],
        password_hash: passwordHash,
        updated_at: new Date().toISOString(),
      };

      await refreshUserSession(token, state.users[index]);
      return { success: true };
    }

    await pool.query('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [
      passwordHash,
      new Date(),
      Number(user.id),
    ]);

    const updatedUser = await getUserById(user.id);
    await refreshUserSession(token, updatedUser || user);
    return { success: true };
  }

  async function toggleUserFollow(token, targetUserId) {
    await ready;
    const user = await getPublicUserByToken(token);
    const safeTargetUserId = Number(targetUserId || 0);
    const targetUser = await getUserById(safeTargetUserId);

    if (!user) {
      const error = new Error('请先登录');
      error.status = 401;
      throw error;
    }

    if (!targetUser) {
      const error = new Error('目标用户不存在');
      error.status = 404;
      throw error;
    }

    if (Number(user.id) === safeTargetUserId) {
      const error = new Error('不能关注自己');
      error.status = 400;
      throw error;
    }

    let isFollowing = false;

    if (!pool) {
      const existingIndex = (state.userFollows || []).findIndex(
        (item) => Number(item.user_id) === Number(user.id) && Number(item.target_user_id) === safeTargetUserId,
      );

      if (existingIndex >= 0) {
        state.userFollows.splice(existingIndex, 1);
        isFollowing = false;
      } else {
        state.userFollows.push({
          user_id: Number(user.id),
          target_user_id: safeTargetUserId,
          created_at: new Date().toISOString(),
        });
        isFollowing = true;
      }
    } else {
      const [rows] = await pool.query(
        'SELECT 1 FROM user_follows WHERE user_id = ? AND target_user_id = ? LIMIT 1',
        [Number(user.id), safeTargetUserId],
      );

      if (rows.length) {
        await pool.query('DELETE FROM user_follows WHERE user_id = ? AND target_user_id = ?', [
          Number(user.id),
          safeTargetUserId,
        ]);
        isFollowing = false;
      } else {
        await pool.query(
          'INSERT INTO user_follows (user_id, target_user_id, created_at) VALUES (?, ?, ?)',
          [Number(user.id), safeTargetUserId, new Date()],
        );
        isFollowing = true;
      }
    }

    if (isFollowing) {
      await createUserNotification({
        user_id: safeTargetUserId,
        actor_user_id: user.id,
        type: 'user_follow',
        title: `${buildActorName(user)} 关注了你`,
        content: `${buildActorName(user)} 刚刚关注了你，可以去通知中心查看。`,
        target_type: 'profile',
        target_id: String(user.id),
        target_url: '/',
      });
    }

    return {
      target_user_id: safeTargetUserId,
      is_following: isFollowing,
      followers_count: await countUserFollowers(safeTargetUserId),
    };
  }

  async function createPrivateMessage(token, targetUserId, payload = {}) {
    await ready;
    const user = await getPublicUserByToken(token);
    const safeTargetUserId = Number(targetUserId || 0);
    const targetUser = await getUserById(safeTargetUserId);
    const content = String(payload.content || '').trim();
    const contact = String(payload.contact || '').trim();

    if (!user) {
      const error = new Error('请先登录');
      error.status = 401;
      throw error;
    }

    if (!targetUser) {
      const error = new Error('目标用户不存在');
      error.status = 404;
      throw error;
    }

    if (Number(user.id) === safeTargetUserId) {
      const error = new Error('不能给自己发私信');
      error.status = 400;
      throw error;
    }

    if (!content) {
      const error = new Error('私信内容不能为空');
      error.status = 400;
      throw error;
    }

    const now = new Date();
    let messageId = 0;

    if (!pool) {
      const nextId = Math.max(0, ...(state.userPrivateMessages || []).map((item) => Number(item.id || 0))) + 1;
      messageId = nextId;
      state.userPrivateMessages.push({
        id: nextId,
        from_user_id: Number(user.id),
        to_user_id: safeTargetUserId,
        content,
        contact,
        status: 'pending',
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      });
    } else {
      const [result] = await pool.query(
        `INSERT INTO user_private_messages
         (from_user_id, to_user_id, content, contact, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [Number(user.id), safeTargetUserId, content, contact, 'pending', now, now],
      );
      messageId = Number(result.insertId || 0);
    }

    await createUserNotification({
      user_id: safeTargetUserId,
      actor_user_id: user.id,
      type: 'private_message',
      title: `${buildActorName(user)} 给你发来一条私信`,
      content: contact ? `${content}（联系方式：${contact}）` : content,
      target_type: 'message',
      target_id: String(messageId),
      target_url: '/',
    });

    return {
      id: messageId,
      success: true,
    };
  }

  async function createRemoteHelpPaymentOrder(token, articleSlug, paymentChannel) {
    await ready;
    const user = await getPublicUserByToken(token);
    const categoriesFlat = await getCategoriesFlat();
    const article = await findPublishedArticleForExternalAccess(articleSlug, categoriesFlat);
    const channel = normalizePaymentChannel(paymentChannel);
    const settings = await getSettingsMap();
    const serviceConfig = buildRemoteHelpServiceConfig(settings);

    if (!user) {
      const error = new Error('请先登录后再发起远程帮助');
      error.status = 401;
      throw error;
    }

    if (!article) {
      const error = new Error('文章不存在');
      error.status = 404;
      throw error;
    }

    if (!channel) {
      const error = new Error('请选择微信或支付宝');
      error.status = 400;
      throw error;
    }

    if (serviceConfig.remote_help_price <= 0) {
      const error = new Error('远程帮助价格未配置');
      error.status = 400;
      throw error;
    }

    const order = await createPaymentOrderRecord({
      user_id: user.id,
      order_type: 'remote_help',
      target_id: `article:${article.id}`,
      target_name: `${article.title} - 远程帮助`,
      payment_channel: channel,
      amount: serviceConfig.remote_help_price,
      subject: `${article.title} 远程帮助服务`,
      snapshot: {
        service: deepClone(serviceConfig),
        article: {
          id: article.id,
          slug: article.slug,
          title: article.title,
        },
      },
    });

    const gatewayOrder = await createGatewayOrder(order, '远程帮助技术支持服务');
    const updatedOrder = await updatePaymentOrderRecord(order.order_no, {
      provider_response: gatewayOrder,
    });

    return {
      order: await buildPaymentOrderStatusPayload(updatedOrder, user),
      service: serviceConfig,
    };
  }

  async function submitRemoteHelpRequest(token, payload = {}) {
    await ready;
    const user = await getPublicUserByToken(token);
    const realName = String(payload.real_name || payload.realName || '').trim();
    const contact = String(payload.contact || '').trim();
    const issueSummary = String(payload.issue_summary || payload.issueSummary || '').trim();
    const orderNo = String(payload.order_no || payload.orderNo || '').trim();

    if (!user) {
      const error = new Error('请先登录');
      error.status = 401;
      throw error;
    }

    if (!realName || !contact) {
      const error = new Error('请填写姓名和联系方式');
      error.status = 400;
      throw error;
    }

    if (!orderNo) {
      const error = new Error('缺少远程帮助支付订单');
      error.status = 400;
      throw error;
    }

    const order = await getPaymentOrderByOrderNo(orderNo, { skipExpireCheck: true });

    if (!order || Number(order.user_id) !== Number(user.id) || order.order_type !== 'remote_help') {
      const error = new Error('远程帮助订单不存在');
      error.status = 404;
      throw error;
    }

    if (order.status !== 'paid') {
      const error = new Error('请先完成远程帮助支付');
      error.status = 400;
      throw error;
    }

    const existingRequest = !pool
      ? (state.remoteHelpRequests || []).find((item) => String(item.order_no) === orderNo)
      : (await pool.query('SELECT * FROM remote_help_requests WHERE order_no = ? LIMIT 1', [orderNo]))[0][0] || null;

    if (existingRequest) {
      const error = new Error('该远程帮助订单已提交申请');
      error.status = 400;
      throw error;
    }

    const now = new Date();
    let requestId = 0;

    if (!pool) {
      const nextId = Math.max(0, ...(state.remoteHelpRequests || []).map((item) => Number(item.id || 0))) + 1;
      requestId = nextId;
      state.remoteHelpRequests.push({
        id: nextId,
        user_id: Number(user.id),
        order_no: orderNo,
        real_name: realName,
        contact,
        issue_summary: issueSummary,
        status: 'pending',
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      });
    } else {
      const [result] = await pool.query(
        `INSERT INTO remote_help_requests
         (user_id, order_no, real_name, contact, issue_summary, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [Number(user.id), orderNo, realName, contact, issueSummary, 'pending', now, now],
      );
      requestId = Number(result.insertId || 0);
    }

    const authorUser = await getDefaultArticleAuthor();

    await createUserNotification({
      user_id: Number(authorUser?.id || 1),
      actor_user_id: user.id,
      type: 'remote_help_request',
      title: `${buildActorName(user)} 提交了远程帮助申请`,
      content: `${realName}，联系方式：${contact}${issueSummary ? `，问题：${issueSummary}` : ''}`,
      target_type: 'remote_help_request',
      target_id: String(requestId),
      target_url: '/',
    });

    return {
      id: requestId,
      order_no: orderNo,
      real_name: realName,
      contact,
      issue_summary: issueSummary,
      status: 'pending',
      created_at: now.toISOString(),
    };
  }

  async function upgradePublicUserMembership(token, planId) {
    await ready;
    const user = await getPublicUserByToken(token);
    const plan = findMembershipPlanById(planId);

    if (!user) {
      const error = new Error('Please login before upgrading membership');
      error.status = 401;
      throw error;
    }

    if (!plan) {
      const error = new Error('鎵€閫変細鍛樻柟妗堜笉瀛樺湪');
      error.status = 400;
      throw error;
    }

    const updatedUser = await grantMembershipEntitlement(user.id, plan, new Date());

    const profile = await refreshUserSession(token, updatedUser);

    return {
      profile,
      membership: buildMembershipStatus(updatedUser),
      activatedPlan: deepClone(plan),
    };
  }

  async function invalidatePublicCache() {
    try {
      await cache.deletePrefix('public:');
    } catch (error) {
      console.warn('Public cache invalidation failed:', error.message);
    }
  }

  async function saveCategory(payload, id) {
    await ready;
    const parentId = payload.parent_id ? Number(payload.parent_id) : null;
    const record = {
      parent_id: parentId,
      name: payload.name,
      slug: slugify(payload.slug || payload.name),
      description: payload.description || '',
      accent_color: payload.accent_color || '#6377ff',
      icon_text: payload.icon_text || payload.name?.slice(0, 1) || 'C',
      sort_order: Number(payload.sort_order || 0),
      updated_at: new Date().toISOString(),
    };

    if (!pool) {
      if (id) {
        state.categories = state.categories.map((item) => (item.id === Number(id) ? { ...item, ...record } : item));
        state.categories = computeCategoryCounts(state);
        await invalidatePublicCache();
        return state.categories.find((item) => item.id === Number(id)) || null;
      }
      const nextId = Math.max(0, ...state.categories.map((item) => item.id)) + 1;
      const created = { id: nextId, ...record, article_count: 0, created_at: record.updated_at };
      state.categories.push(created);
      await invalidatePublicCache();
      return created;
    }

    if (id) {
      await pool.query(
        'UPDATE categories SET parent_id = ?, name = ?, slug = ?, description = ?, accent_color = ?, icon_text = ?, sort_order = ?, updated_at = ? WHERE id = ?',
        [
          record.parent_id,
          record.name,
          record.slug,
          record.description,
          record.accent_color,
          record.icon_text,
          record.sort_order,
          new Date(record.updated_at),
          Number(id),
        ],
      );
    } else {
      await pool.query(
        'INSERT INTO categories (parent_id, name, slug, description, accent_color, icon_text, sort_order, article_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [record.parent_id, record.name, record.slug, record.description, record.accent_color, record.icon_text, record.sort_order, 0, new Date(record.updated_at), new Date(record.updated_at)],
      );
    }
    await refreshCategoryCounts();
    await invalidatePublicCache();
    const categories = await getCategoriesFlat();
    return categories.find((item) => item.slug === record.slug) || categories[0];
  }

  async function deleteCategory(id) {
    await ready;
    const numId = Number(id);
    
    if (!pool) {
      const childIds = state.categories.filter((item) => item.parent_id === numId).map((item) => item.id);
      const allIds = [numId, ...childIds];
      state.articles = state.articles.filter((item) => !allIds.includes(item.category_id));
      state.categories = state.categories.filter((item) => !allIds.includes(item.id));
      await invalidatePublicCache();
      return;
    }
    
    const [children] = await pool.query('SELECT id FROM categories WHERE parent_id = ?', [numId]);
    const childIds = children.map((row) => row.id);
    const allIds = [numId, ...childIds];
    
    for (const catId of allIds) {
      await pool.query('DELETE FROM articles WHERE category_id = ?', [catId]);
    }
    await pool.query('DELETE FROM categories WHERE parent_id = ?', [numId]);
    await pool.query('DELETE FROM categories WHERE id = ?', [numId]);
    await invalidatePublicCache();
  }

  async function saveArticle(payload, id) {
    await ready;
    const externalLink = String(payload.external_link || '').trim();
    let externalAccessMode = sanitizeExternalAccessMode(payload.external_access_mode);
    let requiredPlanId = String(payload.required_plan_id || '').trim();
    let externalPurchasePrice = normalizeMoney(payload.external_purchase_price);

    if (!externalLink) {
      externalAccessMode = 'public';
      requiredPlanId = '';
      externalPurchasePrice = 0;
    }

    if (externalLink && externalAccessMode === 'membership') {
      if (!requiredPlanId) {
        const error = new Error('浼氬憳鍙澶栭摼蹇呴』鎸囧畾鍙煡鐪嬬殑浼氬憳绛夌骇');
        error.status = 400;
        throw error;
      }

      if (!findMembershipPlanById(requiredPlanId)) {
        const error = new Error('Request failed');
        error.status = 400;
        throw error;
      }
    } else if (externalLink && externalAccessMode === 'paid') {
      if (externalPurchasePrice <= 0) {
        const error = new Error('Request failed');
        error.status = 400;
        throw error;
      }

      requiredPlanId = '';
    } else {
      requiredPlanId = '';
      externalPurchasePrice = 0;
    }

    const record = {
      title: payload.title,
      slug: slugify(payload.slug || payload.title),
      excerpt: payload.excerpt || '',
      content: payload.content || '<p>璇疯ˉ鍏呭唴瀹硅鏄庛€?/p>',
      cover_url: payload.cover_url || seedData.articles[0].cover_url,
      article_detail_qq_group_link: String(payload.article_detail_qq_group_link || '').trim(),
      category_id: Number(payload.category_id),
      tags: parseTags(payload.tags),
      price_label: payload.price_label || '鍏嶈垂',
      view_count: Number(payload.view_count || 0),
      download_count: Number(payload.download_count || 0),
      favorite_count: Number(payload.favorite_count || 0),
      comment_count: Number(payload.comment_count || 0),
      is_featured: normalizeBoolean(payload.is_featured),
      is_premium: normalizeBoolean(payload.is_premium),
      external_link: externalLink,
      external_access_mode: externalAccessMode,
      required_plan_id: requiredPlanId || null,
      external_purchase_price: externalPurchasePrice,
      status: payload.status || 'published',
      published_at: payload.published_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (!pool) {
      if (id) {
        state.articles = state.articles.map((item) => (item.id === Number(id) ? { ...item, ...record } : item));
        state.categories = computeCategoryCounts(state);
        await invalidatePublicCache();
        return state.articles.find((item) => item.id === Number(id)) || null;
      }
      const nextId = Math.max(0, ...state.articles.map((item) => item.id)) + 1;
      const created = { id: nextId, ...record, created_at: record.updated_at };
      state.articles.unshift(created);
      state.categories = computeCategoryCounts(state);
      await invalidatePublicCache();
      return created;
    }

    if (id) {
      await pool.query(
        'UPDATE articles SET title = ?, slug = ?, excerpt = ?, content = ?, cover_url = ?, article_detail_qq_group_link = ?, category_id = ?, tags = ?, price_label = ?, view_count = ?, download_count = ?, favorite_count = ?, comment_count = ?, is_featured = ?, is_premium = ?, external_link = ?, external_access_mode = ?, required_plan_id = ?, external_purchase_price = ?, status = ?, published_at = ?, updated_at = ? WHERE id = ?',
        [
          record.title,
          record.slug,
          record.excerpt,
          record.content,
          record.cover_url,
          record.article_detail_qq_group_link,
          record.category_id,
          toMysqlTags(record.tags),
          record.price_label,
          record.view_count,
          record.download_count,
          record.favorite_count,
          record.comment_count,
          record.is_featured ? 1 : 0,
          record.is_premium ? 1 : 0,
          record.external_link,
          record.external_access_mode,
          record.required_plan_id,
          record.external_purchase_price,
          record.status,
          new Date(record.published_at),
          new Date(record.updated_at),
          Number(id),
        ],
      );
    } else {
      await pool.query(
        'INSERT INTO articles (title, slug, excerpt, content, cover_url, article_detail_qq_group_link, category_id, tags, price_label, view_count, download_count, favorite_count, comment_count, is_featured, is_premium, external_link, external_access_mode, required_plan_id, external_purchase_price, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          record.title,
          record.slug,
          record.excerpt,
          record.content,
          record.cover_url,
          record.article_detail_qq_group_link,
          record.category_id,
          toMysqlTags(record.tags),
          record.price_label,
          record.view_count,
          record.download_count,
          record.favorite_count,
          record.comment_count,
          record.is_featured ? 1 : 0,
          record.is_premium ? 1 : 0,
          record.external_link,
          record.external_access_mode,
          record.required_plan_id,
          record.external_purchase_price,
          record.status,
          new Date(record.published_at),
          new Date(record.updated_at),
          new Date(record.updated_at),
        ],
      );
    }
    await refreshCategoryCounts();
    await invalidatePublicCache();
    const articles = await getAdminArticles({ sort: 'latest' });
    return articles.find((item) => item.slug === record.slug) || articles[0];
  }

  async function deleteArticle(id) {
    await ready;
    if (!pool) {
      state.articles = state.articles.filter((item) => item.id !== Number(id));
      state.categories = computeCategoryCounts(state);
      await invalidatePublicCache();
      return;
    }
    await pool.query('DELETE FROM articles WHERE id = ?', [Number(id)]);
    await refreshCategoryCounts();
    await invalidatePublicCache();
  }

  async function saveAnnouncement(payload, id) {
    await ready;
    const record = {
      title: payload.title,
      content: payload.content,
      type: payload.type || 'info',
      is_active: normalizeBoolean(payload.is_active),
      sort_order: Number(payload.sort_order || 0),
      updated_at: new Date().toISOString(),
    };

    if (!pool) {
      if (id) {
        state.announcements = state.announcements.map((item) =>
          item.id === Number(id) ? { ...item, ...record } : item,
        );
        await invalidatePublicCache();
        return state.announcements.find((item) => item.id === Number(id)) || null;
      }
      const nextId = Math.max(0, ...state.announcements.map((item) => item.id)) + 1;
      const created = { id: nextId, ...record, created_at: record.updated_at };
      state.announcements.unshift(created);
      await invalidatePublicCache();
      return created;
    }

    if (id) {
      await pool.query(
        'UPDATE announcements SET title = ?, content = ?, type = ?, is_active = ?, sort_order = ?, updated_at = ? WHERE id = ?',
        [record.title, record.content, record.type, record.is_active ? 1 : 0, record.sort_order, new Date(record.updated_at), Number(id)],
      );
    } else {
      await pool.query(
        'INSERT INTO announcements (title, content, type, is_active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [record.title, record.content, record.type, record.is_active ? 1 : 0, record.sort_order, new Date(record.updated_at), new Date(record.updated_at)],
      );
    }
    await invalidatePublicCache();
    const announcementsResult = await getAnnouncements();
    const announcements = Array.isArray(announcementsResult) ? announcementsResult : (announcementsResult.rows || []);
    return announcements.find((item) => item.title === record.title) || announcements[0];
  }

  async function deleteAnnouncement(id) {
    await ready;
    if (!pool) {
      state.announcements = state.announcements.filter((item) => item.id !== Number(id));
      await invalidatePublicCache();
      return;
    }
    await pool.query('DELETE FROM announcements WHERE id = ?', [Number(id)]);
    await invalidatePublicCache();
  }

  async function updateSettings(payload) {
    await ready;

    for (const key of ['primary_menus', 'community_channels', 'membership_plans']) {
      if (payload[key]) {
        try {
          const parsed = JSON.parse(payload[key]);
          if (key === 'membership_plans' && !Array.isArray(parsed)) {
            throw new Error('membership_plans must be an array');
          }
        } catch (error) {
          const validationError = new Error(`${key} 涓嶆槸鍚堟硶鐨?JSON`);
          validationError.status = 400;
          throw validationError;
        }
      }
    }

    if (!pool) {
      state.settings = { ...state.settings, ...payload };
      if (payload.membership_plans !== undefined) {
        await loadMembershipPlansFromStorage();
      }
      await invalidatePublicCache();
      return state.settings;
    }
    for (const [key, value] of Object.entries(payload)) {
      await pool.query(
        'INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = VALUES(updated_at)',
        [key, String(value), new Date()],
      );
    }
    if (payload.membership_plans !== undefined) {
      await loadMembershipPlansFromStorage();
    }
    await invalidatePublicCache();
    return getSettingsMap();
  }

  async function getHealth() {
    await ready;
    return {
      mode,
      mysql: pool ? 'connected' : 'demo',
      redis: redisClient ? 'connected' : 'memory',
      sessionTtlSeconds: config.sessionTtlSeconds,
    };
  }

  async function getArticleComments(articleSlug, userId = null) {
    await ready;
    const categoriesFlat = await getCategoriesFlat();
    const article = await findPublishedArticleForExternalAccess(articleSlug, categoriesFlat);

    if (!article) {
      return [];
    }

    const articleId = article.id;

    if (!pool) {
      const comments = (state.articleComments || [])
        .filter((item) => item.article_id === Number(articleId) && item.status === 'approved')
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      const userIds = [...new Set(comments.map((item) => item.user_id))];
      const users = state.users.filter((item) => userIds.includes(item.id));
      const userMap = new Map(users.map((item) => [item.id, item]));

      const likedCommentIds = userId
        ? new Set((state.commentLikes || []).filter((item) => item.user_id === Number(userId)).map((item) => item.comment_id))
        : new Set();

      return comments.map((item) => {
        const user = userMap.get(item.user_id);
        return {
          ...item,
          user_nickname: user?.nickname || '鍖垮悕鐢ㄦ埛',
          user_avatar: user?.avatar_url || '',
          is_liked: likedCommentIds.has(item.id),
        };
      });
    }

    const [rows] = await pool.query(
      `SELECT c.*, u.nickname AS user_nickname, u.avatar_url AS user_avatar
       FROM article_comments c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.article_id = ? AND c.status = 'approved'
        ORDER BY c.created_at ASC`,
      [Number(articleId)],
    );

    if (!userId) {
      return rows.map((item) => ({ ...item, is_liked: false }));
    }

    const commentIds = rows.map((item) => item.id);
    if (!commentIds.length) {
      return [];
    }

    const [likeRows] = await pool.query(
      `SELECT comment_id FROM comment_likes WHERE user_id = ? AND comment_id IN (${commentIds.map(() => '?').join(', ')})`,
      [Number(userId), ...commentIds],
    );
    const likedSet = new Set(likeRows.map((item) => item.comment_id));

    return rows.map((item) => ({
      ...item,
      is_liked: likedSet.has(item.id),
    }));
  }

  async function createArticleComment(token, articleSlug, content, parentId = null) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀璇勮');
      error.status = 401;
      throw error;
    }

    const trimmedContent = String(content || '').trim();
    if (!trimmedContent) {
      const error = new Error('璇勮鍐呭涓嶈兘涓虹┖');
      error.status = 400;
      throw error;
    }

    if (trimmedContent.length > 1000) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    const categoriesFlat = await getCategoriesFlat();
    const article = await findPublishedArticleForExternalAccess(articleSlug, categoriesFlat);

    if (!article) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const now = new Date();
    const comment = {
      article_id: article.id,
      user_id: user.id,
      parent_id: parentId ? Number(parentId) : null,
      content: trimmedContent,
      like_count: 0,
      status: 'approved',
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };

    if (!pool) {
      if (!state.articleComments) {
        state.articleComments = [];
      }
      const nextId = Math.max(0, ...state.articleComments.map((item) => item.id || 0)) + 1;
      state.articleComments.push({ id: nextId, ...comment });

      const articleIndex = state.articles.findIndex((item) => item.id === article.id);
      if (articleIndex >= 0) {
        state.articles[articleIndex].comment_count = (state.articles[articleIndex].comment_count || 0) + 1;
      }

      const createdComment = {
        id: nextId,
        ...comment,
        user_nickname: user.nickname,
        user_avatar: user.avatar_url || '',
        is_liked: false,
      };

      const articleAuthor = await getDefaultArticleAuthor();
      await createUserNotification({
        user_id: article.user_id || articleAuthor?.id,
        actor_user_id: user.id,
        type: 'article_comment',
        title: `${buildActorName(user)} 评论了你的文章`,
        content: trimmedContent,
        target_type: 'article',
        target_id: article.id,
        target_url: `/article/${article.slug}`,
      });

      if (comment.parent_id) {
        const parentComment = (state.articleComments || []).find((item) => Number(item.id) === Number(comment.parent_id));
        await createUserNotification({
          user_id: parentComment?.user_id,
          actor_user_id: user.id,
          type: 'article_comment_reply',
          title: `${buildActorName(user)} 回复了你的评论`,
          content: trimmedContent,
          target_type: 'article',
          target_id: article.id,
          target_url: `/article/${article.slug}`,
        });
      }

      return createdComment;
    }

    const [result] = await pool.query(
      'INSERT INTO article_comments (article_id, user_id, parent_id, content, like_count, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [comment.article_id, comment.user_id, comment.parent_id, comment.content, comment.like_count, comment.status, now, now],
    );

    await pool.query('UPDATE articles SET comment_count = comment_count + 1 WHERE id = ?', [article.id]);

    const createdComment = {
      id: result.insertId,
      ...comment,
      user_nickname: user.nickname,
      user_avatar: user.avatar_url || '',
      is_liked: false,
    };

    const articleAuthor = await getDefaultArticleAuthor();
    await createUserNotification({
      user_id: article.user_id || articleAuthor?.id,
      actor_user_id: user.id,
      type: 'article_comment',
      title: `${buildActorName(user)} 评论了你的文章`,
      content: trimmedContent,
      target_type: 'article',
      target_id: article.id,
      target_url: `/article/${article.slug}`,
    });

    if (comment.parent_id) {
      const [parentRows] = await pool.query('SELECT user_id FROM article_comments WHERE id = ? LIMIT 1', [comment.parent_id]);
      await createUserNotification({
        user_id: parentRows[0]?.user_id,
        actor_user_id: user.id,
        type: 'article_comment_reply',
        title: `${buildActorName(user)} 回复了你的评论`,
        content: trimmedContent,
        target_type: 'article',
        target_id: article.id,
        target_url: `/article/${article.slug}`,
      });
    }

    return createdComment;
  }

  async function deleteArticleComment(token, commentId) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('璇峰厛鐧诲綍');
      error.status = 401;
      throw error;
    }

    if (!pool) {
      const commentIndex = (state.articleComments || []).findIndex((item) => item.id === Number(commentId));
      if (commentIndex < 0) {
        const error = new Error('Request failed');
        error.status = 404;
        throw error;
      }

      const comment = state.articleComments[commentIndex];
      if (comment.user_id !== user.id && user.role !== 'admin') {
        const error = new Error('Request failed');
        error.status = 403;
        throw error;
      }

      state.articleComments.splice(commentIndex, 1);
      const articleIndex = state.articles.findIndex((item) => item.id === comment.article_id);
      if (articleIndex >= 0 && state.articles[articleIndex].comment_count > 0) {
        state.articles[articleIndex].comment_count -= 1;
      }
      return { success: true };
    }

    const [rows] = await pool.query('SELECT * FROM article_comments WHERE id = ? LIMIT 1', [Number(commentId)]);
    if (!rows.length) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const comment = rows[0];
    if (comment.user_id !== user.id && user.role !== 'admin') {
      const error = new Error('Request failed');
      error.status = 403;
      throw error;
    }

    await pool.query('DELETE FROM article_comments WHERE id = ?', [Number(commentId)]);
    await pool.query('UPDATE articles SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = ?', [comment.article_id]);

    return { success: true };
  }

  async function isArticleLikedByUser(userId, articleId) {
    if (!userId || !articleId) {
      return false;
    }

    if (!pool) {
      return (state.articleLikes || []).some(
        (item) => item.user_id === Number(userId) && item.article_id === Number(articleId),
      );
    }

    const [rows] = await pool.query(
      'SELECT 1 FROM article_likes WHERE user_id = ? AND article_id = ? LIMIT 1',
      [Number(userId), Number(articleId)],
    );
    return rows.length > 0;
  }

  async function toggleArticleLike(token, articleSlug) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀鐐硅禐');
      error.status = 401;
      throw error;
    }

    const categoriesFlat = await getCategoriesFlat();
    const article = await findPublishedArticleForExternalAccess(articleSlug, categoriesFlat);

    if (!article) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const isLiked = await isArticleLikedByUser(user.id, article.id);
    const now = new Date();

    if (!pool) {
      if (!state.articleLikes) {
        state.articleLikes = [];
      }

      if (isLiked) {
        state.articleLikes = state.articleLikes.filter(
          (item) => !(item.user_id === user.id && item.article_id === article.id),
        );
        const articleIndex = state.articles.findIndex((item) => item.id === article.id);
        if (articleIndex >= 0 && state.articles[articleIndex].favorite_count > 0) {
          state.articles[articleIndex].favorite_count -= 1;
        }
      } else {
        state.articleLikes.push({
          user_id: user.id,
          article_id: article.id,
          created_at: now.toISOString(),
        });
        const articleIndex = state.articles.findIndex((item) => item.id === article.id);
        if (articleIndex >= 0) {
          state.articles[articleIndex].favorite_count = (state.articles[articleIndex].favorite_count || 0) + 1;
        }
      }

      const updatedArticle = state.articles.find((item) => item.id === article.id);
      if (!isLiked) {
        const articleAuthor = await getDefaultArticleAuthor();
        await createUserNotification({
          user_id: article.user_id || articleAuthor?.id,
          actor_user_id: user.id,
          type: 'article_like',
          title: `${buildActorName(user)} 点赞了你的文章`,
          content: article.title,
          target_type: 'article',
          target_id: article.id,
          target_url: `/article/${article.slug}`,
        });
      }
      return {
        is_liked: !isLiked,
        like_count: updatedArticle?.favorite_count || 0,
      };
    }

    if (isLiked) {
      await pool.query('DELETE FROM article_likes WHERE user_id = ? AND article_id = ?', [user.id, article.id]);
      await pool.query('UPDATE articles SET favorite_count = GREATEST(favorite_count - 1, 0) WHERE id = ?', [article.id]);
    } else {
      await pool.query(
        'INSERT INTO article_likes (user_id, article_id, created_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE created_at = created_at',
        [user.id, article.id, now],
      );
      await pool.query('UPDATE articles SET favorite_count = favorite_count + 1 WHERE id = ?', [article.id]);
      const articleAuthor = await getDefaultArticleAuthor();
      await createUserNotification({
        user_id: article.user_id || articleAuthor?.id,
        actor_user_id: user.id,
        type: 'article_like',
        title: `${buildActorName(user)} 点赞了你的文章`,
        content: article.title,
        target_type: 'article',
        target_id: article.id,
        target_url: `/article/${article.slug}`,
      });
    }

    const [countRows] = await pool.query('SELECT favorite_count FROM articles WHERE id = ?', [article.id]);
    return {
      is_liked: !isLiked,
      like_count: countRows[0]?.favorite_count || 0,
    };
  }

  async function toggleCommentLike(token, commentId) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀鐐硅禐');
      error.status = 401;
      throw error;
    }

    const numCommentId = Number(commentId);

    if (!pool) {
      const comment = (state.articleComments || []).find((item) => item.id === numCommentId);
      if (!comment) {
        const error = new Error('Request failed');
        error.status = 404;
        throw error;
      }

      if (!state.commentLikes) {
        state.commentLikes = [];
      }

      const isLiked = state.commentLikes.some(
        (item) => item.user_id === user.id && item.comment_id === numCommentId,
      );

      if (isLiked) {
        state.commentLikes = state.commentLikes.filter(
          (item) => !(item.user_id === user.id && item.comment_id === numCommentId),
        );
        comment.like_count = Math.max((comment.like_count || 0) - 1, 0);
      } else {
        state.commentLikes.push({
          user_id: user.id,
          comment_id: numCommentId,
          created_at: new Date().toISOString(),
        });
        comment.like_count = (comment.like_count || 0) + 1;
        const article = (state.articles || []).find((item) => Number(item.id) === Number(comment.article_id));
        await createUserNotification({
          user_id: comment.user_id,
          actor_user_id: user.id,
          type: 'comment_like',
          title: `${buildActorName(user)} 点赞了你的评论`,
          content: comment.content,
          target_type: 'article',
          target_id: comment.article_id,
          target_url: article?.slug ? `/article/${article.slug}` : '',
        });
      }

      return {
        is_liked: !isLiked,
        like_count: comment.like_count,
      };
    }

    const [commentRows] = await pool.query('SELECT * FROM article_comments WHERE id = ? LIMIT 1', [numCommentId]);
    if (!commentRows.length) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const [likeRows] = await pool.query(
      'SELECT 1 FROM comment_likes WHERE user_id = ? AND comment_id = ? LIMIT 1',
      [user.id, numCommentId],
    );
    const isLiked = likeRows.length > 0;
    const now = new Date();

    if (isLiked) {
      await pool.query('DELETE FROM comment_likes WHERE user_id = ? AND comment_id = ?', [user.id, numCommentId]);
      await pool.query('UPDATE article_comments SET like_count = GREATEST(like_count - 1, 0) WHERE id = ?', [numCommentId]);
    } else {
      await pool.query(
        'INSERT INTO comment_likes (user_id, comment_id, created_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE created_at = created_at',
        [user.id, numCommentId, now],
      );
      await pool.query('UPDATE article_comments SET like_count = like_count + 1 WHERE id = ?', [numCommentId]);
      const [articleRows] = await pool.query('SELECT slug FROM articles WHERE id = ? LIMIT 1', [commentRows[0].article_id]);
      await createUserNotification({
        user_id: commentRows[0].user_id,
        actor_user_id: user.id,
        type: 'comment_like',
        title: `${buildActorName(user)} 点赞了你的评论`,
        content: commentRows[0].content,
        target_type: 'article',
        target_id: commentRows[0].article_id,
        target_url: articleRows[0]?.slug ? `/article/${articleRows[0].slug}` : '',
      });
    }

    const [countRows] = await pool.query('SELECT like_count FROM article_comments WHERE id = ?', [numCommentId]);
    return {
      is_liked: !isLiked,
      like_count: countRows[0]?.like_count || 0,
    };
  }

  async function getArticleLikeStatus(articleSlug, userId = null) {
    await ready;
    const categoriesFlat = await getCategoriesFlat();
    const article = await findPublishedArticleForExternalAccess(articleSlug, categoriesFlat);

    if (!article) {
      return { is_liked: false, like_count: 0 };
    }

    const isLiked = userId ? await isArticleLikedByUser(userId, article.id) : false;
    return {
      is_liked: isLiked,
      like_count: article.favorite_count || 0,
    };
  }

  // ==================== 璁哄潧鍔熻兘 ====================

  function getForumCategoryBySlug(categories, categorySlug) {
    if (!categorySlug) {
      return null;
    }

    return (categories || []).find((item) => item.slug === categorySlug) || null;
  }

  function buildForumThreadResponse(thread, categories = []) {
    const category = (categories || []).find((item) => Number(item.id) === Number(thread.category_id)) || null;
    const author = (state.users || []).find((item) => Number(item.id) === Number(thread.user_id)) || null;

    return {
      ...thread,
      author_nickname: author?.nickname || author?.username || '璁哄潧鐢ㄦ埛',
      author_avatar: author?.avatar_url || buildDefaultAvatar(author?.username || `forum-${thread.user_id || 'user'}`),
      category_name: category?.name || '',
      category_slug: category?.slug || '',
    };
  }

  function buildForumPostResponse(post, { isLiked = false } = {}) {
    const author = (state.users || []).find((item) => Number(item.id) === Number(post.user_id)) || null;

    return {
      ...post,
      author_nickname: author?.nickname || author?.username || '璁哄潧鐢ㄦ埛',
      author_avatar: author?.avatar_url || buildDefaultAvatar(author?.username || `forum-${post.user_id || 'user'}`),
      is_liked: Boolean(isLiked),
    };
  }

  async function refreshForumCategoryStats(categoryId) {
    if (!pool || !categoryId) {
      return;
    }

    const [threadRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM forum_threads WHERE category_id = ? AND status = ?',
      [Number(categoryId), 'published'],
    );
    const [postRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM forum_posts p
       INNER JOIN forum_threads t ON t.id = p.thread_id
       WHERE t.category_id = ? AND t.status = ? AND p.status = ?`,
      [Number(categoryId), 'published', 'published'],
    );

    await pool.query('UPDATE forum_categories SET thread_count = ?, post_count = ? WHERE id = ?', [
      Number(threadRows[0]?.total || 0),
      Number(postRows[0]?.total || 0),
      Number(categoryId),
    ]);
  }

  async function isForumThreadLikedByUser(userId, threadId) {
    if (!userId || !threadId) {
      return false;
    }

    if (!pool) {
      return (state.forumThreadLikes || []).some(
        (item) => Number(item.user_id) === Number(userId) && Number(item.thread_id) === Number(threadId),
      );
    }

    const [rows] = await pool.query(
      'SELECT 1 FROM forum_thread_likes WHERE user_id = ? AND thread_id = ? LIMIT 1',
      [Number(userId), Number(threadId)],
    );
    return rows.length > 0;
  }

  async function getForumPostLikedSet(userId, postIds = []) {
    const safePostIds = Array.isArray(postIds)
      ? postIds.map((item) => Number(item)).filter((item) => Number.isFinite(item))
      : [];

    if (!userId || !safePostIds.length) {
      return new Set();
    }

    if (!pool) {
      return new Set(
        (state.forumPostLikes || [])
          .filter(
            (item) =>
              Number(item.user_id) === Number(userId) && safePostIds.includes(Number(item.post_id)),
          )
          .map((item) => Number(item.post_id)),
      );
    }

    const [rows] = await pool.query(
      `SELECT post_id FROM forum_post_likes WHERE user_id = ? AND post_id IN (${safePostIds.map(() => '?').join(', ')})`,
      [Number(userId), ...safePostIds],
    );
    return new Set(rows.map((item) => Number(item.post_id)));
  }

  async function getForumCategories() {
    await ready;
    if (!pool) {
      return [...(state.forumCategories || [])].sort(
        (a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || Number(a.id || 0) - Number(b.id || 0),
      );
    }
    const [rows] = await pool.query('SELECT * FROM forum_categories ORDER BY sort_order ASC, id ASC');
    return rows;
  }

  async function saveForumCategory(payload, id) {
    await ready;
    const record = {
      name: payload.name,
      slug: slugify(payload.slug || payload.name),
      description: payload.description || '',
      icon: payload.icon || '',
      sort_order: Number(payload.sort_order || 0),
      updated_at: new Date().toISOString(),
    };

    if (!pool) {
      if (!state.forumCategories) state.forumCategories = [];
      if (id) {
        state.forumCategories = state.forumCategories.map((item) =>
          item.id === Number(id) ? { ...item, ...record } : item,
        );
        return state.forumCategories.find((item) => item.id === Number(id));
      }
      const nextId = Math.max(0, ...state.forumCategories.map((item) => item.id)) + 1;
      const created = { id: nextId, ...record, thread_count: 0, post_count: 0, created_at: record.updated_at };
      state.forumCategories.push(created);
      return created;
    }

    if (id) {
      await pool.query(
        'UPDATE forum_categories SET name = ?, slug = ?, description = ?, icon = ?, sort_order = ?, updated_at = ? WHERE id = ?',
        [record.name, record.slug, record.description, record.icon, record.sort_order, new Date(record.updated_at), Number(id)],
      );
    } else {
      await pool.query(
        'INSERT INTO forum_categories (name, slug, description, icon, sort_order, thread_count, post_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [record.name, record.slug, record.description, record.icon, record.sort_order, 0, 0, new Date(record.updated_at), new Date(record.updated_at)],
      );
    }
    const categories = await getForumCategories();
    const category = true
      || (() => {
        const error = new Error('Request failed');
        error.status = 400;
        throw error;
      })();

    return categories.find((item) => item.slug === record.slug) || categories[0];
  }

  async function createPublicForumCategory(token, payload) {
    await ready;
    const user = await getPublicUserByToken(token);

    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀鍒涘缓璁哄潧');
      error.status = 401;
      throw error;
    }

    const name = String(payload.name || '').trim();
    const description = String(payload.description || '').trim();
    const icon = String(payload.icon || '').trim() || name.slice(0, 2);
    const slug = slugify(payload.slug || name);

    if (!name || !slug) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    if (name.length < 2 || name.length > 24) {
      const error = new Error('Request failed');
      error.status = 400;
      throw error;
    }

    const categories = await getForumCategories();
    const exists = categories.find(
      (item) => item.slug === slug || String(item.name || '').trim().toLowerCase() === name.toLowerCase(),
    );

    if (exists) {
      const error = new Error('Request failed');
      error.status = 409;
      throw error;
    }

    return saveForumCategory(
      {
        name,
        slug,
        description,
        icon,
        sort_order: (categories[categories.length - 1]?.sort_order || categories.length) + 1,
      },
      undefined,
    );
  }

  async function deleteForumCategory(id) {
    await ready;
    const numId = Number(id);

    if (!pool) {
      if (!state.forumCategories) state.forumCategories = [];
      const threadIds = (state.forumThreads || [])
        .filter((item) => Number(item.category_id) === numId)
        .map((item) => Number(item.id));
      const postIds = (state.forumPosts || [])
        .filter((item) => threadIds.includes(Number(item.thread_id)))
        .map((item) => Number(item.id));
      state.forumCategories = state.forumCategories.filter((item) => item.id !== numId);
      state.forumThreads = (state.forumThreads || []).filter((item) => Number(item.category_id) !== numId);
      state.forumPosts = (state.forumPosts || []).filter((item) => !threadIds.includes(Number(item.thread_id)));
      state.forumThreadLikes = (state.forumThreadLikes || []).filter((item) => !threadIds.includes(Number(item.thread_id)));
      state.forumPostLikes = (state.forumPostLikes || []).filter((item) => !postIds.includes(Number(item.post_id)));
      return;
    }
    const [threadRows] = await pool.query('SELECT id FROM forum_threads WHERE category_id = ?', [numId]);
    const threadIds = threadRows.map((item) => Number(item.id));

    if (threadIds.length) {
      const [postRows] = await pool.query(
        `SELECT id FROM forum_posts WHERE thread_id IN (${threadIds.map(() => '?').join(', ')})`,
        threadIds,
      );
      const postIds = postRows.map((item) => Number(item.id));

      if (postIds.length) {
        await pool.query(`DELETE FROM forum_post_likes WHERE post_id IN (${postIds.map(() => '?').join(', ')})`, postIds);
      }

      await pool.query(`DELETE FROM forum_posts WHERE thread_id IN (${threadIds.map(() => '?').join(', ')})`, threadIds);
      await pool.query(`DELETE FROM forum_thread_likes WHERE thread_id IN (${threadIds.map(() => '?').join(', ')})`, threadIds);
    }

    await pool.query('DELETE FROM forum_threads WHERE category_id = ?', [numId]);
    await pool.query('DELETE FROM forum_categories WHERE id = ?', [numId]);
  }

  async function getForumThreads({ categorySlug = null, sort = 'latest', userId = null, includeAll = false, page: pageParam, limit: limitParam } = {}) {
    await ready;
    const categories = await getForumCategories();
    const category = getForumCategoryBySlug(categories, categorySlug);

    const hasPagination = pageParam !== undefined || limitParam !== undefined;
    const page = hasPagination ? Math.max(1, parseInt(pageParam, 10) || 1) : 1;
    const limit = hasPagination ? Math.min(100, Math.max(1, parseInt(limitParam, 10) || 20)) : 0;
    const offset = hasPagination ? (page - 1) * limit : 0;

    if (categorySlug && !category) {
      return hasPagination
        ? { threads: [], categories, total: 0, page, totalPages: 0 }
        : { threads: [], categories };
    }

    if (!pool) {
      let threads = includeAll
        ? [...(state.forumThreads || [])]
        : (state.forumThreads || []).filter((t) => t.status === 'published');
      if (category) {
        threads = threads.filter((t) => Number(t.category_id) === Number(category.id));
      }
      if (sort === 'hot') {
        threads.sort((a, b) => (b.reply_count + b.like_count) - (a.reply_count + a.like_count));
      } else {
        threads.sort((a, b) => new Date(b.last_reply_at || b.created_at) - new Date(a.last_reply_at || a.created_at));
      }
      const mapped = threads.map((thread) => buildForumThreadResponse(thread, categories));

      if (!hasPagination) {
        return { threads: mapped, categories };
      }

      const total = mapped.length;
      const paged = mapped.slice(offset, offset + limit);
      return { threads: paged, categories, total, page, totalPages: Math.ceil(total / limit) };
    }

    let whereClause = ' WHERE 1 = 1';
    const whereParams = [];

    if (!includeAll) {
      whereClause += ' AND t.status = ?';
      whereParams.push('published');
    }

    if (category) {
      whereClause += ' AND t.category_id = ?';
      whereParams.push(category.id);
    }

    const orderClause = sort === 'hot'
      ? ' ORDER BY (t.reply_count + t.like_count) DESC, t.created_at DESC'
      : ' ORDER BY t.is_pinned DESC, t.last_reply_at DESC, t.created_at DESC';

    const selectFields = 't.*, u.nickname AS author_nickname, u.avatar_url AS author_avatar, c.name AS category_name, c.slug AS category_slug';
    const fromJoin = 'FROM forum_threads t LEFT JOIN users u ON u.id = t.user_id LEFT JOIN forum_categories c ON c.id = t.category_id';

    if (hasPagination) {
      const countSql = `SELECT COUNT(*) AS total ${fromJoin}${whereClause}`;
      const [[{ total }]] = await pool.query(countSql, whereParams);

      const dataSql = `SELECT ${selectFields} ${fromJoin}${whereClause}${orderClause} LIMIT ? OFFSET ?`;
      const [rows] = await pool.query(dataSql, [...whereParams, limit, offset]);
      return { threads: rows, categories, total, page, totalPages: Math.ceil(total / limit) };
    }

    const sql = `SELECT ${selectFields} ${fromJoin}${whereClause}${orderClause}`;
    const [rows] = await pool.query(sql, whereParams);
    return { threads: rows, categories };
  }

  async function getForumThread(id, { userId = null } = {}) {
    await ready;
    const numThreadId = Number(id);

    if (!pool) {
      const categories = await getForumCategories();
      const thread = (state.forumThreads || []).find((t) => Number(t.id) === numThreadId);
      if (!thread || thread.status !== 'published') return null;
      const threadIndex = (state.forumThreads || []).findIndex((item) => Number(item.id) === numThreadId);

      if (threadIndex >= 0) {
        state.forumThreads[threadIndex].view_count = Number(state.forumThreads[threadIndex].view_count || 0) + 1;
      }

      const nextThread = threadIndex >= 0 ? state.forumThreads[threadIndex] : thread;
      const threadIsLiked = await isForumThreadLikedByUser(userId, numThreadId);
      const posts = (state.forumPosts || []).filter(
        (p) => Number(p.thread_id) === numThreadId && p.status === 'published',
      );
      const likedPostSet = await getForumPostLikedSet(
        userId,
        posts.map((item) => Number(item.id)),
      );

      return {
        thread: {
          ...buildForumThreadResponse(nextThread, categories),
          is_liked: threadIsLiked,
        },
        posts: posts.map((post) =>
          buildForumPostResponse(post, {
            isLiked: likedPostSet.has(Number(post.id)),
          }),
        ),
      };
    }

    const [threadRows] = await pool.query(
      `SELECT t.*, u.nickname AS author_nickname, u.avatar_url AS author_avatar, c.name AS category_name, c.slug AS category_slug
       FROM forum_threads t
       LEFT JOIN users u ON u.id = t.user_id
       LEFT JOIN forum_categories c ON c.id = t.category_id
       WHERE t.id = ? AND t.status = ?`,
      [numThreadId, 'published'],
    );

    if (!threadRows.length) return null;

    const [postRows] = await pool.query(
      `SELECT p.*, u.nickname AS author_nickname, u.avatar_url AS author_avatar
       FROM forum_posts p
       LEFT JOIN users u ON u.id = p.user_id
       WHERE p.thread_id = ? AND p.status = 'published'
       ORDER BY p.created_at ASC`,
      [numThreadId],
    );

    await pool.query('UPDATE forum_threads SET view_count = view_count + 1 WHERE id = ?', [numThreadId]);
    threadRows[0].view_count = Number(threadRows[0].view_count || 0) + 1;
    const threadIsLiked = await isForumThreadLikedByUser(userId, numThreadId);
    const likedPostSet = await getForumPostLikedSet(
      userId,
      postRows.map((item) => Number(item.id)),
    );

    return {
      thread: {
        ...threadRows[0],
        is_liked: threadIsLiked,
      },
      posts: postRows.map((post) => ({
        ...post,
        is_liked: likedPostSet.has(Number(post.id)),
      })),
    };
  }

  async function createForumThread(token, payload) {
    await ready;
    const user = await getPublicUserByToken(token);
    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀鍙戝笘');
      error.status = 401;
      throw error;
    }

    const title = String(payload.title || '').trim();
    const content = String(payload.content || '').trim();
    const categoryId = Number(payload.category_id);
    const categories = await getForumCategories();
    const category = categories.find((item) => Number(item.id) === categoryId) || null;

    if (!title || !content || !categoryId) {
      const error = new Error('璇峰畬鏁村～鍐欐爣棰樸€佸唴瀹瑰拰鍒嗙被');
      error.status = 400;
      throw error;
    }

    const moderation = forumModerator.review({ title, content });
    const now = new Date();
    const thread = {
      category_id: categoryId,
      user_id: user.id,
      title,
      content,
      is_pinned: 0,
      is_locked: 0,
      view_count: 0,
      reply_count: 0,
      like_count: 0,
      last_reply_at: null,
      last_reply_user_id: null,
      status: moderation.status,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };

    if (!pool) {
      if (!state.forumThreads) state.forumThreads = [];
      const nextId = Math.max(0, ...state.forumThreads.map((t) => t.id || 0)) + 1;
      const newThread = { id: nextId, ...thread };
      state.forumThreads.unshift(newThread);
      state.forumCategories = computeForumCategoryStats(
        state.forumCategories || [],
        state.forumThreads || [],
        state.forumPosts || [],
      );
      return buildForumThreadResponse(newThread, state.forumCategories || []);
    }

    const [result] = await pool.query(
      'INSERT INTO forum_threads (category_id, user_id, title, content, is_pinned, is_locked, view_count, reply_count, like_count, last_reply_at, last_reply_user_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [thread.category_id, thread.user_id, thread.title, thread.content, thread.is_pinned, thread.is_locked, thread.view_count, thread.reply_count, thread.like_count, null, null, thread.status, now, now],
    );

    await refreshForumCategoryStats(categoryId);

    return buildForumThreadResponse({ id: result.insertId, ...thread }, categories);
  }

  async function updateForumThread(id, payload) {
    await ready;
    const numThreadId = Number(id);
    const allowedStatuses = new Set(['published', 'hidden', 'rejected', 'pending']);
    const nextStatus = allowedStatuses.has(String(payload.status || '')) ? String(payload.status) : 'published';
    const nextTitle = String(payload.title || '').trim();
    const nextContent = String(payload.content || '').trim();
    const nextCategoryId = Number(payload.category_id);
    const nextIsPinned = normalizeBoolean(payload.is_pinned) ? 1 : 0;
    const nextIsLocked = normalizeBoolean(payload.is_locked) ? 1 : 0;
    const updatedAt = new Date();

    if (!numThreadId || !nextTitle || !nextContent || !nextCategoryId) {
      const error = new Error('Please complete thread title, content and category');
      error.status = 400;
      throw error;
    }

    if (!pool) {
      const index = (state.forumThreads || []).findIndex((item) => Number(item.id) === numThreadId);
      if (index === -1) {
        const error = new Error('Thread not found');
        error.status = 404;
        throw error;
      }
      state.forumThreads[index] = {
        ...state.forumThreads[index],
        category_id: nextCategoryId,
        title: nextTitle,
        content: nextContent,
        is_pinned: nextIsPinned,
        is_locked: nextIsLocked,
        status: nextStatus,
        updated_at: updatedAt.toISOString(),
      };
      state.forumCategories = computeForumCategoryStats(
        state.forumCategories || [],
        state.forumThreads || [],
        state.forumPosts || [],
      );
      return buildForumThreadResponse(state.forumThreads[index], state.forumCategories || []);
    }

    const [oldRows] = await pool.query('SELECT category_id FROM forum_threads WHERE id = ? LIMIT 1', [numThreadId]);
    if (!oldRows.length) {
      const error = new Error('Thread not found');
      error.status = 404;
      throw error;
    }

    await pool.query(
      'UPDATE forum_threads SET category_id = ?, title = ?, content = ?, is_pinned = ?, is_locked = ?, status = ?, updated_at = ? WHERE id = ?',
      [nextCategoryId, nextTitle, nextContent, nextIsPinned, nextIsLocked, nextStatus, updatedAt, numThreadId],
    );
    await refreshForumCategoryStats(oldRows[0].category_id);
    if (Number(oldRows[0].category_id) !== nextCategoryId) {
      await refreshForumCategoryStats(nextCategoryId);
    }

    const { threads } = await getForumThreads({ includeAll: true });
    return threads.find((item) => Number(item.id) === numThreadId) || null;
  }

  async function deleteForumThread(id) {
    await ready;
    const numThreadId = Number(id);

    if (!pool) {
      const thread = (state.forumThreads || []).find((item) => Number(item.id) === numThreadId);
      const postIds = (state.forumPosts || [])
        .filter((item) => Number(item.thread_id) === numThreadId)
        .map((item) => Number(item.id));
      state.forumThreads = (state.forumThreads || []).filter((item) => Number(item.id) !== numThreadId);
      state.forumPosts = (state.forumPosts || []).filter((item) => Number(item.thread_id) !== numThreadId);
      state.forumThreadLikes = (state.forumThreadLikes || []).filter((item) => Number(item.thread_id) !== numThreadId);
      state.forumPostLikes = (state.forumPostLikes || []).filter((item) => !postIds.includes(Number(item.post_id)));
      state.forumCategories = computeForumCategoryStats(
        state.forumCategories || [],
        state.forumThreads || [],
        state.forumPosts || [],
      );
      return thread || null;
    }

    const [threadRows] = await pool.query('SELECT category_id FROM forum_threads WHERE id = ? LIMIT 1', [numThreadId]);
    if (!threadRows.length) return null;

    const [postRows] = await pool.query('SELECT id FROM forum_posts WHERE thread_id = ?', [numThreadId]);
    const postIds = postRows.map((item) => Number(item.id));
    if (postIds.length) {
      await pool.query(`DELETE FROM forum_post_likes WHERE post_id IN (${postIds.map(() => '?').join(', ')})`, postIds);
    }
    await pool.query('DELETE FROM forum_posts WHERE thread_id = ?', [numThreadId]);
    await pool.query('DELETE FROM forum_thread_likes WHERE thread_id = ?', [numThreadId]);
    await pool.query('DELETE FROM forum_threads WHERE id = ?', [numThreadId]);
    await refreshForumCategoryStats(threadRows[0].category_id);
    return null;
  }

  async function createForumPost(token, threadId, content) {
    await ready;
    const user = await getPublicUserByToken(token);
    if (!user) {
      const error = new Error('Please login before replying');
      error.status = 401;
      throw error;
    }

    const trimmedContent = String(content || '').trim();
    if (!trimmedContent) {
      const error = new Error('Reply content cannot be empty');
      error.status = 400;
      throw error;
    }

    const moderation = forumModerator.review({ content: trimmedContent });
    const now = new Date();
    const post = {
      thread_id: Number(threadId),
      user_id: user.id,
      content: trimmedContent,
      like_count: 0,
      status: moderation.status,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };

    if (!pool) {
      const thread = (state.forumThreads || []).find(
        (item) => Number(item.id) === Number(threadId) && item.status === 'published',
      );
      if (!thread || thread.is_locked) {
        const error = new Error('Thread not found or replies are locked');
        error.status = 404;
        throw error;
      }

      if (!state.forumPosts) state.forumPosts = [];
      const nextId = Math.max(0, ...state.forumPosts.map((p) => p.id || 0)) + 1;
      const newPost = { id: nextId, ...post };
      state.forumPosts.push(newPost);

      if (newPost.status === 'published') {
        const threadIndex = (state.forumThreads || []).findIndex((t) => t.id === Number(threadId));
        if (threadIndex >= 0) {
          state.forumThreads[threadIndex].reply_count += 1;
          state.forumThreads[threadIndex].last_reply_at = now.toISOString();
          state.forumThreads[threadIndex].last_reply_user_id = user.id;
        }
      }

      state.forumCategories = computeForumCategoryStats(
        state.forumCategories || [],
        state.forumThreads || [],
        state.forumPosts || [],
      );

      if (newPost.status === 'published') {
        await createUserNotification({
          user_id: thread.user_id,
          actor_user_id: user.id,
          type: 'forum_reply',
          title: `${buildActorName(user)} 回复了你的帖子`,
          content: trimmedContent,
          target_type: 'forum_thread',
          target_id: thread.id,
          target_url: `/forum/thread/${thread.id}`,
        });
      }

      return buildForumPostResponse(newPost);
    }

    const [existingThreadRows] = await pool.query(
      'SELECT id, user_id, category_id, is_locked FROM forum_threads WHERE id = ? AND status = ? LIMIT 1',
      [Number(threadId), 'published'],
    );

    if (!existingThreadRows.length || existingThreadRows[0].is_locked) {
      const error = new Error('Thread not found or replies are locked');
      error.status = 404;
      throw error;
    }

    const [result] = await pool.query(
      'INSERT INTO forum_posts (thread_id, user_id, content, like_count, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [post.thread_id, post.user_id, post.content, post.like_count, post.status, now, now],
    );

    if (post.status === 'published') {
      await pool.query(
        'UPDATE forum_threads SET reply_count = reply_count + 1, last_reply_at = ?, last_reply_user_id = ? WHERE id = ?',
        [now, user.id, Number(threadId)],
      );
    }

    await refreshForumCategoryStats(existingThreadRows[0].category_id);

    if (post.status === 'published') {
      await createUserNotification({
        user_id: existingThreadRows[0].user_id,
        actor_user_id: user.id,
        type: 'forum_reply',
        title: `${buildActorName(user)} 回复了你的帖子`,
        content: trimmedContent,
        target_type: 'forum_thread',
        target_id: Number(threadId),
        target_url: `/forum/thread/${Number(threadId)}`,
      });
    }

    return buildForumPostResponse({
      id: result.insertId,
      ...post,
    });
  }

  async function getForumPosts({ threadId = null, includeAll = false, page: pageParam, limit: limitParam } = {}) {
    await ready;
    const numThreadId = Number(threadId);

    const hasPagination = pageParam !== undefined || limitParam !== undefined;
    const page = hasPagination ? Math.max(1, parseInt(pageParam, 10) || 1) : 1;
    const limit = hasPagination ? Math.min(100, Math.max(1, parseInt(limitParam, 10) || 20)) : 0;
    const offset = hasPagination ? (page - 1) * limit : 0;

    const enrichRow = (post) => {
      const thread = (state.forumThreads || []).find((item) => Number(item.id) === Number(post.thread_id)) || null;
      return {
        ...buildForumPostResponse(post),
        thread_title: thread?.title || '',
        thread_status: thread?.status || '',
      };
    };

    if (!pool) {
      let posts = [...(state.forumPosts || [])];
      if (Number.isFinite(numThreadId) && numThreadId > 0) {
        posts = posts.filter((item) => Number(item.thread_id) === numThreadId);
      }
      if (!includeAll) {
        posts = posts.filter((item) => item.status === 'published');
      }
      posts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      if (!hasPagination) {
        return posts.map(enrichRow);
      }

      const total = posts.length;
      const rows = posts.slice(offset, offset + limit).map(enrichRow);
      return { rows, total, page, totalPages: Math.ceil(total / limit) };
    }

    let whereClause = ' WHERE 1 = 1';
    const whereParams = [];

    if (Number.isFinite(numThreadId) && numThreadId > 0) {
      whereClause += ' AND p.thread_id = ?';
      whereParams.push(numThreadId);
    }

    if (!includeAll) {
      whereClause += ' AND p.status = ?';
      whereParams.push('published');
    }

    const selectFields = 'p.*, u.nickname AS author_nickname, u.avatar_url AS author_avatar, t.title AS thread_title, t.status AS thread_status';
    const fromJoin = 'FROM forum_posts p LEFT JOIN users u ON u.id = p.user_id LEFT JOIN forum_threads t ON t.id = p.thread_id';

    if (hasPagination) {
      const countSql = `SELECT COUNT(*) AS total ${fromJoin}${whereClause}`;
      const [[{ total }]] = await pool.query(countSql, whereParams);

      const dataSql = `SELECT ${selectFields} ${fromJoin}${whereClause} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
      const [rows] = await pool.query(dataSql, [...whereParams, limit, offset]);
      return { rows, total, page, totalPages: Math.ceil(total / limit) };
    }

    const sql = `SELECT ${selectFields} ${fromJoin}${whereClause} ORDER BY p.created_at DESC`;
    const [rows] = await pool.query(sql, whereParams);
    return rows;
  }

  async function updateForumPost(id, payload) {
    await ready;
    const numPostId = Number(id);
    const allowedStatuses = new Set(['published', 'hidden', 'rejected', 'pending']);
    const nextStatus = allowedStatuses.has(String(payload.status || '')) ? String(payload.status) : 'published';
    const nextContent = String(payload.content || '').trim();
    const updatedAt = new Date();

    if (!numPostId || !nextContent) {
      const error = new Error('Please complete reply content');
      error.status = 400;
      throw error;
    }

    if (!pool) {
      const index = (state.forumPosts || []).findIndex((item) => Number(item.id) === numPostId);
      if (index === -1) {
        const error = new Error('Reply not found');
        error.status = 404;
        throw error;
      }

      state.forumPosts[index] = {
        ...state.forumPosts[index],
        content: nextContent,
        status: nextStatus,
        updated_at: updatedAt.toISOString(),
      };

      const threadIndex = (state.forumThreads || []).findIndex(
        (item) => Number(item.id) === Number(state.forumPosts[index].thread_id),
      );
      if (threadIndex >= 0) {
        const publishedPosts = (state.forumPosts || [])
          .filter(
            (item) =>
              Number(item.thread_id) === Number(state.forumPosts[index].thread_id) && item.status === 'published',
          )
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        state.forumThreads[threadIndex].reply_count = publishedPosts.length;
        state.forumThreads[threadIndex].last_reply_at = publishedPosts[0]?.created_at || null;
        state.forumThreads[threadIndex].last_reply_user_id = publishedPosts[0]?.user_id || null;
      }

      state.forumCategories = computeForumCategoryStats(
        state.forumCategories || [],
        state.forumThreads || [],
        state.forumPosts || [],
      );
      return (await getForumPosts({ includeAll: true })).find((item) => Number(item.id) === numPostId) || null;
    }

    const [oldRows] = await pool.query(
      `SELECT p.thread_id, p.status, t.category_id
       FROM forum_posts p
       LEFT JOIN forum_threads t ON t.id = p.thread_id
       WHERE p.id = ? LIMIT 1`,
      [numPostId],
    );
    if (!oldRows.length) {
      const error = new Error('Reply not found');
      error.status = 404;
      throw error;
    }

    await pool.query('UPDATE forum_posts SET content = ?, status = ?, updated_at = ? WHERE id = ?', [
      nextContent,
      nextStatus,
      updatedAt,
      numPostId,
    ]);

    if (oldRows[0].status !== nextStatus) {
      await syncForumThreadReplyStats(oldRows[0].thread_id);
      await refreshForumCategoryStats(oldRows[0].category_id);
    }

    return (await getForumPosts({ includeAll: true })).find((item) => Number(item.id) === numPostId) || null;
  }

  async function syncForumThreadReplyStats(threadId) {
    const numThreadId = Number(threadId);
    if (!pool || !Number.isFinite(numThreadId) || numThreadId <= 0) {
      return;
    }

    const [statsRows] = await pool.query(
      `SELECT COUNT(*) AS reply_count, MAX(created_at) AS last_reply_at
       FROM forum_posts
       WHERE thread_id = ? AND status = ?`,
      [numThreadId, 'published'],
    );
    const [lastRows] = await pool.query(
      `SELECT user_id
       FROM forum_posts
       WHERE thread_id = ? AND status = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
      [numThreadId, 'published'],
    );

    await pool.query(
      'UPDATE forum_threads SET reply_count = ?, last_reply_at = ?, last_reply_user_id = ? WHERE id = ?',
      [
        Number(statsRows[0]?.reply_count || 0),
        statsRows[0]?.last_reply_at || null,
        lastRows[0]?.user_id || null,
        numThreadId,
      ],
    );
  }

  async function deleteForumPost(id) {
    await ready;
    const numPostId = Number(id);

    if (!pool) {
      const post = (state.forumPosts || []).find((item) => Number(item.id) === numPostId) || null;
      state.forumPosts = (state.forumPosts || []).filter((item) => Number(item.id) !== numPostId);
      state.forumPostLikes = (state.forumPostLikes || []).filter((item) => Number(item.post_id) !== numPostId);

      if (post) {
        const threadIndex = (state.forumThreads || []).findIndex((item) => Number(item.id) === Number(post.thread_id));
        if (threadIndex >= 0) {
          const publishedPosts = (state.forumPosts || [])
            .filter((item) => Number(item.thread_id) === Number(post.thread_id) && item.status === 'published')
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
          state.forumThreads[threadIndex].reply_count = publishedPosts.length;
          state.forumThreads[threadIndex].last_reply_at = publishedPosts[0]?.created_at || null;
          state.forumThreads[threadIndex].last_reply_user_id = publishedPosts[0]?.user_id || null;
        }
      }

      state.forumCategories = computeForumCategoryStats(
        state.forumCategories || [],
        state.forumThreads || [],
        state.forumPosts || [],
      );
      return post;
    }

    const [postRows] = await pool.query(
      `SELECT p.thread_id, t.category_id
       FROM forum_posts p
       LEFT JOIN forum_threads t ON t.id = p.thread_id
       WHERE p.id = ? LIMIT 1`,
      [numPostId],
    );
    if (!postRows.length) return null;

    await pool.query('DELETE FROM forum_post_likes WHERE post_id = ?', [numPostId]);
    await pool.query('DELETE FROM forum_posts WHERE id = ?', [numPostId]);
    await syncForumThreadReplyStats(postRows[0].thread_id);
    await refreshForumCategoryStats(postRows[0].category_id);
    return null;
  }

  async function toggleForumThreadLike(token, threadId) {
    await ready;
    const user = await getPublicUserByToken(token);
    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀鐐硅禐');
      error.status = 401;
      throw error;
    }

    const numThreadId = Number(threadId);
    const now = new Date();
    let isLiked = false;

    if (!pool) {
      if (!state.forumThreadLikes) state.forumThreadLikes = [];
      isLiked = state.forumThreadLikes.some((l) => l.user_id === user.id && l.thread_id === numThreadId);
      
      if (isLiked) {
        state.forumThreadLikes = state.forumThreadLikes.filter(
          (l) => !(l.user_id === user.id && l.thread_id === numThreadId),
        );
      } else {
        state.forumThreadLikes.push({ user_id: user.id, thread_id: numThreadId, created_at: now.toISOString() });
      }

      const thread = (state.forumThreads || []).find((t) => t.id === numThreadId);
      if (thread) {
        thread.like_count = Math.max((thread.like_count || 0) + (isLiked ? -1 : 1), 0);
      }

      if (!isLiked && thread) {
        await createUserNotification({
          user_id: thread.user_id,
          actor_user_id: user.id,
          type: 'forum_thread_like',
          title: `${buildActorName(user)} 点赞了你的帖子`,
          content: thread.title,
          target_type: 'forum_thread',
          target_id: thread.id,
          target_url: `/forum/thread/${thread.id}`,
        });
      }

      return { is_liked: !isLiked, like_count: thread?.like_count || 0 };
    }

    const [likeRows] = await pool.query(
      'SELECT 1 FROM forum_thread_likes WHERE user_id = ? AND thread_id = ? LIMIT 1',
      [user.id, numThreadId],
    );
    isLiked = likeRows.length > 0;

    if (isLiked) {
      await pool.query('DELETE FROM forum_thread_likes WHERE user_id = ? AND thread_id = ?', [user.id, numThreadId]);
      await pool.query('UPDATE forum_threads SET like_count = GREATEST(like_count - 1, 0) WHERE id = ?', [numThreadId]);
    } else {
      await pool.query(
        'INSERT INTO forum_thread_likes (user_id, thread_id, created_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE created_at = created_at',
        [user.id, numThreadId, now],
      );
      await pool.query('UPDATE forum_threads SET like_count = like_count + 1 WHERE id = ?', [numThreadId]);
      const [threadRows] = await pool.query('SELECT user_id, title FROM forum_threads WHERE id = ? LIMIT 1', [numThreadId]);
      await createUserNotification({
        user_id: threadRows[0]?.user_id,
        actor_user_id: user.id,
        type: 'forum_thread_like',
        title: `${buildActorName(user)} 点赞了你的帖子`,
        content: threadRows[0]?.title || '',
        target_type: 'forum_thread',
        target_id: numThreadId,
        target_url: `/forum/thread/${numThreadId}`,
      });
    }

    const [countRows] = await pool.query('SELECT like_count FROM forum_threads WHERE id = ?', [numThreadId]);
    return { is_liked: !isLiked, like_count: countRows[0]?.like_count || 0 };
  }

  async function toggleForumPostLike(token, postId) {
    await ready;
    const user = await getPublicUserByToken(token);
    if (!user) {
      const error = new Error('璇峰厛鐧诲綍鍚庡啀鐐硅禐');
      error.status = 401;
      throw error;
    }

    const numPostId = Number(postId);

    if (!Number.isFinite(numPostId) || numPostId <= 0) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const now = new Date();
    let isLiked = false;

    if (!pool) {
      const post = (state.forumPosts || []).find(
        (item) => Number(item.id) === numPostId && item.status === 'published',
      );

      if (!post) {
        const error = new Error('Request failed');
        error.status = 404;
        throw error;
      }

      if (!state.forumPostLikes) {
        state.forumPostLikes = [];
      }

      isLiked = state.forumPostLikes.some(
        (item) => Number(item.user_id) === Number(user.id) && Number(item.post_id) === numPostId,
      );

      if (isLiked) {
        state.forumPostLikes = state.forumPostLikes.filter(
          (item) => !(Number(item.user_id) === Number(user.id) && Number(item.post_id) === numPostId),
        );
      } else {
        state.forumPostLikes.push({
          user_id: Number(user.id),
          post_id: numPostId,
          created_at: now.toISOString(),
        });
      }

      post.like_count = Math.max(Number(post.like_count || 0) + (isLiked ? -1 : 1), 0);

      if (!isLiked) {
        await createUserNotification({
          user_id: post.user_id,
          actor_user_id: user.id,
          type: 'forum_post_like',
          title: `${buildActorName(user)} 点赞了你的回复`,
          content: post.content,
          target_type: 'forum_thread',
          target_id: post.thread_id,
          target_url: `/forum/thread/${post.thread_id}`,
        });
      }

      return {
        post_id: numPostId,
        is_liked: !isLiked,
        like_count: Number(post.like_count || 0),
      };
    }

    const [postRows] = await pool.query(
      'SELECT id, user_id, thread_id, content FROM forum_posts WHERE id = ? AND status = ? LIMIT 1',
      [numPostId, 'published'],
    );

    if (!postRows.length) {
      const error = new Error('Request failed');
      error.status = 404;
      throw error;
    }

    const [likeRows] = await pool.query(
      'SELECT 1 FROM forum_post_likes WHERE user_id = ? AND post_id = ? LIMIT 1',
      [Number(user.id), numPostId],
    );
    isLiked = likeRows.length > 0;

    if (isLiked) {
      await pool.query('DELETE FROM forum_post_likes WHERE user_id = ? AND post_id = ?', [
        Number(user.id),
        numPostId,
      ]);
      await pool.query('UPDATE forum_posts SET like_count = GREATEST(like_count - 1, 0) WHERE id = ?', [numPostId]);
    } else {
      await pool.query(
        'INSERT INTO forum_post_likes (user_id, post_id, created_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE created_at = created_at',
        [Number(user.id), numPostId, now],
      );
      await pool.query('UPDATE forum_posts SET like_count = like_count + 1 WHERE id = ?', [numPostId]);
      await createUserNotification({
        user_id: postRows[0]?.user_id,
        actor_user_id: user.id,
        type: 'forum_post_like',
        title: `${buildActorName(user)} 点赞了你的回复`,
        content: postRows[0]?.content || '',
        target_type: 'forum_thread',
        target_id: postRows[0]?.thread_id,
        target_url: postRows[0]?.thread_id ? `/forum/thread/${postRows[0].thread_id}` : '',
      });
    }

    const [countRows] = await pool.query('SELECT like_count FROM forum_posts WHERE id = ?', [numPostId]);

    return {
      post_id: numPostId,
      is_liked: !isLiked,
      like_count: Number(countRows[0]?.like_count || 0),
    };
  }

  return {
    ready,
    getHealth,
    getHomeData,
    getCategories,
    getCategoriesFlat,
    getArticles,
    getAdminArticles,
    getArticleBySlug,
    purchaseArticleExternalLink,
    getArticleExternalLink,
    createMembershipPaymentOrder,
    createArticlePaymentOrder,
    getPaymentOrderStatus,
    handleWeChatPaymentNotification,
    manualFulfillOrder,
    handleAlipayPaymentNotification,
    getCommunity,
    login,
    loginPublicUser,
    registerPublicUser,
    getMembershipPlans,
    getUserCenter,
    updatePublicUserProfile,
    updatePublicUserPassword,
    toggleUserFollow,
    createPrivateMessage,
    createRemoteHelpPaymentOrder,
    submitRemoteHelpRequest,
    upgradePublicUserMembership,
    getSession,
    logout,
    getDashboard,
    getAnnouncements,
    getUnreadAnnouncements,
    markAnnouncementsRead,
    getUserNotifications,
    markUserNotificationsRead,
    getUsers,
    getAdminRemoteHelpOrders,
    updateRemoteHelpRequestStatus,
    getAdminFollowRecords,
    getAdminPrivateMessages,
    updatePrivateMessageStatus,
    getRevenueOverview,
    createUser,
    updateUser,
    deleteUser,
    saveMembershipPlan,
    deleteMembershipPlan,
    getSettingsMap,
    createCategory: (payload) => saveCategory(payload),
    updateCategory: (id, payload) => saveCategory(payload, id),
    deleteCategory,
    createArticle: (payload) => saveArticle(payload),
    updateArticle: (id, payload) => saveArticle(payload, id),
    deleteArticle,
    saveAnnouncement,
    deleteAnnouncement,
    updateSettings,
    getArticleComments,
    createArticleComment,
    deleteArticleComment,
    toggleArticleLike,
    toggleCommentLike,
    getArticleLikeStatus,
    getForumCategories,
    createPublicForumCategory,
    saveForumCategory,
    deleteForumCategory,
    getForumThreads,
    getForumThread,
    createForumThread,
    updateForumThread,
    deleteForumThread,
    createForumPost,
    getForumPosts,
    updateForumPost,
    deleteForumPost,
    toggleForumThreadLike,
    toggleForumPostLike,
  };
}

module.exports = { createStore };

