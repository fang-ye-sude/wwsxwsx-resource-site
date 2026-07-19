<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, ChatDotRound, Delete, House, Star } from '@element-plus/icons-vue'
import { api } from '../../lib/api'

const props = defineProps({
  article: { type: Object, required: true },
  relatedArticles: { type: Array, default: () => [] },
  canViewCurrentArticle: { type: Boolean, default: false },
  isLoggedIn: { type: Boolean, default: false },
  currentMembership: { type: Object, default: () => ({}) },
  currentUser: { type: Object, default: () => null },
  externalAccess: { type: Object, default: () => ({}) },
  externalLinkSubmitting: { type: Boolean, default: false },
  externalPurchaseSubmitting: { type: Boolean, default: false },
  articlePreviewText: { type: String, default: '' },
  likeStatus: { type: Object, default: () => ({ is_liked: false, like_count: 0 }) },
  comments: { type: Array, default: () => [] },
  commentsLoading: { type: Boolean, default: false },
  commentSubmitting: { type: Boolean, default: false },
})

const emit = defineEmits([
  'open-member-area',
  'open-register',
  'open-login',
  'open-external-link',
  'purchase-external-link',
  'open-article',
  'toggle-like',
  'submit-comment',
  'delete-comment',
  'toggle-comment-like',
  'open-remote-help-payment',
  'navigate-home',
])

const commentContent = ref('')
const replyingTo = ref(null)
const followSubmitting = ref(false)
const messageDialogVisible = ref(false)
const messageSubmitting = ref(false)
const remoteHelpDialogVisible = ref(false)
const remoteHelpSubmitting = ref(false)

const authorState = ref({})
const remoteHelpState = ref({})

const messageForm = reactive({
  content: '',
  contact: '',
})

const remoteHelpForm = reactive({
  real_name: '',
  contact: '',
  issue_summary: '',
})

watch(
  () => props.article,
  (article) => {
    authorState.value = { ...(article?.author || {}) }
    remoteHelpState.value = { ...(article?.remote_help || {}) }
  },
  { immediate: true, deep: true },
)

const articleTags = computed(() => (Array.isArray(props.article.tags) ? props.article.tags : []))
const breadcrumbCategory = computed(() => props.article.category_name || '文章')
const publishedTimeText = computed(() => formatRelativeTime(props.article.published_at || props.article.created_at))
const copyrightNotice = computed(() => props.article?.copyright_notice || { title: '版权声明', items: [] })
const statsText = computed(() => [
  `评论 ${props.comments.length || 0}`,
  `浏览 ${props.article.view_count || 0}`,
  `点赞 ${props.likeStatus.like_count || 0}`,
].join(' · '))
const purchasePriceText = computed(() => {
  const amount = Number(props.externalAccess?.purchase_price || 0)
  return Number.isFinite(amount) && amount > 0 ? `￥${amount.toFixed(2)}` : ''
})

function formatRelativeTime(value) {
  if (!value) return '刚刚发布'
  const target = new Date(value)
  if (Number.isNaN(target.getTime())) return '刚刚发布'
  const diff = Date.now() - target.getTime()
  if (diff < 60 * 1000) return '刚刚发布'
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))} 分钟前`
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / (60 * 60 * 1000))} 小时前`
  if (diff < 30 * 24 * 60 * 60 * 1000) return `${Math.floor(diff / (24 * 60 * 60 * 1000))} 天前`
  return target.toLocaleDateString('zh-CN')
}

function handleSubmitComment() {
  const content = commentContent.value.trim()
  if (!content) {
    ElMessage.warning('请输入评论内容')
    return
  }
  emit('submit-comment', { content, parentId: replyingTo.value?.id || null })
  commentContent.value = ''
  replyingTo.value = null
}

function handleReply(comment) {
  replyingTo.value = comment
  commentContent.value = `@${comment.user_nickname} `
}

function cancelReply() {
  replyingTo.value = null
  commentContent.value = ''
}

function handleDeleteComment(commentId) {
  ElMessageBox.confirm('确定要删除这条评论吗？', '删除确认', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(() => emit('delete-comment', commentId))
    .catch(() => {})
}

async function handleToggleFollow() {
  if (!authorState.value?.id || authorState.value.is_self || followSubmitting.value) return
  if (!props.isLoggedIn) {
    emit('open-login')
    return
  }

  followSubmitting.value = true
  try {
    const result = await api.toggleUserFollow(authorState.value.id)
    authorState.value = {
      ...authorState.value,
      is_following: Boolean(result.is_following),
      followers_count: Number(result.followers_count || 0),
    }
    ElMessage.success(result.is_following ? '关注成功' : '已取消关注')
  } catch (error) {
    ElMessage.error(error.message || '关注操作失败')
  } finally {
    followSubmitting.value = false
  }
}

function openMessageDialog() {
  if (!props.isLoggedIn) {
    emit('open-login')
    return
  }
  if (!authorState.value?.id || authorState.value.is_self) return

  messageForm.content = ''
  messageForm.contact = ''
  messageDialogVisible.value = true
}

async function submitPrivateMessage() {
  const content = String(messageForm.content || '').trim()
  if (!content) {
    ElMessage.warning('请输入私信内容')
    return
  }
  if (!authorState.value?.id || messageSubmitting.value) return

  messageSubmitting.value = true
  try {
    await api.createPrivateMessage(authorState.value.id, {
      content,
      contact: String(messageForm.contact || '').trim(),
    })
    messageDialogVisible.value = false
    ElMessage.success('私信已发送')
  } catch (error) {
    ElMessage.error(error.message || '私信发送失败')
  } finally {
    messageSubmitting.value = false
  }
}

function openQqGroup() {
  const link = String(props.article.service_actions?.qq_group_link || '').trim()
  if (!link) {
    ElMessage.warning('QQ群链接暂未配置')
    return
  }
  window.open(link, '_blank', 'noopener,noreferrer')
}

function handleRemoteHelpClick() {
  if (!props.isLoggedIn) {
    emit('open-login')
    return
  }
  if (remoteHelpState.value.has_submitted_request || remoteHelpState.value.can_submit_request) {
    remoteHelpDialogVisible.value = true
    return
  }
  emit('open-remote-help-payment')
}

async function submitRemoteHelpRequest() {
  const realName = String(remoteHelpForm.real_name || '').trim()
  const contact = String(remoteHelpForm.contact || '').trim()
  if (!realName || !contact) {
    ElMessage.warning('请填写姓名和联系方式')
    return
  }
  if (!remoteHelpState.value.latest_paid_order_no || remoteHelpSubmitting.value) {
    ElMessage.warning('请先完成远程帮助支付')
    return
  }

  remoteHelpSubmitting.value = true
  try {
    const result = await api.submitRemoteHelpRequest({
      order_no: remoteHelpState.value.latest_paid_order_no,
      real_name: realName,
      contact,
      issue_summary: String(remoteHelpForm.issue_summary || '').trim(),
    })
    remoteHelpState.value = {
      ...remoteHelpState.value,
      has_submitted_request: true,
      can_submit_request: false,
      latest_request: result,
    }
    remoteHelpDialogVisible.value = false
    ElMessage.success('远程帮助申请已提交')
  } catch (error) {
    ElMessage.error(error.message || '远程帮助申请提交失败')
  } finally {
    remoteHelpSubmitting.value = false
  }
}
</script>

<template>
  <section class="article-page">
    <div class="article-cover-shell page-wrap">
      <div class="article-cover-box">
        <img :src="article.cover_url" :alt="article.title" class="article-cover-box__image" />
        <div class="article-cover-box__overlay">
          <div class="article-cover-box__left">
            <div class="article-cover-box__crumbs">
              <span>{{ breadcrumbCategory }}</span>
              <span>正文</span>
            </div>
            <h1>{{ article.title }}</h1>
          </div>
          <div class="article-cover-box__right">
            <span>{{ statsText }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="page-wrap article-main-grid">
      <div class="article-main-column">
        <article class="article-card">
          <header class="article-card__author">
            <div class="article-card__author-left">
              <div class="article-card__avatar">
                <img
                  v-if="authorState.avatar_url"
                  :src="authorState.avatar_url"
                  :alt="authorState.nickname || '作者头像'"
                />
                <span v-else>{{ (authorState.nickname || 'A').charAt(0) }}</span>
              </div>
              <div class="article-card__author-meta">
                <div class="article-card__author-name">
                  <strong>{{ authorState.nickname || '站点作者' }}</strong>
                </div>
                <div class="article-card__author-sub">
                  <span>{{ publishedTimeText }}</span>
                  <span v-if="authorState.followers_count">粉丝 {{ authorState.followers_count }}</span>
                </div>
              </div>
            </div>

            <div class="article-card__author-actions">
              <button
                type="button"
                class="mini-btn mini-btn--follow"
                :class="{ 'is-active': authorState.is_following }"
                :disabled="authorState.is_self || followSubmitting"
                @click="handleToggleFollow"
              >
                {{ authorState.is_self ? '本人' : followSubmitting ? '处理中...' : authorState.is_following ? '已关注' : '关注' }}
              </button>
              <button type="button" class="mini-btn mini-btn--ghost" :disabled="authorState.is_self" @click="openMessageDialog">
                私信
              </button>
            </div>
          </header>

          <section class="article-card__tools">
            <button type="button" class="tool-btn" @click="openQqGroup">
              <span class="tool-btn__title">QQ群</span>
              <span class="tool-btn__desc">点击加入群聊</span>
            </button>

            <button type="button" class="tool-btn tool-btn--hot" @click="handleRemoteHelpClick">
              <span class="tool-btn__title">远程帮助</span>
              <span class="tool-btn__desc">{{ remoteHelpState.remote_help_price_label || '￥0.00' }} 起，支付后填写联系方式</span>
            </button>

            <button type="button" class="tool-btn" @click="emit('navigate-home')">
              <span class="tool-btn__title">返回首页</span>
              <span class="tool-btn__desc">继续浏览站内内容</span>
              <el-icon><House /></el-icon>
            </button>
          </section>

          <section v-if="externalAccess.enabled" class="article-card__notice">
            <strong>
              {{
                externalAccess.mode === 'paid'
                  ? '当前内容包含付费解锁外链'
                  : externalAccess.mode === 'membership'
                    ? '当前内容包含会员解锁外链'
                    : '当前内容可直接查看外链'
              }}
            </strong>
            <p>{{ externalAccess.message || '满足条件后即可查看外链。' }}</p>
            <div class="article-card__notice-actions">
              <button
                v-if="externalAccess.can_view"
                type="button"
                class="mini-btn mini-btn--primary"
                :disabled="externalLinkSubmitting"
                @click="emit('open-external-link')"
              >
                {{ externalLinkSubmitting ? '打开中...' : '查看外链' }}
              </button>
              <button
                v-else-if="externalAccess.needs_purchase"
                type="button"
                class="mini-btn mini-btn--primary"
                :disabled="externalPurchaseSubmitting"
                @click="emit('purchase-external-link')"
              >
                {{ externalPurchaseSubmitting ? '下单中...' : `购买解锁 ${purchasePriceText || ''}` }}
              </button>
              <button
                v-else-if="externalAccess.needs_membership_upgrade"
                type="button"
                class="mini-btn mini-btn--primary"
                @click="isLoggedIn ? emit('open-member-area') : emit('open-register')"
              >
                {{ isLoggedIn ? '升级会员' : '注册并开通会员' }}
              </button>
              <button v-else type="button" class="mini-btn mini-btn--primary" @click="emit('open-login')">
                登录后查看
              </button>
            </div>
          </section>

          <section v-if="article.is_premium && !canViewCurrentArticle" class="article-card__preview">
            <strong>当前文章带有会员标记</strong>
            <p>正文仍然展示，若存在受限外链，请按上方提示登录、开通会员或购买后查看。</p>
            <div class="article-card__notice-actions">
              <button type="button" class="mini-btn mini-btn--primary" @click="isLoggedIn ? emit('open-member-area') : emit('open-register')">
                {{ isLoggedIn ? '进入会员中心' : '注册并开通会员' }}
              </button>
              <button v-if="!isLoggedIn" type="button" class="mini-btn mini-btn--ghost" @click="emit('open-login')">
                登录
              </button>
            </div>
          </section>

          <section class="article-card__content">
            <div class="article-content" v-safe-html="article.content"></div>
          </section>

          <section v-if="copyrightNotice.items?.length" class="article-copyright">
            <div class="article-copyright__title">
              <span>{{ copyrightNotice.title || '版权声明' }}</span>
            </div>
            <div class="article-copyright__panel">
              <div
                v-for="(item, index) in copyrightNotice.items"
                :key="`${index}-${item}`"
                class="article-copyright__item"
              >
                <i>{{ index + 1 }}</i>
                <p>{{ item }}</p>
              </div>
            </div>
          </section>

          <footer class="article-card__footer">
            <div class="article-tags">
              <span v-for="tag in articleTags" :key="tag"># {{ tag }}</span>
            </div>
            <div class="article-like-row">
              <button
                type="button"
                class="like-action"
                :class="{ 'is-active': likeStatus.is_liked }"
                @click="emit('toggle-like')"
              >
                <el-icon><Star /></el-icon>
                <span>点赞</span>
                <b>{{ likeStatus.like_count || 0 }}</b>
              </button>
            </div>
          </footer>
        </article>

        <section class="comments-card">
          <div class="comments-card__head">
            <h3>评论区</h3>
            <span>{{ comments.length }} 条评论</span>
          </div>

          <div v-if="commentsLoading" class="comments-card__state">正在加载评论...</div>
          <div v-else-if="comments.length === 0" class="comments-card__state">暂无评论内容</div>

          <div v-else class="comments-list">
            <article v-for="comment in comments" :key="comment.id" class="comment-row">
              <div class="comment-row__avatar">
                <img v-if="comment.user_avatar" :src="comment.user_avatar" :alt="comment.user_nickname || '用户头像'" loading="lazy" />
                <span v-else>{{ (comment.user_nickname || 'U').charAt(0) }}</span>
              </div>
              <div class="comment-row__body">
                <div class="comment-row__top">
                  <strong>{{ comment.user_nickname }}</strong>
                  <span>{{ formatRelativeTime(comment.created_at) }}</span>
                </div>
                <p>{{ comment.content }}</p>
                <div class="comment-row__actions">
                  <button v-if="isLoggedIn" type="button" @click="handleReply(comment)">回复</button>
                  <button type="button" :class="{ active: comment.is_liked }" @click="emit('toggle-comment-like', comment.id)">
                    <el-icon><Star /></el-icon>
                    <span>{{ comment.like_count || 0 }}</span>
                  </button>
                  <button
                    v-if="currentUser && (currentUser.id === comment.user_id || currentUser.role === 'admin')"
                    type="button"
                    class="danger"
                    @click="handleDeleteComment(comment.id)"
                  >
                    <el-icon><Delete /></el-icon>
                  </button>
                </div>
              </div>
            </article>
          </div>

          <div class="comment-editor">
            <div v-if="replyingTo" class="comment-editor__replying">
              <span>正在回复 {{ replyingTo.user_nickname }}</span>
              <button type="button" @click="cancelReply">取消</button>
            </div>
            <textarea
              v-model="commentContent"
              :disabled="!isLoggedIn || commentSubmitting"
              :placeholder="isLoggedIn ? '欢迎留下你的使用感受或问题...' : '登录后参与评论'"
              @focus="!isLoggedIn && emit('open-login')"
            ></textarea>
            <div class="comment-editor__bottom">
              <span>理性交流，欢迎补充实际体验。</span>
              <button
                type="button"
                class="mini-btn mini-btn--primary"
                :disabled="commentSubmitting || !commentContent.trim()"
                @click="handleSubmitComment"
              >
                {{ commentSubmitting ? '提交中...' : '发表评论' }}
              </button>
            </div>
          </div>
        </section>
      </div>

      <aside class="article-side-column">
        <div class="side-card">
          <div class="side-card__head">
            <strong>相关文章</strong>
          </div>
          <div class="side-card__list">
            <button
              v-for="item in relatedArticles"
              :key="item.slug"
              type="button"
              class="side-card__item"
              @click="emit('open-article', item.slug)"
            >
              <strong>{{ item.title }}</strong>
              <span>{{ item.category_name }}</span>
            </button>
          </div>
        </div>
      </aside>
    </div>

    <div v-if="messageDialogVisible" class="dialog-mask" @click.self="messageDialogVisible = false">
      <div class="dialog-card">
        <button type="button" class="dialog-card__close" @click="messageDialogVisible = false">×</button>
        <h3>私信作者</h3>
        <p>把你的问题或合作需求发给作者，对方会在通知中心看到。</p>
        <label class="dialog-field">
          <span>内容</span>
          <textarea v-model="messageForm.content" placeholder="请输入私信内容"></textarea>
        </label>
        <label class="dialog-field">
          <span>联系方式（可选）</span>
          <input v-model="messageForm.contact" type="text" placeholder="微信 / QQ / 手机号" />
        </label>
        <div class="dialog-card__actions">
          <button type="button" class="mini-btn mini-btn--ghost" @click="messageDialogVisible = false">取消</button>
          <button type="button" class="mini-btn mini-btn--primary" :disabled="messageSubmitting" @click="submitPrivateMessage">
            {{ messageSubmitting ? '发送中...' : '发送私信' }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="remoteHelpDialogVisible" class="dialog-mask" @click.self="remoteHelpDialogVisible = false">
      <div class="dialog-card">
        <button type="button" class="dialog-card__close" @click="remoteHelpDialogVisible = false">×</button>
        <h3>{{ remoteHelpState.has_submitted_request ? '远程帮助已提交' : '填写远程帮助信息' }}</h3>
        <p>{{ remoteHelpState.remote_help_description || '支付成功后请填写姓名和联系方式，等待技术人员联系。' }}</p>

        <template v-if="remoteHelpState.has_submitted_request && remoteHelpState.latest_request">
          <div class="remote-status">
            <strong>{{ remoteHelpState.latest_request.real_name }}</strong>
            <span>联系方式：{{ remoteHelpState.latest_request.contact }}</span>
            <span>状态：{{ remoteHelpState.latest_request.status }}</span>
            <p v-if="remoteHelpState.latest_request.issue_summary">{{ remoteHelpState.latest_request.issue_summary }}</p>
          </div>
        </template>

        <template v-else>
          <label class="dialog-field">
            <span>姓名</span>
            <input v-model="remoteHelpForm.real_name" type="text" placeholder="请输入姓名" />
          </label>
          <label class="dialog-field">
            <span>联系方式</span>
            <input v-model="remoteHelpForm.contact" type="text" placeholder="微信 / QQ / 手机号" />
          </label>
          <label class="dialog-field">
            <span>问题描述（可选）</span>
            <textarea v-model="remoteHelpForm.issue_summary" placeholder="简单描述你的问题"></textarea>
          </label>
          <div class="dialog-card__actions">
            <button type="button" class="mini-btn mini-btn--ghost" @click="remoteHelpDialogVisible = false">取消</button>
            <button type="button" class="mini-btn mini-btn--primary" :disabled="remoteHelpSubmitting" @click="submitRemoteHelpRequest">
              {{ remoteHelpSubmitting ? '提交中...' : '提交申请' }}
            </button>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.article-page {
  background: #f5f5f5;
  padding-bottom: 48px;
}

.article-cover-shell {
  padding-top: 20px;
}

.article-cover-box {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  background: #111;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.12);
}

.article-cover-box__image {
  display: block;
  width: 100%;
  height: 360px;
  object-fit: cover;
}

.article-cover-box__overlay {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 24px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.08), rgba(0, 0, 0, 0.78));
  color: #fff;
}

.article-cover-box__crumbs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
  font-size: 13px;
  opacity: 0.9;
}

.article-cover-box__crumbs span {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
}

.article-cover-box h1 {
  margin: 0;
  max-width: 780px;
  font-size: 34px;
  line-height: 1.25;
  font-weight: 700;
}

.article-cover-box__right {
  flex-shrink: 0;
  margin-left: 24px;
  font-size: 13px;
  opacity: 0.92;
}

.article-main-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 20px;
  margin-top: 18px;
}

.article-card,
.comments-card,
.side-card {
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
}

.article-card {
  padding: 22px;
}

.article-card__author {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  padding-bottom: 18px;
  border-bottom: 1px solid #f0f0f0;
}

.article-card__author-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.article-card__avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  overflow: hidden;
  background: #f3f3f3;
  color: #555;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  flex-shrink: 0;
}

.article-card__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.article-card__author-name strong {
  color: #222;
  font-size: 16px;
}

.article-card__author-sub {
  margin-top: 4px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  color: #888;
  font-size: 13px;
}

.article-card__author-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.article-card__tools {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 18px;
}

.tool-btn {
  position: relative;
  text-align: left;
  padding: 16px 16px 14px;
  border-radius: 12px;
  border: 1px solid #f0f0f0;
  background: #fafafa;
  transition: all 0.2s ease;
}

.tool-btn:hover {
  border-color: #e06711;
  background: #fff8f2;
  transform: translateY(-1px);
}

.tool-btn--hot {
  background: linear-gradient(135deg, #fff5ea, #fffaf6);
}

.tool-btn__title,
.tool-btn__desc {
  display: block;
}

.tool-btn__title {
  color: #222;
  font-size: 16px;
  font-weight: 700;
}

.tool-btn__desc {
  margin-top: 6px;
  color: #888;
  font-size: 13px;
  line-height: 1.55;
}

.tool-btn .el-icon {
  position: absolute;
  right: 14px;
  bottom: 14px;
  color: #e06711;
  font-size: 18px;
}

.article-card__notice,
.article-card__preview {
  margin-top: 18px;
  padding: 16px 18px;
  border-radius: 12px;
  background: #fcfbf7;
  border: 1px solid #f3eadf;
}

.article-card__notice strong,
.article-card__preview strong {
  display: block;
  color: #222;
  font-size: 15px;
}

.article-card__notice p,
.article-card__preview p {
  margin: 8px 0 0;
  color: #666;
  line-height: 1.75;
}

.article-card__notice-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 14px;
}

.article-card__content {
  margin-top: 18px;
}

.article-copyright {
  margin-top: 24px;
}

.article-copyright__title {
  display: flex;
  justify-content: center;
  margin-bottom: 12px;
}

.article-copyright__title span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 180px;
  padding: 8px 22px;
  border-radius: 999px;
  background: linear-gradient(90deg, #ffd7a8, #f3a9ff);
  color: #4a2d1f;
  font-size: 16px;
  font-weight: 700;
  border: 1px solid #82b7ff;
}

.article-copyright__panel {
  border: 1px dashed #5aa5ff;
  border-radius: 12px;
  background: #fbfdff;
  padding: 18px 16px;
}

.article-copyright__item {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  gap: 10px;
  align-items: start;
}

.article-copyright__item + .article-copyright__item {
  margin-top: 10px;
}

.article-copyright__item i {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: #57b9e8;
  color: #fff;
  font-style: normal;
  font-size: 12px;
  font-weight: 700;
}

.article-copyright__item p {
  margin: 0;
  color: #4b5563;
  line-height: 1.8;
  font-size: 14px;
}

.article-content {
  color: #333;
  line-height: 1.9;
  font-size: 15px;
}

.article-content :deep(p) {
  margin: 0 0 1em;
}

.article-content :deep(h2),
.article-content :deep(h3) {
  margin: 1.2em 0 0.65em;
  color: #222;
}

.article-content :deep(img) {
  max-width: 100%;
  border-radius: 10px;
  margin: 16px 0;
}

.article-content :deep(pre) {
  overflow-x: auto;
  padding: 14px;
  border-radius: 10px;
  background: #1f2937;
  color: #f8fafc;
}

.article-card__footer {
  margin-top: 18px;
  padding-top: 18px;
  border-top: 1px solid #f0f0f0;
}

.article-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.article-tags span {
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border-radius: 999px;
  background: #f7f7f7;
  color: #666;
  font-size: 13px;
}

.article-like-row {
  margin-top: 16px;
}

.like-action {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 999px;
  background: #fff7ef;
  color: #e06711;
  border: 1px solid #f4d7bd;
}

.like-action b {
  font-weight: 700;
}

.like-action.is-active {
  background: #e06711;
  color: #fff;
  border-color: #e06711;
}

.comments-card {
  margin-top: 18px;
  padding: 22px;
}

.comments-card__head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  padding-bottom: 14px;
  border-bottom: 1px solid #f0f0f0;
}

.comments-card__head h3 {
  margin: 0;
  color: #222;
  font-size: 18px;
}

.comments-card__head span,
.comments-card__state {
  color: #888;
  font-size: 13px;
}

.comments-card__state {
  padding: 28px 0;
}

.comments-list {
  display: grid;
  gap: 16px;
  margin-top: 18px;
}

.comment-row {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 12px;
}

.comment-row__avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  background: #f3f3f3;
  color: #555;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}

.comment-row__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.comment-row__body {
  min-width: 0;
}

.comment-row__top {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
}

.comment-row__top strong {
  color: #222;
  font-size: 14px;
}

.comment-row__top span {
  color: #999;
  font-size: 12px;
}

.comment-row__body p {
  margin: 8px 0 0;
  color: #444;
  line-height: 1.75;
}

.comment-row__actions {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  margin-top: 10px;
}

.comment-row__actions button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #888;
  font-size: 13px;
}

.comment-row__actions button.active {
  color: #e06711;
}

.comment-row__actions button.danger {
  color: #d33b2c;
}

.comment-editor {
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid #f0f0f0;
}

.comment-editor__replying {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fff7ef;
  color: #e06711;
  font-size: 13px;
}

.comment-editor textarea,
.dialog-field textarea,
.dialog-field input {
  width: 100%;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  background: #fff;
  color: #333;
  font: inherit;
  padding: 12px 14px;
  resize: vertical;
}

.comment-editor textarea:focus,
.dialog-field textarea:focus,
.dialog-field input:focus {
  outline: none;
  border-color: #e06711;
  box-shadow: 0 0 0 3px rgba(224, 103, 17, 0.12);
}

.comment-editor textarea,
.dialog-field textarea {
  min-height: 116px;
}

.comment-editor__bottom {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  margin-top: 12px;
}

.comment-editor__bottom span {
  color: #999;
  font-size: 13px;
}

.side-card {
  padding: 16px;
  position: sticky;
  top: 86px;
}

.side-card__head strong {
  color: #222;
  font-size: 16px;
}

.side-card__list {
  display: grid;
  gap: 10px;
  margin-top: 14px;
}

.side-card__item {
  text-align: left;
  padding: 12px;
  border-radius: 10px;
  background: #fafafa;
  border: 1px solid #f0f0f0;
}

.side-card__item strong,
.side-card__item span {
  display: block;
}

.side-card__item strong {
  color: #222;
  font-size: 14px;
  line-height: 1.55;
}

.side-card__item span {
  margin-top: 6px;
  color: #999;
  font-size: 12px;
}

.mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 14px;
  transition: all 0.2s ease;
}

.mini-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.mini-btn--follow,
.mini-btn--primary {
  background: #e06711;
  color: #fff;
}

.mini-btn--follow.is-active {
  background: #d94d8a;
}

.mini-btn--ghost {
  background: #fff;
  color: #444;
  border: 1px solid #e5e7eb;
}

.dialog-mask {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.35);
  z-index: 1600;
}

.dialog-card {
  position: relative;
  width: min(560px, 100%);
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.18);
  padding: 22px;
}

.dialog-card__close {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: #f6f6f6;
  color: #666;
}

.dialog-card h3 {
  margin: 0;
  color: #222;
  font-size: 22px;
}

.dialog-card p {
  margin: 8px 0 0;
  color: #777;
  line-height: 1.7;
}

.dialog-field {
  display: grid;
  gap: 8px;
  margin-top: 16px;
}

.dialog-field span {
  color: #444;
  font-size: 13px;
}

.dialog-card__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

.remote-status {
  margin-top: 18px;
  padding: 14px 16px;
  border-radius: 10px;
  background: #f8fbf5;
  border: 1px solid #dfecd4;
}

.remote-status strong,
.remote-status span {
  display: block;
}

.remote-status strong {
  color: #1d5e20;
}

.remote-status span {
  margin-top: 6px;
  color: #4b7b4b;
  font-size: 13px;
}

.remote-status p {
  margin-top: 8px;
  color: #4b7b4b;
}

button {
  cursor: pointer;
}

@media (max-width: 1024px) {
  .article-main-grid {
    grid-template-columns: 1fr;
  }

  .side-card {
    position: static;
  }
}

@media (max-width: 768px) {
  .article-cover-box__image {
    height: 240px;
  }

  .article-cover-box__overlay,
  .article-card__author,
  .comment-editor__bottom,
  .comment-row__top,
  .comments-card__head {
    flex-direction: column;
    align-items: flex-start;
  }

  .article-card__tools {
    grid-template-columns: 1fr;
  }

  .article-cover-box h1 {
    font-size: 24px;
  }

  .article-cover-box__right {
    margin-left: 0;
  }
}
</style>
