SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE comment_likes;
TRUNCATE TABLE article_likes;
TRUNCATE TABLE article_comments;
TRUNCATE TABLE forum_post_likes;
TRUNCATE TABLE forum_thread_likes;
TRUNCATE TABLE forum_posts;
TRUNCATE TABLE forum_threads;
TRUNCATE TABLE forum_categories;
TRUNCATE TABLE payment_orders;
TRUNCATE TABLE remote_help_requests;
TRUNCATE TABLE user_private_messages;
TRUNCATE TABLE user_follows;
TRUNCATE TABLE user_external_link_daily_views;
TRUNCATE TABLE user_article_purchases;
TRUNCATE TABLE user_notifications;
TRUNCATE TABLE user_announcement_reads;
TRUNCATE TABLE site_settings;
TRUNCATE TABLE announcements;
TRUNCATE TABLE articles;
TRUNCATE TABLE categories;
TRUNCATE TABLE users;

INSERT INTO users (
  id, username, nickname, password_hash, role, avatar_url, plan_name, membership_plan_id, membership_started_at, membership_expires_at, status, created_at, updated_at
) VALUES
  (1, 'admin', '站点管理员', '6ebcc48c977071c7:23949f14fde8640476c8c4e82a5185b9a69c42d2833746101c7b5b8b4b891c481a0392a6eaf241ef406e3905ed1ef585ffceeb7cae9c1d3a2a904c0b2faf7a62', 'admin', 'https://api.dicebear.com/7.x/thumbs/svg?seed=admin', '管理员', NULL, NULL, NULL, 'active', '2026-04-01 09:00:00', '2026-04-24 10:00:00'),
  (2, 'mio', '木木', 'b03e540e8dd4b39c:eaae526204a154dfdb41feaa31af12741bb479253c88d07de75c84f326fb7256b7f6798bea7f79952871a7ac15fdb9db5c1963dc3b19ca42b37e1d66b9832b39', 'member', 'https://api.dicebear.com/7.x/thumbs/svg?seed=mio', '普通用户', NULL, NULL, NULL, 'active', '2026-04-03 10:22:00', '2026-04-24 11:03:00'),
  (3, 'member', '老夏', 'dd159d7ce90074f9:4ce34998faf868838204e1641543a522b6b66a7d55984fd3dd42640c1c20702bf501875ce97a23b011669fef5a7f83507f693247363f266ea315c11f6f097f6f', 'member', 'https://api.dicebear.com/7.x/thumbs/svg?seed=member', '年度会员', 'yearly-pro', '2026-04-10 08:00:00', '2027-04-10 08:00:00', 'active', '2026-04-05 16:08:00', '2026-04-24 09:15:00');

INSERT INTO categories (
  id, parent_id, name, slug, description, accent_color, icon_text, sort_order, article_count, created_at, updated_at
) VALUES
  (1, NULL, '单机游戏', 'single-games', '精选单机与整合资源', '#6377ff', '单机', 1, 3, '2026-04-01 10:00:00', '2026-04-24 12:00:00'),
  (2, NULL, 'MOD资源', 'mod-resources', '画质、玩法与功能增强模组', '#17a2b8', 'MOD', 2, 1, '2026-04-01 10:10:00', '2026-04-24 12:00:00'),
  (3, NULL, '实用工具', 'utility-tools', '装机、联机与系统工具', '#20c997', '工具', 3, 2, '2026-04-01 10:20:00', '2026-04-24 12:00:00'),
  (4, NULL, '影视动漫小说', 'media-anime-novel', '追更、书单与字幕资料', '#f59f00', '文娱', 4, 1, '2026-04-01 10:30:00', '2026-04-24 12:00:00'),
  (5, NULL, '交流论坛', 'community-forum', '经验交流与问题求助', '#845ef7', '论坛', 5, 1, '2026-04-01 10:40:00', '2026-04-24 12:00:00'),
  (6, NULL, '公告资讯', 'announcements-news', '站务公告与版本说明', '#fa5252', '公告', 6, 0, '2026-04-01 10:50:00', '2026-04-24 12:00:00');

INSERT INTO articles (
  id, title, slug, excerpt, content, cover_url, category_id, tags, price_label, view_count, download_count, favorite_count, comment_count, is_featured, is_premium, external_link, external_access_mode, required_plan_id, external_purchase_price, status, published_at, created_at, updated_at
) VALUES
  (1, '《雾锁王城》终极整合版（含补丁）', 'mist-city-ultimate-pack', '整合本体、修复补丁与优化参数，开箱即玩。', '本资源包含安装说明、常见报错排查与存档路径说明。建议先阅读文档再解压覆盖。', 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80', 1, '单机,整合包,热门', '免费', 2134, 734, 211, 2, 1, 0, '', 'public', NULL, 0.00, 'published', '2026-04-16 09:00:00', '2026-04-15 20:00:00', '2026-04-24 09:00:00'),
  (2, '开放世界画质增强 MOD 合集', 'open-world-graphic-mods', '含性能版与极致画质版，支持主流显卡。', '提供预设参数、帧率建议以及冲突 MOD 排查方法。', 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80', 2, 'MOD,画质,开放世界', '会员免费', 1680, 420, 167, 1, 1, 1, '', 'public', NULL, 0.00, 'published', '2026-04-17 11:00:00', '2026-04-16 18:00:00', '2026-04-24 09:20:00'),
  (3, '常用游戏工具箱 v2026.04', 'gaming-toolbox-2026-04', '集成存档管理、手柄映射与网络诊断。', '适合新手快速定位启动失败、闪退与联机异常问题。', 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1200&q=80', 3, '工具箱,教程,排障', '免费', 1248, 389, 96, 0, 0, 0, '', 'public', NULL, 0.00, 'published', '2026-04-18 08:30:00', '2026-04-17 20:40:00', '2026-04-24 09:35:00'),
  (4, '春季新番追更索引（持续更新）', 'spring-anime-tracker', '每周更新字幕组、播放源与时间表。', '本帖按周维护，包含追更建议与避雷说明。', 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=1200&q=80', 4, '新番,动漫,索引', '免费', 980, 0, 88, 1, 0, 0, '', 'public', NULL, 0.00, 'published', '2026-04-19 20:00:00', '2026-04-19 10:00:00', '2026-04-24 09:50:00'),
  (5, '联机问题排查清单（新手向）', 'online-play-debug-checklist', '常见 NAT、端口与加速器问题一页讲清。', '按步骤从基础网络到高级抓包排查，适合逐条对照处理。', 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80', 5, '联机,故障排查,教程', '免费', 1453, 216, 104, 1, 0, 0, '', 'public', NULL, 0.00, 'published', '2026-04-20 14:00:00', '2026-04-20 09:10:00', '2026-04-24 10:05:00'),
  (6, '会员专享：高质量素材站点导航', 'vip-resource-navigation', '整理了可长期使用的素材与插件站点。', '按类型提供入口、访问建议和更新频率说明。', 'https://images.unsplash.com/photo-1484417894907-623942c8ee29?auto=format&fit=crop&w=1200&q=80', 1, '会员,导航,素材', '年度会员可见', 612, 73, 55, 0, 0, 1, 'https://jijizizi.cn/vip-resource-links', 'membership', 'yearly-pro', 0.00, 'published', '2026-04-21 12:00:00', '2026-04-21 09:30:00', '2026-04-24 10:12:00'),
  (7, '付费外链：商业字体合集（授权说明）', 'paid-font-bundle', '用于设计与视频封面的常用字体合集。', '购买后可查看下载入口与授权范围说明。', 'https://images.unsplash.com/photo-1523726491678-bf852e717f6a?auto=format&fit=crop&w=1200&q=80', 3, '字体,设计,付费资源', '￥19.90', 702, 45, 62, 1, 0, 1, 'https://jijizizi.cn/paid-font-bundle', 'paid', NULL, 19.90, 'published', '2026-04-22 09:00:00', '2026-04-22 08:00:00', '2026-04-24 10:16:00'),
  (8, '本周精选内容汇总（第16周）', 'weekly-featured-2026w16', '首页精选入口对应内容，便于一次性查看。', '用于展示本周重点更新、热门评论和常见问题。', 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1200&q=80', 1, '精选,周报,公告', '免费', 831, 0, 41, 0, 1, 0, '', 'public', NULL, 0.00, 'published', '2026-04-23 09:30:00', '2026-04-23 08:50:00', '2026-04-24 10:18:00');

INSERT INTO announcements (
  id, title, content, type, is_active, sort_order, created_at, updated_at
) VALUES
  (1, '会员支付已升级', '已支持微信与支付宝下单，支付后会员权益自动到账。', 'info', 1, 1, '2026-04-22 10:00:00', '2026-04-24 09:00:00'),
  (2, '评论与通知中心上线', '文章评论、点赞、论坛互动都会进入通知中心，支持一键已读。', 'success', 1, 2, '2026-04-23 10:00:00', '2026-04-24 09:00:00'),
  (3, '精选入口支持弹窗查看更多', '首页精选“更多”现支持弹窗展示，便于后台配置多条内容。', 'warning', 1, 3, '2026-04-24 08:00:00', '2026-04-24 09:00:00');

INSERT INTO user_announcement_reads (
  user_id, announcement_id, read_at
) VALUES
  (2, 1, '2026-04-24 09:10:00'),
  (3, 1, '2026-04-24 09:05:00'),
  (3, 2, '2026-04-24 09:06:00'),
  (3, 3, '2026-04-24 09:07:00');

INSERT INTO site_settings (id, setting_key, setting_value, updated_at) VALUES
  (1, 'site_name', '集趣资源站', '2026-04-24 10:20:00'),
  (2, 'site_tagline', '一个可持续运营的资源与社区内容站', '2026-04-24 10:20:00'),
  (3, 'hero_title', '把资源、更新与社区讨论放进一个首页', '2026-04-24 10:20:00'),
  (4, 'hero_subtitle', '围绕内容沉淀、评论互动和会员服务，打造长期可维护的资源平台。', '2026-04-24 10:20:00'),
  (5, 'hero_keywords', '资源聚合,更新归档,社区频道,运营后台', '2026-04-24 10:20:00'),
  (6, 'hero_background_url', 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1600&q=80', '2026-04-24 10:20:00'),
  (7, 'community_link', 'https://jijizizi.cn/community', '2026-04-24 10:20:00'),
  (8, 'countdown_title', '距离五一活动开始还有', '2026-04-24 10:20:00'),
  (9, 'countdown_target', '2026-05-01T00:00:00+08:00', '2026-04-24 10:20:00'),
  (10, 'footer_note', '所有演示资源均以 URL 引用，不直接落地存储到本地磁盘。', '2026-04-24 10:20:00'),
  (11, 'primary_menus', '[{"label":"单机游戏","children":[{"label":"网游单机","link_url":"https://jijizizi.cn/"},{"label":"大型单机","link_url":"https://jijizizi.cn/"}]},{"label":"MOD资源","children":[{"label":"网游MOD","link_url":"https://jijizizi.cn/"},{"label":"单机MOD","link_url":"https://jijizizi.cn/"}]},{"label":"实用工具","children":[{"label":"安卓工具","link_url":"https://jijizizi.cn/"},{"label":"PC工具","link_url":"https://jijizizi.cn/"}]},{"label":"影视动漫小说","children":[{"label":"日番","link_url":"https://jijizizi.cn/"},{"label":"轻小说","link_url":"https://jijizizi.cn/"}]},{"label":"交流论坛","children":[{"label":"创建话题","link_url":"https://jijizizi.cn/community"},{"label":"发布帖子","link_url":"https://jijizizi.cn/community"}]}]', '2026-04-24 10:20:00'),
  (12, 'community_channels', '[{"id":"daily-feed","name":"交流群","subtitle":"可能会发布不一样的内容","accent":"#d07a22","members":"2.8k","avatar_url":"https://jijizizi.cn/wp-content/uploads/2025/04/OIP-4.jpg","link_url":"https://t.me/+RK3QyM9TxKs4MWI9"},{"id":"release-note","name":"交流社群","subtitle":"有任何问题都可在社群中交流","accent":"#4b83ff","members":"1.9k","avatar_url":"https://jijizizi.cn/wp-content/uploads/2025/04/OIP-4.jpg","link_url":"https://docs.qq.com/aio/DYVVVV3ZxSktRc2JW"},{"id":"tool-qa","name":"同源文档","subtitle":"同根同源，信息统一更新","accent":"#5cb08c","members":"1.5k","avatar_url":"https://jijizizi.cn/wp-content/uploads/2025/04/OIP-4.jpg","link_url":"https://docs.qq.com/aio/DYXBaZW1KU0pLeHR2"},{"id":"ops-help","name":"远程帮助","subtitle":"电脑使用有问题可预约远程排查","accent":"#8a65d9","members":"0.9k","avatar_url":"https://jijizizi.cn/wp-content/uploads/2025/04/OIP-4.jpg","link_url":"https://hsfaka.cn/shop/jijizi"}]', '2026-04-24 10:20:00'),
  (13, 'membership_plans', '[{"id":"monthly-basic","name":"月度会员","badge":"月卡","price_label":"￥19.9 / 30天","price_amount":19.9,"duration_days":30,"description":"适合短期体验与轻度下载需求。","features":["每日外链访问 5 次","会员文章阅读","基础社群答疑"],"recommended":false,"sort_order":1,"daily_external_link_limit":5},{"id":"quarterly-plus","name":"季度会员","badge":"季卡","price_label":"￥49.9 / 90天","price_amount":49.9,"duration_days":90,"description":"适合持续追更和常用工具下载。","features":["每日外链访问 15 次","会员文章阅读","优先通知与活动提醒"],"recommended":true,"sort_order":2,"daily_external_link_limit":15},{"id":"yearly-pro","name":"年度会员","badge":"年卡","price_label":"￥149 / 365天","price_amount":149,"duration_days":365,"description":"适合长期使用与团队协作共享。","features":["每日外链访问 60 次","全部会员文章与合集","专属社群与优先支持"],"recommended":false,"sort_order":3,"daily_external_link_limit":60}]', '2026-04-24 10:20:00'),
  (14, 'article_detail_qq_group_link', 'https://qm.qq.com/q/example', '2026-04-24 10:20:00'),
  (15, 'remote_help_price', '29.90', '2026-04-24 10:20:00'),
  (16, 'remote_help_description', '支付完成后请填写姓名和联系方式，技术人员会尽快联系你安排远程支持。', '2026-04-24 10:20:00'),
  (17, 'article_detail_copyright_title', '版权声明', '2026-04-24 10:20:00'),
  (18, 'article_detail_copyright_lines', '本站网站名称：曼波资源站\n本站永久网址：http://wwsxwsx.top/\n本站的文章部分内容可能来源于网络，仅供大家学习与参考，如有侵权，请联系站长处理。\n本站一切资源不代表本站立场，也不代表站长赞同其观点和对其真实性负责。\n本站一律禁止以任何方式发布或转载任何违法的相关信息，访客发现请向站长举报。\n本站资源大多存储在云盘，如发现链接失效，请联系我们第一时间更新。\n本站官方群与社群入口以文章详情页按钮和页面配置为准。\n如有侵权，请联系站长邮箱或站内私信删除相关内容。', '2026-04-24 10:20:00');

INSERT INTO user_notifications (
  id, user_id, actor_user_id, type, title, content, target_type, target_id, target_url, is_read, created_at, read_at
) VALUES
  (1, 2, 3, 'article_like', '你的文章被点赞了', '老夏点赞了《雾锁王城》终极整合版（含补丁）。', 'article', '1', '/article/mist-city-ultimate-pack', 0, '2026-04-24 09:20:00', NULL),
  (2, 2, 3, 'article_comment', '你的文章收到新评论', '老夏：这份整合包安装后确实稳定，感谢分享。', 'article', '1', '/article/mist-city-ultimate-pack', 0, '2026-04-24 09:21:00', NULL),
  (3, 3, 2, 'article_comment_reply', '你的评论有新回复', '木木回复了你在《春季新番追更索引》下的评论。', 'article', '4', '/article/spring-anime-tracker', 1, '2026-04-24 09:30:00', '2026-04-24 09:35:00'),
  (4, 3, 2, 'forum_reply', '你的帖子有新回复', '木木在「联机经常掉线怎么排查？」中回复了你。', 'forum_thread', '2', '/forum/thread/2', 0, '2026-04-24 09:36:00', NULL),
  (5, 3, 2, 'forum_thread_like', '你的帖子被点赞了', '木木点赞了你的帖子《联机经常掉线怎么排查？》。', 'forum_thread', '2', '/forum/thread/2', 0, '2026-04-24 09:38:00', NULL),
  (6, 2, 3, 'forum_post_like', '你的回帖被点赞了', '老夏点赞了你在帖子中的回帖。', 'forum_thread', '2', '/forum/thread/2', 1, '2026-04-24 09:40:00', '2026-04-24 10:00:00');

INSERT INTO user_article_purchases (
  user_id, article_id, purchased_at
) VALUES
  (2, 7, '2026-04-24 09:12:00'),
  (3, 7, '2026-04-24 09:45:00');

INSERT INTO user_external_link_daily_views (
  user_id, view_date, view_count, updated_at
) VALUES
  (2, '2026-04-24', 2, '2026-04-24 10:05:00'),
  (3, '2026-04-24', 5, '2026-04-24 10:06:00');

INSERT INTO payment_orders (
  id, order_no, user_id, order_type, target_id, target_name, payment_channel, amount, status, subject, snapshot_json, provider_trade_no, provider_response_json, callback_payload_json, paid_at, closed_at, expired_at, created_at, updated_at
) VALUES
  (1, 'PO202604240001', 3, 'membership', 'yearly-pro', '年度会员', 'wechat', 149.00, 'paid', '购买年度会员', '{"plan_id":"yearly-pro","plan_name":"年度会员","duration_days":365}', '420000256820260424000001', '{"trade_state":"SUCCESS"}', '{"event":"wechat_pay_success"}', '2026-04-24 09:00:00', NULL, '2026-04-24 09:30:00', '2026-04-24 08:55:00', '2026-04-24 09:00:05'),
  (2, 'PO202604240002', 2, 'article_external', '7', '付费外链：商业字体合集（授权说明）', 'alipay', 19.90, 'paid', '购买文章外链访问权限', '{"article_id":7,"article_slug":"paid-font-bundle","mode":"paid"}', '202604242200145678000002', '{"trade_status":"TRADE_SUCCESS"}', '{"event":"alipay_notify_success"}', '2026-04-24 09:12:00', NULL, '2026-04-24 09:40:00', '2026-04-24 09:10:00', '2026-04-24 09:12:05'),
  (3, 'PO202604240003', 2, 'membership', 'monthly-basic', '月度会员', 'wechat', 19.90, 'pending', '购买月度会员', '{"plan_id":"monthly-basic","plan_name":"月度会员","duration_days":30}', NULL, NULL, NULL, NULL, NULL, '2026-04-24 10:30:00', '2026-04-24 10:00:00', '2026-04-24 10:00:00');

INSERT INTO forum_categories (
  id, name, slug, description, icon, sort_order, thread_count, post_count, created_at, updated_at
) VALUES
  (1, '新人报到', 'newcomer', '新人自我介绍与入站指南。', '👋', 1, 1, 2, '2026-04-01 11:00:00', '2026-04-24 10:20:00'),
  (2, '资源交流', 'resource-share', '资源推荐、补档与链接反馈。', '📦', 2, 2, 3, '2026-04-01 11:10:00', '2026-04-24 10:20:00'),
  (3, '问题求助', 'support', '安装、联机、报错等问题求助。', '🛠️', 3, 1, 2, '2026-04-01 11:20:00', '2026-04-24 10:20:00');

INSERT INTO forum_threads (
  id, category_id, user_id, title, content, is_pinned, is_locked, view_count, reply_count, like_count, last_reply_at, last_reply_user_id, status, created_at, updated_at
) VALUES
  (1, 1, 2, '新人报道，顺便求个资源导航', '刚注册，想问下从哪里看每周更新和精选汇总？', 1, 0, 320, 1, 3, '2026-04-24 09:16:00', 3, 'published', '2026-04-23 20:00:00', '2026-04-24 09:16:00'),
  (2, 3, 3, '联机经常掉线怎么排查？', 'NAT 显示严格，偶发掉线，求一套排查步骤。', 0, 0, 276, 2, 4, '2026-04-24 09:36:00', 2, 'published', '2026-04-23 21:10:00', '2026-04-24 09:36:00'),
  (3, 2, 2, '本周值得下的三个 MOD', '分享下我这周体验不错的画质与玩法 MOD。', 0, 0, 198, 1, 2, '2026-04-24 08:45:00', 3, 'published', '2026-04-23 22:00:00', '2026-04-24 08:45:00'),
  (4, 2, 3, '字体合集购买后入口在哪？', '已支付成功，但想确认入口和授权说明在哪里看。', 0, 0, 142, 0, 1, NULL, NULL, 'published', '2026-04-24 09:20:00', '2026-04-24 09:20:00');

INSERT INTO forum_posts (
  id, thread_id, user_id, content, like_count, status, created_at, updated_at
) VALUES
  (1, 1, 3, '欢迎！首页的“精选更多”点进去会弹窗展示，更新会集中在那里。', 1, 'published', '2026-04-24 09:16:00', '2026-04-24 09:16:00'),
  (2, 2, 2, '先看路由器 NAT 类型，再按站内《联机问题排查清单》逐步检查。', 2, 'published', '2026-04-24 09:30:00', '2026-04-24 09:30:00'),
  (3, 2, 2, '如果需要我可以把自己的端口映射模板贴出来。', 1, 'published', '2026-04-24 09:36:00', '2026-04-24 09:36:00'),
  (4, 3, 3, '收藏了，第二个 MOD 的性能版在中端显卡上也挺稳。', 1, 'published', '2026-04-24 08:45:00', '2026-04-24 08:45:00'),
  (5, 1, 2, '收到，已经找到入口，感谢！', 0, 'published', '2026-04-24 10:02:00', '2026-04-24 10:02:00'),
  (6, 4, 1, '支付成功后可在订单中心-已购文章里直接进入。', 0, 'published', '2026-04-24 09:28:00', '2026-04-24 09:28:00'),
  (7, 3, 1, '补充：使用前先备份存档，避免 MOD 冲突覆盖。', 0, 'published', '2026-04-24 08:55:00', '2026-04-24 08:55:00');

INSERT INTO forum_thread_likes (
  user_id, thread_id, created_at
) VALUES
  (1, 1, '2026-04-24 09:18:00'),
  (2, 2, '2026-04-24 09:38:00'),
  (3, 1, '2026-04-24 09:22:00'),
  (2, 3, '2026-04-24 08:50:00'),
  (1, 2, '2026-04-24 09:39:00');

INSERT INTO forum_post_likes (
  user_id, post_id, created_at
) VALUES
  (2, 1, '2026-04-24 09:17:00'),
  (3, 2, '2026-04-24 09:31:00'),
  (3, 3, '2026-04-24 09:37:00'),
  (1, 4, '2026-04-24 08:48:00'),
  (2, 4, '2026-04-24 08:49:00');

INSERT INTO article_comments (
  id, article_id, user_id, parent_id, content, like_count, status, created_at, updated_at
) VALUES
  (1, 1, 3, NULL, '这份整合包安装很顺利，感谢分享！', 1, 'approved', '2026-04-24 09:21:00', '2026-04-24 09:21:00'),
  (2, 1, 2, 1, '有帮助就好，后续补丁我也会持续更新。', 0, 'approved', '2026-04-24 09:25:00', '2026-04-24 09:25:00'),
  (3, 4, 3, NULL, '这个追更索引很实用，省得来回找字幕组。', 1, 'approved', '2026-04-24 09:28:00', '2026-04-24 09:28:00'),
  (4, 7, 2, NULL, '已购买，授权说明写得很清楚。', 1, 'approved', '2026-04-24 09:50:00', '2026-04-24 09:50:00');

INSERT INTO article_likes (
  user_id, article_id, created_at
) VALUES
  (3, 1, '2026-04-24 09:20:00'),
  (2, 2, '2026-04-24 09:26:00'),
  (3, 7, '2026-04-24 09:52:00');

INSERT INTO comment_likes (
  user_id, comment_id, created_at
) VALUES
  (2, 1, '2026-04-24 09:22:00'),
  (3, 3, '2026-04-24 09:29:00'),
  (1, 4, '2026-04-24 09:53:00');

SET FOREIGN_KEY_CHECKS = 1;
