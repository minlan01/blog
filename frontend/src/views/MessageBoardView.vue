<template>
  <section class="message-board">
    <div class="container">
      <header class="message-board__header">
        <span class="message-board__label">MESSAGE</span>
        <h1 class="message-board__title">留言板</h1>
      </header>

      <!-- Envelope decoration -->
      <div class="message-board__envelope" :class="{ 'message-board__envelope--open': envelopeOpen }"
        @mouseenter="envelopeOpen = true" @mouseleave="envelopeOpen = false">
        <div class="message-board__envelope-body">
          <div class="message-board__envelope-flap"></div>
          <div class="message-board__envelope-content">
            <div class="message-board__envelope-letter">
              <p class="message-board__envelope-text">给我留言吧~</p>
              <p class="message-board__envelope-sub">欢迎交流，留下你的足迹</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Message form -->
      <div class="message-board__form-card">
        <div class="message-board__form-inner">
          <!-- 未登录用户需要填写昵称和邮箱 -->
          <div v-if="!isLoggedIn" class="message-board__form-row">
            <div class="message-board__field" :class="{ 'message-board__field--invalid': showFieldError('name') }">
              <label class="message-board__label-text" for="mb-name">昵称</label>
              <input
                id="mb-name"
                ref="nameInput"
                v-model="form.name"
                class="message-board__input"
                :class="{ 'message-board__input--invalid': showFieldError('name') }"
                placeholder="你的名字"
                maxlength="100"
                autocomplete="nickname"
                :aria-invalid="showFieldError('name')"
                aria-describedby="mb-name-error"
                @blur="touched.name = true"
                @input="onNameInput"
              />
              <p v-if="showFieldError('name')" id="mb-name-error" class="message-board__field-error">{{ fieldErrors.name }}</p>
              <p v-else class="message-board__field-hint">会显示在留言旁</p>
            </div>
            <div class="message-board__field" :class="{ 'message-board__field--invalid': showFieldError('email') }">
              <label class="message-board__label-text" for="mb-email">邮箱</label>
              <input
                id="mb-email"
                ref="emailInput"
                v-model="form.email"
                type="email"
                class="message-board__input"
                :class="{ 'message-board__input--invalid': showFieldError('email') }"
                placeholder="your@email.com"
                maxlength="120"
                autocomplete="email"
                :aria-invalid="showFieldError('email')"
                aria-describedby="mb-email-error"
                @blur="touched.email = true"
                @input="onEmailInput"
              />
              <p v-if="showFieldError('email')" id="mb-email-error" class="message-board__field-error">{{ fieldErrors.email }}</p>
              <p v-else class="message-board__field-hint">仅用于收到回复通知，不会公开</p>
            </div>
          </div>
          <!-- 已登录用户显示身份信息 -->
          <div v-else class="message-board__user-info">
            <img v-if="authStore.user?.avatar" :src="authStore.user.avatar" class="message-board__user-avatar" alt="avatar" />
            <span v-else class="message-board__user-avatar message-board__user-avatar--fallback">{{ authStore.username.charAt(0).toUpperCase() }}</span>
            <span class="message-board__user-name">{{ authStore.username }}</span>
            <span class="message-board__user-email">{{ authStore.user?.email }}</span>
          </div>
          <div class="message-board__field" :class="{ 'message-board__field--invalid': showFieldError('content') }">
            <div class="message-board__field-head">
              <label class="message-board__label-text" for="mb-content">留言内容</label>
              <span class="message-board__counter" :class="{ 'message-board__counter--warn': contentNearLimit }">
                {{ form.content.length }} / {{ MAX_CONTENT }}
              </span>
            </div>
            <textarea
              id="mb-content"
              ref="contentInput"
              v-model="form.content"
              class="message-board__textarea"
              :class="{ 'message-board__input--invalid': showFieldError('content') }"
              rows="4"
              :maxlength="MAX_CONTENT"
              placeholder="写下你想说的..."
              :aria-invalid="showFieldError('content')"
              aria-describedby="mb-content-error"
              @blur="touched.content = true"
              @input="onContentInput"
            ></textarea>
            <p v-if="showFieldError('content')" id="mb-content-error" class="message-board__field-error">{{ fieldErrors.content }}</p>
          </div>
          <p v-if="formError" class="message-board__banner message-board__banner--error" role="alert">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span>{{ formError }}</span>
          </p>
          <p v-if="submitSuccess" class="message-board__banner message-board__banner--success" role="status">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
            <span>留言提交成功！审核通过后就会出现在下面。</span>
          </p>
          <div class="message-board__actions">
            <button
              class="message-board__submit"
              :class="{ 'message-board__submit--ready': canSubmit }"
              :disabled="submitLoading"
              :aria-busy="submitLoading"
              @click="submitMessage"
            >
              <span v-if="submitLoading" class="message-board__spinner" aria-hidden="true"></span>
              <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
              {{ submitLoading ? '发送中…' : '发送留言' }}
            </button>
            <span class="message-board__actions-hint">{{ canSubmit ? '提交后需要管理员审核' : submitHint }}</span>
          </div>
        </div>
      </div>

      <!-- Messages list -->
      <div class="message-board__list">
        <h2 class="message-board__list-title">
          留言 ({{ totalCount }})
        </h2>
        <div v-if="loading" class="message-board__loading">
          <div class="message-board__skeleton" v-for="n in 3" :key="n"></div>
        </div>
        <p v-else-if="loadError" class="message-board__load-error">{{ loadError }}</p>
        <div v-else-if="!messages.length" class="message-board__empty">
          <div class="mb-empty__art" aria-hidden="true">
            <svg class="mb-empty__envelope" width="96" height="72" viewBox="0 0 96 72" fill="none">
              <rect x="6" y="12" width="84" height="54" rx="8" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 5" opacity="0.55" />
              <path d="M6 20l42 26 42-26" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" opacity="0.75" />
              <path d="M14 58l24-20M82 58L58 38" stroke="currentColor" stroke-width="1.4" opacity="0.35" stroke-linecap="round" />
              <circle cx="76" cy="18" r="3" fill="currentColor" opacity="0.6" />
            </svg>
            <span class="mb-empty__spark" aria-hidden="true"></span>
          </div>
          <h3 class="mb-empty__title">还没有人留言</h3>
          <p class="mb-empty__sub">这里还是一张空白明信片，写下第一句，它就属于你了。</p>
          <button class="mb-empty__cta" type="button" @click="focusComposer">
            写第一条留言
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </button>
        </div>
        <TransitionGroup v-else name="msg-list" tag="div" class="message-board__messages">
          <div v-for="msg in messages" :key="msg.id">
            <MessageItem
              :msg="msg"
              :is-admin="isAdmin"
              :is-logged-in="isLoggedIn"
              :current-username="authStore.username"
              :current-email="authStore.user?.email || ''"
              :replying-to="replyingTo"
              @reply="startReply"
              @delete="handleDelete"
              @submit-reply="submitReply"
              @cancel-reply="cancelReply"
            />
          </div>
        </TransitionGroup>
        <div v-if="deleteError" class="message-board__delete-error">{{ deleteError }}</div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { createMessage, deleteMessage, getMessages, type MessageRead } from '@/api/messages'
import { useAuthStore } from '@/stores/auth'
import MessageItem from './MessageBoardItem.vue'

const envelopeOpen = ref(false)
const authStore = useAuthStore()
const isAdmin = computed(() => authStore.isAdmin)
const isLoggedIn = computed(() => authStore.isLoggedIn)

const form = reactive({
  name: '',
  email: '',
  content: '',
})

const formError = ref('')
const messages = ref<MessageRead[]>([])
const loading = ref(false)
const loadError = ref('')
const deleteError = ref('')
const submitLoading = ref(false)
const submitSuccess = ref(false)
const replyingTo = ref<number | null>(null)

// ── 表单校验 ──
const MAX_CONTENT = 2000
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const touched = reactive({ name: false, email: false, content: false })
const nameInput = ref<HTMLInputElement | null>(null)
const emailInput = ref<HTMLInputElement | null>(null)
const contentInput = ref<HTMLTextAreaElement | null>(null)

const fieldErrors = computed<{ name?: string; email?: string; content?: string }>(() => {
  const errs: { name?: string; email?: string; content?: string } = {}
  if (!isLoggedIn.value) {
    const name = form.name.trim()
    if (!name) errs.name = '请填写昵称，好让回复时称呼你'
    else if (name.length > 100) errs.name = '昵称最多 100 个字符'
    const email = form.email.trim()
    if (!email) errs.email = '请填写邮箱，用于接收回复通知'
    else if (!EMAIL_RE.test(email)) errs.email = '邮箱格式看起来不对，检查一下？'
  }
  const content = form.content.trim()
  if (!content) errs.content = '留言内容不能为空'
  else if (form.content.length > MAX_CONTENT) errs.content = '留言最多 ' + MAX_CONTENT + ' 个字符'
  return errs
})

const showFieldError = (key: 'name' | 'email' | 'content') => Boolean(touched[key] && fieldErrors.value[key])
const contentNearLimit = computed(() => form.content.length > MAX_CONTENT * 0.9)

const canSubmit = computed(() => !submitLoading.value && Object.keys(fieldErrors.value).length === 0)

const submitHint = computed(() => {
  const e = fieldErrors.value
  if (e.content) return '先写点内容再发送'
  if (e.name || e.email) return '补全昵称和邮箱后即可发送'
  return ''
})

// 输入时清掉对应错误提示（避免边打字边报错）
function onNameInput() {
  if (touched.name && !fieldErrors.value.name) touched.name = false
}
function onEmailInput() {
  if (touched.email && !fieldErrors.value.email) touched.email = false
}
function onContentInput() {
  formError.value = ''
  if (touched.content && !fieldErrors.value.content) touched.content = false
}

function markAllTouched() {
  touched.name = true
  touched.email = true
  touched.content = true
}

function focusFirstInvalid() {
  const e = fieldErrors.value
  if (e.name) nameInput.value?.focus()
  else if (e.email) emailInput.value?.focus()
  else if (e.content) contentInput.value?.focus()
}

function focusComposer() {
  const el = isLoggedIn.value ? contentInput.value : (nameInput.value || contentInput.value)
  el?.focus({ preventScroll: true })
  contentInput.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

const totalCount = computed(() => {
  function countAll(list: MessageRead[]): number {
    return list.reduce((sum, m) => sum + 1 + countAll(m.replies || []), 0)
  }
  return countAll(messages.value)
})

async function loadMessages() {
  loading.value = true
  loadError.value = ''
  try {
    messages.value = await getMessages()
  } catch {
    loadError.value = '留言加载失败，请刷新页面重试'
  } finally {
    loading.value = false
  }
}

async function submitMessage() {
  markAllTouched()
  formError.value = ''
  if (!canSubmit.value) {
    focusFirstInvalid()
    return
  }

  submitLoading.value = true
  submitSuccess.value = false

  // 登录用户用数据库中的信息，未登录用户用表单填写的信息
  const name = isLoggedIn.value ? authStore.username : form.name.trim()
  const email = isLoggedIn.value ? (authStore.user?.email || '') : form.email.trim()

  if (!email) {
    formError.value = '邮箱不能为空'
    submitLoading.value = false
    return
  }

  try {
    await createMessage({ name, email, content: form.content.trim() })
    form.content = ''
    if (!isLoggedIn.value) {
      form.name = ''
      form.email = ''
    }
    submitSuccess.value = true
    touched.name = touched.email = touched.content = false
    setTimeout(() => { submitSuccess.value = false }, 5000)
    await loadMessages()
  } catch (error: any) {
    const detail = error?.response?.data?.detail
    formError.value = typeof detail === 'string' ? detail : '发送失败，请稍后重试'
  } finally {
    submitLoading.value = false
  }
}

function startReply(msgId: number) {
  replyingTo.value = msgId
}

function cancelReply() {
  replyingTo.value = null
}

async function submitReply(parentId: number, payload: { name: string; email: string; content: string }) {
  formError.value = ''
  try {
    await createMessage({
      name: payload.name,
      email: payload.email,
      content: payload.content,
      parent_id: parentId,
    })
    replyingTo.value = null
    await loadMessages()
  } catch (error: any) {
    const detail = error?.response?.data?.detail
    formError.value = typeof detail === 'string' ? detail : '回复失败'
  }
}

async function handleDelete(msgId: number) {
  deleteError.value = ''
  try {
    await deleteMessage(msgId)
    removeMessage(messages.value, msgId)
  } catch {
    deleteError.value = '删除留言失败，请稍后重试'
  }
}

function removeMessage(list: MessageRead[], id: number): boolean {
  const idx = list.findIndex(m => m.id === id)
  if (idx !== -1) {
    list.splice(idx, 1)
    return true
  }
  for (const m of list) {
    if (m.replies && removeMessage(m.replies, id)) return true
  }
  return false
}

onMounted(() => {
  loadMessages()
})
</script>

<style scoped>
.message-board {
  padding: var(--space-3xl) 0;
}

.message-board__header {
  margin-bottom: var(--space-xl);
}

.message-board__label {
  font-size: 0.72rem;
  font-weight: 500;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--color-accent);
}

.message-board__title {
  font-size: clamp(1.6rem, 3.5vw, 2.2rem);
  margin: var(--space-xs) 0;
}

/* Envelope */
.message-board__envelope {
  max-width: 320px;
  margin: 0 auto var(--space-xl);
  perspective: 800px;
}

.message-board__envelope-body {
  position: relative;
  background: var(--glass-bg-strong);
  backdrop-filter: var(--glass-card-blur);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.message-board__envelope-flap {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 50%;
  background: var(--color-surface-strong);
  clip-path: polygon(0 0, 50% 100%, 100% 0);
  transform-origin: top center;
  transition: transform 0.5s var(--ease-spring);
  z-index: 2;
}

.message-board__envelope--open .message-board__envelope-flap {
  transform: rotateX(180deg);
}

.message-board__envelope-content {
  padding: var(--space-2xl) var(--space-lg) var(--space-lg);
}

.message-board__envelope-letter {
  text-align: center;
}

.message-board__envelope-text {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-text-heading);
  margin-bottom: 4px;
}

.message-board__envelope-sub {
  font-size: 0.82rem;
  color: var(--color-text-muted);
}

/* Form */
.message-board__form-card {
  background: var(--glass-bg-strong);
  backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-xl);
  margin-bottom: var(--space-xl);
  position: relative;
  overflow: hidden;
}

.message-board__form-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--glass-noise);
  background-size: 128px 128px;
  pointer-events: none;
}

.message-board__form-inner {
  padding: var(--space-lg);
  position: relative;
  z-index: 1;
}

.message-board__user-info {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0 var(--space-md);
  margin-bottom: var(--space-md);
  border-bottom: 1px solid var(--glass-border);
}

.message-board__user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
}

.message-board__user-avatar--fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--accent-tint-15);
  color: var(--color-accent);
  font-weight: 600;
  font-size: 0.85rem;
}

.message-board__user-name {
  font-weight: 600;
  font-size: 0.88rem;
  color: var(--color-text);
}

.message-board__user-email {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.message-board__form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-md);
  margin-bottom: var(--space-md);
}

.message-board__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: var(--space-md);
}

.message-board__label-text {
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--color-text-soft);
}

.message-board__input,
.message-board__textarea {
  padding: 10px 14px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
  font-size: 0.9rem;
  outline: none;
  transition: border-color var(--duration-fast) ease;
}

.message-board__input:focus,
.message-board__textarea:focus {
  border-color: var(--color-accent);
}

.message-board__textarea {
  resize: vertical;
  min-height: 80px;
}

.message-board__submit {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 24px;
  border: 1px solid var(--color-accent);
  border-radius: var(--radius-full);
  background: var(--accent-tint-10);
  color: var(--color-accent);
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--duration-fast) ease;
}

.message-board__submit:hover:not(:disabled) {
  background: var(--accent-tint-20);
  transform: translateY(-1px);
}

.message-board__submit:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ── 表单校验与反馈 ── */
.message-board__field-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.message-board__counter {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.message-board__counter--warn {
  color: var(--warning-main, #f59e0b);
}

.message-board__field-hint {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  line-height: 1.5;
}

.message-board__field-error {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--error-main, #ef4444);
  line-height: 1.5;
}

.message-board__field-error::before {
  content: '';
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}

.message-board__input--invalid,
.message-board__input--invalid:focus {
  border-color: var(--error-main, #ef4444);
  box-shadow: 0 0 0 3px var(--error-bg-12, rgba(239, 68, 68, 0.12));
}

.message-board__banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.82rem;
  line-height: 1.6;
  padding: 10px 14px;
  margin: 0 0 var(--space-md);
  border-radius: var(--radius-sm);
  animation: mb-banner-in 0.28s var(--ease-out) both;
}

.message-board__banner svg {
  flex: none;
  margin-top: 2px;
}

.message-board__banner--error {
  color: var(--error-main, #ef4444);
  background: var(--error-bg-06, rgba(239, 68, 68, 0.06));
  border: 1px solid var(--error-border-30, rgba(239, 68, 68, 0.2));
}

.message-board__banner--success {
  color: var(--success-main, #10b981);
  background: var(--success-bg-06, rgba(16, 185, 129, 0.06));
  border: 1px solid var(--success-bg-12, rgba(16, 185, 129, 0.12));
}

@keyframes mb-banner-in {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

.message-board__actions {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.message-board__actions-hint {
  font-size: 0.74rem;
  color: var(--color-text-muted);
}

.message-board__submit--ready {
  background: var(--color-accent);
  color: #fff;
  border-color: transparent;
  box-shadow: 0 4px 14px rgba(217, 119, 6, 0.22);
}

.message-board__submit--ready:hover:not(:disabled) {
  filter: brightness(1.04);
}

.message-board__spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: mb-spin 0.7s linear infinite;
}

@keyframes mb-spin {
  to { transform: rotate(360deg); }
}

/* ── 空态 ── */
.message-board__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: var(--space-2xl) var(--space-lg);
  border: 1px dashed var(--glass-border);
  border-radius: var(--radius-lg);
  background: var(--glass-bg-03);
}

.mb-empty__art {
  position: relative;
  color: var(--color-accent);
  margin-bottom: var(--space-md);
}

.mb-empty__envelope {
  display: block;
  opacity: 0.9;
  animation: mb-float 5.2s ease-in-out infinite;
}

.mb-empty__spark {
  position: absolute;
  top: 2px;
  right: -10px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-accent);
  opacity: 0.5;
  animation: mb-spark 3.4s ease-in-out infinite;
}

@keyframes mb-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
}

@keyframes mb-spark {
  0%, 100% { transform: scale(1); opacity: 0.35; }
  50% { transform: scale(1.35); opacity: 0.7; }
}

.mb-empty__title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text-heading);
  margin: 0 0 6px;
}

.mb-empty__sub {
  font-size: 0.84rem;
  line-height: 1.65;
  color: var(--color-text-muted);
  max-width: 30ch;
  margin: 0 0 var(--space-md);
}

.mb-empty__cta {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 16px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-full);
  background: var(--glass-card-bg);
  color: var(--color-accent);
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
  transition: transform var(--duration-fast) var(--ease-out), border-color var(--duration-fast) ease;
}

.mb-empty__cta:hover {
  transform: translateY(-1px);
  border-color: var(--color-accent);
}

@media (prefers-reduced-motion: reduce) {
  .mb-empty__envelope,
  .mb-empty__spark,
  .message-board__banner,
  .message-board__spinner {
    animation: none;
  }
}

.message-board__load-error {
  color: #ef4444;
  font-size: 0.88rem;
  text-align: center;
  padding: var(--space-lg);
}

.message-board__delete-error {
  color: #ef4444;
  font-size: 0.82rem;
  padding: var(--space-sm) var(--space-md);
  margin-top: var(--space-md);
  border: 1px solid var(--error-border-30);
  border-radius: var(--radius-sm);
  background: var(--error-bg-06);
}

.message-board__loading {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.message-board__skeleton {
  height: 80px;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  border: 1px solid var(--glass-border);
}

.message-board__empty {
  text-align: center;
  padding: var(--space-2xl);
  color: var(--color-text-muted);
  font-size: 0.9rem;
  border: 1px dashed var(--glass-border);
  border-radius: var(--radius-md);
  background: var(--glass-bg-03);
}

.message-board__list-title {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--color-text-heading);
  margin-bottom: var(--space-md);
}

.message-board__messages {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.msg-list-enter-active {
  transition: all 0.4s var(--ease-spring);
}
.msg-list-enter-from {
  opacity: 0;
  transform: translateY(-12px);
}

@media (max-width: 640px) {
  .message-board {
    padding: var(--space-xl) 0;
  }

  .message-board__form-row {
    grid-template-columns: 1fr;
  }

  .message-board__envelope {
    max-width: 100%;
  }

  .message-board__form-inner {
    padding: var(--space-md);
  }
}
</style>
