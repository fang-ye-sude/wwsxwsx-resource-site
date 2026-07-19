# 仿 `jijizizi.cn` 资源站项目需求文档

## 1. 目标与定位

参考站点 [jijizizi.cn](https://jijizizi.cn/) 的首页与资源详情页形态，本项目定位为一个“资源内容聚合 + 社群导流 + 会员提示 + 后台运营”的内容型网站。

本项目不做逐像素复刻，而是保留以下核心产品特征：

- 首页具备大幅视觉 Banner、分类入口、搜索、精选资源、社区频道、侧栏卡片等内容站特征
- 资源内容支持分类浏览、标签筛选、搜索、详情展示与相关推荐
- 页面风格延续现有用户端首页的柔和渐变、卡片化布局和强视觉头图方向
- 后台管理系统支持内容发布、分类维护、公告维护、站点设置和基础数据总览
- 后端采用 `Node.js + Express + MySQL + Redis`
- 不做本地文件上传和磁盘持久化，封面、头像、横幅、推荐图统一使用 URL 方式

## 2. 参考站点拆解

通过预览参考站点首页，可抽象出如下结构：

### 2.1 首页结构

- 顶部导航：站点 Logo、主栏目、登录/注册/会员入口
- Hero 首屏：品牌标语、搜索框、视觉主图
- 活动或节点区：倒计时、专题入口、推荐频道
- 内容主区域：精选资源、最新更新、分类切换、内容卡片
- 右侧边栏：用户卡片、公告文案、图片卡片、小组件
- 社区感知：论坛频道、交流入口、讨论氛围

### 2.2 内容详情结构

- 标题、封面、分类、标签、浏览与互动数据
- 内容简介、更新说明、使用说明
- 会员限制提示
- 相关推荐

### 2.3 运营后台结构

- 仪表盘
- 内容管理
- 分类管理
- 公告管理
- 用户查看
- 站点设置

## 3. 本项目实现范围

### 3.1 用户端

- 首页
  - 顶部导航
  - Hero 搜索区
  - 倒计时或节点提醒
  - 社区频道卡片
  - 精选内容区
  - 最新更新区
  - 右侧公告与会员卡片
- 发现页
  - 分类筛选
  - 标签/关键词搜索
  - 内容列表
  - 排序切换
- 内容详情页
  - 封面与基础信息
  - 资源说明
  - 标签和统计信息
  - 会员提示
  - 相关推荐
- 社区页
  - 频道介绍
  - 热门讨论
  - 入群或参与指引

### 3.2 后台管理系统

- 管理员登录
- 仪表盘数据总览
- 文章 CRUD
- 分类 CRUD
- 公告 CRUD
- 用户列表查看
- 站点设置编辑
- 前端技术栈使用 `Vue 3 + Vite + Element Plus + vue-router + pinia`

### 3.3 服务端

- 公共内容接口
- 管理员登录与会话鉴权
- 后台内容管理接口
- Redis 缓存首页与会话
- MySQL 建表与演示数据初始化
- MySQL/Redis 缺失时的演示模式

## 4. 信息架构

### 4.1 用户端页面

- `/`
- `/discover`
- `/article/:slug`
- `/community`

### 4.2 后台页面

- 独立后台工程，通过 Vite 启动和构建

后台采用单页式管理布局，在一个入口中切换以下模块：

- Dashboard
- Articles
- Categories
- Announcements
- Users
- Settings

## 5. 数据模型

### 5.1 `users`

- `id`
- `username`
- `nickname`
- `password_hash`
- `role`
- `avatar_url`
- `plan_name`
- `status`
- `created_at`
- `updated_at`

### 5.2 `categories`

- `id`
- `name`
- `slug`
- `description`
- `accent_color`
- `icon_text`
- `sort_order`
- `article_count`
- `created_at`
- `updated_at`

### 5.3 `articles`

- `id`
- `title`
- `slug`
- `excerpt`
- `content`
- `cover_url`
- `category_id`
- `tags`
- `price_label`
- `view_count`
- `download_count`
- `favorite_count`
- `comment_count`
- `is_featured`
- `is_premium`
- `status`
- `published_at`
- `created_at`
- `updated_at`

### 5.4 `announcements`

- `id`
- `title`
- `content`
- `type`
- `is_active`
- `sort_order`
- `created_at`
- `updated_at`

### 5.5 `site_settings`

- `id`
- `setting_key`
- `setting_value`
- `updated_at`

## 6. API 规划

### 6.1 公共接口

- `GET /api/health`
- `GET /api/public/home`
- `GET /api/public/categories`
- `GET /api/public/articles`
- `GET /api/public/articles/:slug`
- `GET /api/public/community`

### 6.2 鉴权接口

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/profile`

### 6.3 管理接口

- `GET /api/admin/dashboard`
- `GET /api/admin/articles`
- `POST /api/admin/articles`
- `PUT /api/admin/articles/:id`
- `DELETE /api/admin/articles/:id`
- `GET /api/admin/categories`
- `POST /api/admin/categories`
- `PUT /api/admin/categories/:id`
- `DELETE /api/admin/categories/:id`
- `GET /api/admin/announcements`
- `POST /api/admin/announcements`
- `PUT /api/admin/announcements/:id`
- `DELETE /api/admin/announcements/:id`
- `GET /api/admin/users`
- `GET /api/admin/settings`
- `PUT /api/admin/settings`

## 7. 关键交互要求

- 首页内容由接口驱动，而不是写死在前端模板中
- 分类切换和搜索应对列表即时生效
- 文章详情页需明显区分普通内容与会员内容
- 后台表单仅维护 URL 与文本内容
- 后台新增或编辑内容后，应清理首页与列表缓存

## 8. 技术约束

- 用户端使用 `Vue 3 + Vite`
- 后台管理端使用 `Vue 3 + Vite + Element Plus + vue-router + pinia`
- 服务端使用 `Express`
- 主存储为 `MySQL`
- 缓存与会话为 `Redis`
- 媒体资源统一使用 URL 引用，不落地到本机磁盘

## 9. 分阶段实施

### 阶段一

- 需求与信息架构整理
- 目录结构与服务端骨架确定

### 阶段二

- 后端 API 与初始化数据
- MySQL / Redis 适配

### 阶段三

- 用户端首页、发现页、详情页、社区页

### 阶段四

- 后台登录、仪表盘与 CRUD 管理

### 阶段五

- 联调、构建验证与说明补充
