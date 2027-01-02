<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Check, Copy, Film, ImageOff, Loader2, Pencil, Reply, RotateCcw, Trash2 } from '@lucide/vue'
import { resolveMediaUrl } from '@/features/chat/services/audio-media'
import type { Message } from '@/features/chat/types/message.schema'
import AudioMessagePlayer from '@/features/chat/components/AudioMessagePlayer.vue'
import LinkPreviewCard from '@/features/chat/components/LinkPreviewCard.vue'
import MessageAttachments from '@/features/chat/components/MessageAttachments.vue'
import Avatar from '@/shared/components/ui/Avatar.vue'
import Badge from '@/shared/components/ui/Badge.vue'
import Button from '@/shared/components/ui/Button.vue'
import Modal from '@/shared/components/ui/Modal.vue'
import { vTooltip } from '@/shared/components/ui/tooltip'
import { userColor } from '@/shared/utils/user-color'
import { useAuthStore } from '@/features/auth/state/useAuthStore'
import { useServersStore } from '@/features/servers/state/useServersStore'
import { useMembersStore } from '@/features/members/state/useMembersStore'
import { useChatStore } from '@/features/chat/state/useChatStore'
import {
  anchorRectFromTarget,
  useProfileModalStore,
} from '@/features/profile/state/useProfileModalStore'
import { tokenizeMessageContent } from '@/features/chat/utils/message-tokenizer'
import type { Member } from '@/features/members/types/member.schema'

const props = defineProps<{
  message: Message & { pending?: boolean }
  grouped?: boolean
  divider?: string
}>()
const emit = defineEmits<{
  (
    e: 'reply',
    payload: {
      messageId: string
      author: string
      excerpt: string
      avatar?: string
      color?: string | null
    },
  ): void
}>()

const auth = useAuthStore()
const servers = useServersStore()
const members = useMembersStore()
const chat = useChatStore()
const profileModal = useProfileModalStore()

const copied = ref(false)
const editing = ref(false)
const draft = ref('')
const savingEdit = ref(false)
const editError = ref('')
const editField = ref<HTMLTextAreaElement | null>(null)
const confirmDeleteOpen = ref(false)
const deleting = ref(false)
const deleteError = ref('')

const dividerLabel = computed(() => props.divider ?? props.message.dateLabel)

const isAuthor = computed(
  () => Boolean(props.message.authorId && props.message.authorId === auth.user?.id),
)
const isPrivileged = computed(() =>
  ['OWNER', 'ADMIN'].includes((servers.activeRole ?? '').toUpperCase()),
)
const canEdit = computed(
  () =>
    isAuthor.value &&
    !props.message.deleted &&
    !props.message.pending &&
    !props.message.audio &&
    (props.message.content.length > 0 || props.message.attachments.length > 0),
)
const canDelete = computed(
  () => !props.message.deleted && !props.message.pending && (isAuthor.value || isPrivileged.value),
)

function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

const mentionMembers = computed(() => {
  const map = new Map<string, Member>()
  for (const member of members.members) {
    if (member.username) {
      map.set(member.username.toLowerCase(), member)
      map.set(normalizeKey(member.username), member)
    }
    if (member.name) {
      map.set(member.name.toLowerCase(), member)
      map.set(normalizeKey(member.name), member)
    }
  }
  return map
})

function memberForMention(username: string): Member | null {
  return mentionMembers.value.get(username.toLowerCase()) ?? mentionMembers.value.get(normalizeKey(username)) ?? null
}

const tokenLines = computed(() =>
  props.message.deleted ? [] : tokenizeMessageContent(props.message.content),
)

const firstLinkUrl = computed(() => {
  if (
    props.message.deleted ||
    props.message.audio ||
    props.message.image ||
    props.message.attachments.length
  ) {
    return null
  }
  for (const line of tokenLines.value) {
    for (const token of line) {
      if (token.type === 'link') return token.href
    }
  }
  return null
})

const editedTooltip = computed(() => {
  if (!props.message.editedAt) return ''
  const date = new Date(props.message.editedAt)
  if (Number.isNaN(date.getTime())) return 'Editada'
  return `Editada em ${date.toLocaleDateString('pt-BR')} às ${date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`
})

function isSelfMention(username: string): boolean {
  const key = normalizeKey(username)
  return (
    normalizeKey(auth.user?.username ?? '') === key ||
    normalizeKey(auth.user?.displayName ?? '') === key
  )
}

function findMemberByUsername(username: string) {
  return memberForMention(username)
}

function openAuthorProfile(event?: MouseEvent) {
  const authorId = props.message.authorId || props.message.author
  const member = members.members.find((item) => item.id === props.message.authorId)
  profileModal.openProfile(
    authorId,
    {
      name: props.message.author,
      username: member?.username,
      avatarUrl: props.message.avatar ?? member?.avatarUrl ?? null,
      color: props.message.authorColor ?? member?.color ?? null,
      role: member?.role,
      roleLabel: member?.roleLabel,
      presence: member?.presence,
    },
    anchorRectFromTarget(event?.currentTarget ?? null),
  )
}

function openMentionProfile(username: string, event?: MouseEvent) {
  const member = findMemberByUsername(username)
  profileModal.openProfile(
    member?.id ?? username,
    {
      name: member?.name ?? username,
      username: member?.username ?? username,
      avatarUrl: member?.avatarUrl ?? null,
      color: member?.color ?? null,
      role: member?.role,
      roleLabel: member?.roleLabel,
      presence: member?.presence ?? null,
    },
    anchorRectFromTarget(event?.currentTarget ?? null),
  )
}

function jumpToReply(messageId: string) {
  if (typeof document === 'undefined') return
  const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(messageId) : messageId
  const target = document.querySelector<HTMLElement>(`[data-message-id="${escaped}"]`)
  if (!target) return
  target.scrollIntoView({ behavior: 'smooth', block: 'center' })
  target.classList.remove('reply-target-flash')
  void target.offsetWidth
  target.classList.add('reply-target-flash')
  window.setTimeout(() => target.classList.remove('reply-target-flash'), 1500)
}

const hasText = computed(() => props.message.content.join('').trim().length > 0)

const singleImageUrl = computed<string | null>(() => {
  if (hasText.value || props.message.audio) return null
  const imgs = props.message.attachments.filter((a) => a.type === 'IMAGE')
  const vids = props.message.attachments.filter((a) => a.type === 'VIDEO')
  if (imgs.length === 1 && vids.length === 0) return imgs[0].url
  if (imgs.length === 0 && vids.length === 0 && props.message.image) return props.message.image
  return null
})

const supportsImageClipboard =
  typeof navigator !== 'undefined' &&
  typeof navigator.clipboard?.write === 'function' &&
  typeof ClipboardItem !== 'undefined'

const copyMode = computed<'text' | 'image' | null>(() => {
  if (hasText.value) return 'text'
  if (singleImageUrl.value && supportsImageClipboard) return 'image'
  return null
})

async function blobToPng(blob: Blob): Promise<Blob> {
  if (blob.type === 'image/png') return blob
  const objectUrl = URL.createObjectURL(blob)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Falha ao decodificar imagem'))
      el.src = objectUrl
    })
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || img.width
    canvas.height = img.naturalHeight || img.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas indisponível')
    ctx.drawImage(img, 0, 0)
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    )
    if (!pngBlob) throw new Error('Falha ao converter para PNG')
    return pngBlob
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

async function copyMessage() {
  if (!copyMode.value) return
  if (copyMode.value === 'image' && singleImageUrl.value) {
    try {
      const res = await fetch(resolveMediaUrl(singleImageUrl.value))
      if (!res.ok) return
      const pngBlob = await blobToPng(await res.blob())
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })])
      copied.value = true
      setTimeout(() => (copied.value = false), 1500)
    } catch {
      return
    }
    return
  }

  const text = props.message.content.join('\n')
  if (!text.trim()) return
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const field = document.createElement('textarea')
    field.value = text
    document.body.appendChild(field)
    field.select()
    document.execCommand('copy')
    document.body.removeChild(field)
  }
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}

function mediaFallbackExcerpt(): string {
  if (props.message.audio) return 'Mensagem de áudio'
  const imgs = props.message.attachments.filter((a) => a.type === 'IMAGE').length
  const vids = props.message.attachments.filter((a) => a.type === 'VIDEO').length
  if (imgs > 0 && vids > 0) return 'Mídia'
  if (imgs > 0) return imgs === 1 ? 'Imagem' : `${imgs} imagens`
  if (vids > 0) return vids === 1 ? 'Vídeo' : `${vids} vídeos`
  if (props.message.image) return 'Imagem'
  return ''
}

function reply() {
  const excerpt = props.message.content.join(' ').trim() || mediaFallbackExcerpt()
  emit('reply', {
    messageId: props.message.id,
    author: props.message.author,
    excerpt: excerpt.slice(0, 120),
    avatar: props.message.avatar,
    color: props.message.authorColor ?? null,
  })
}

const removedAttachmentIds = ref<string[]>([])
const failedEditThumbIds = ref<Record<string, boolean>>({})

const remainingEditAttachmentsCount = computed(
  () =>
    props.message.attachments.filter(
      (att) => !att.id || !removedAttachmentIds.value.includes(att.id),
    ).length,
)

const canSaveEdit = computed(
  () =>
    !savingEdit.value &&
    (draft.value.trim().length > 0 || remainingEditAttachmentsCount.value > 0),
)

function isAttachmentRemoved(attachmentId?: string): boolean {
  return Boolean(attachmentId && removedAttachmentIds.value.includes(attachmentId))
}

function toggleRemoveAttachment(attachmentId?: string) {
  if (!attachmentId) return
  if (removedAttachmentIds.value.includes(attachmentId)) {
    removedAttachmentIds.value = removedAttachmentIds.value.filter((id) => id !== attachmentId)
  } else {
    removedAttachmentIds.value = [...removedAttachmentIds.value, attachmentId]
  }
}

async function beginEdit() {
  if (!canEdit.value) return
  draft.value = props.message.content.join('\n')
  removedAttachmentIds.value = []
  failedEditThumbIds.value = {}
  editError.value = ''
  editing.value = true
  await nextTick()
  editField.value?.focus()
  editField.value?.select()
}

function cancelEdit() {
  editing.value = false
  draft.value = ''
  removedAttachmentIds.value = []
  editError.value = ''
}

async function saveEdit() {
  if (savingEdit.value) return
  const text = draft.value.trim()
  if (!text && remainingEditAttachmentsCount.value === 0) {
    editError.value = 'Digite uma mensagem ou mantenha ao menos um anexo'
    return
  }
  savingEdit.value = true
  editError.value = ''
  const ok = await chat.editMessage(
    props.message.id,
    text,
    undefined,
    removedAttachmentIds.value,
  )
  savingEdit.value = false
  if (ok) {
    editing.value = false
    draft.value = ''
    removedAttachmentIds.value = []
  } else {
    editError.value = chat.error || 'Não foi possível editar a mensagem'
  }
}

function onEditKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    void saveEdit()
    return
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    cancelEdit()
  }
}

function askDelete() {
  if (!canDelete.value) return
  deleteError.value = ''
  confirmDeleteOpen.value = true
}

function closeDeleteModal() {
  if (deleting.value) return
  confirmDeleteOpen.value = false
}

async function confirmDelete() {
  if (deleting.value) return
  deleting.value = true
  deleteError.value = ''
  const ok = await chat.deleteMessage(props.message.id)
  deleting.value = false
  if (ok) {
    confirmDeleteOpen.value = false
  } else {
    deleteError.value = chat.error || 'Não foi possível apagar a mensagem'
  }
}
</script>

<template>
  <article :data-message-id="message.id">
    <div v-if="dividerLabel" class="my-5 flex items-center gap-3 px-4">
      <div class="bg-border h-px flex-1" />
      <span class="text-muted-foreground text-[11px] font-semibold">{{ dividerLabel }}</span>
      <div class="bg-border h-px flex-1" />
    </div>

    <div
      v-if="message.replyTo"
      class="flex items-center gap-1.5 pr-3 text-xs"
      :class="grouped ? 'pl-[60px]' : 'pl-2 sm:pl-3'"
    >
      <Reply class="text-muted-foreground h-3.5 w-3.5 shrink-0 -scale-x-100" />
      <button
        type="button"
        class="focus-brand flex min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-muted/70"
        :aria-label="`Ir para a mensagem de ${message.replyTo.author}`"
        :title="message.replyTo.deleted ? 'Mensagem apagada' : 'Ir para a mensagem original'"
        @click="jumpToReply(message.replyTo.id)"
      >
        <Avatar
          :src="message.replyTo.avatar"
          :fallback="message.replyTo.fallback"
          class="h-4 w-4 shrink-0 text-[8px]"
        />
        <span
          class="shrink-0 font-semibold"
          :style="{
            color: userColor(
              message.replyTo.authorId || message.replyTo.author,
              message.replyTo.authorColor,
            ),
          }"
        >
          {{ message.replyTo.author }}
        </span>
        <span class="text-muted-foreground max-w-[min(24rem,50vw)] truncate italic">
          {{ message.replyTo.excerpt || 'Clique para ver a mensagem' }}
        </span>
      </button>
    </div>

    <div
      class="group hover:bg-muted/40 relative px-3 sm:px-4"
      :class="[grouped ? 'py-0.5' : 'pt-2 pb-0.5', message.pending && 'opacity-60']"
    >
      <div class="flex gap-3">
        <div class="flex w-10 shrink-0 justify-center">
          <button
            v-if="!grouped"
            type="button"
            class="focus-brand h-10 w-10 shrink-0 rounded-full"
            :aria-label="`Ver perfil de ${message.author}`"
            @click="openAuthorProfile($event)"
          >
            <Avatar
              :src="message.avatar"
              :fallback="message.fallback"
              class="h-10 w-10 text-xs"
            />
          </button>
          <span
            v-else
            class="text-muted-foreground pt-1 text-[10px] opacity-0 transition-opacity group-hover:opacity-100"
          >
            {{ message.timestamp }}
          </span>
        </div>

        <div class="min-w-0 flex-1">
          <div v-if="!grouped" class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <button
              type="button"
              class="focus-brand rounded text-[15px] font-semibold hover:underline"
              :style="{ color: userColor(message.authorId || message.author, message.authorColor) }"
              :aria-label="`Ver perfil de ${message.author}`"
              @click="openAuthorProfile($event)"
            >
              {{ message.author }}
            </button>
            <Badge v-if="message.isDev" variant="brand">DEV</Badge>
            <Badge v-for="badge in message.badges" :key="badge" variant="secondary">
              {{ badge }}
            </Badge>
            <span class="text-muted-foreground text-[11px]">{{ message.timestamp }}</span>
            <span
              v-if="message.editedAt"
              class="text-muted-foreground inline-flex items-center gap-1 text-[10px]"
              :title="editedTooltip"
              :aria-label="editedTooltip"
            >
              <Pencil class="h-3 w-3" />
              Editada
            </span>
            <span v-if="message.isNew" class="text-brand-text text-[10px] font-bold">NOVO</span>
            <span
              v-if="message.pending"
              class="text-muted-foreground inline-flex items-center gap-1 text-[11px]"
            >
              <Loader2 class="h-3 w-3 animate-spin" />
              enviando...
            </span>
          </div>

          <div
            v-if="message.deleted"
            class="text-muted-foreground mt-0.5 flex items-center gap-1.5 text-sm italic"
          >
            <Trash2 class="h-3.5 w-3.5 shrink-0" />
            <span>Mensagem apagada</span>
          </div>

          <template v-else>
            <div
              v-if="message.image"
              class="border-border mt-1 mb-1 max-w-lg overflow-hidden rounded-xl border"
            >
              <img :src="resolveMediaUrl(message.image)" alt="Imagem enviada" class="max-h-80 w-full object-cover" />
            </div>

            <AudioMessagePlayer
              v-if="message.audio"
              :src="message.audio.url"
              :duration-ms="message.audio.durationMs"
              class="mt-1.5 mb-1"
            />

            <MessageAttachments
              v-if="message.attachments.length && !editing"
              :attachments="message.attachments"
              class="mb-1"
            />

            <form v-if="editing" class="mt-1.5 space-y-2" @submit.prevent="saveEdit">
              <div
                v-if="message.attachments.length"
                class="flex flex-wrap gap-2"
              >
                <div
                  v-for="(att, attIdx) in message.attachments"
                  :key="att.id ?? att.url + attIdx"
                  class="border-border bg-card flex items-center gap-2 rounded-lg border p-1.5 transition-opacity duration-150"
                  :class="isAttachmentRemoved(att.id) ? 'opacity-45' : 'opacity-100'"
                >
                  <div class="bg-muted h-10 w-10 shrink-0 overflow-hidden rounded-md">
                    <div
                      v-if="att.type === 'IMAGE' && failedEditThumbIds[att.id ?? att.url + attIdx]"
                      class="text-muted-foreground flex h-full w-full items-center justify-center"
                    >
                      <ImageOff class="h-4 w-4" />
                    </div>
                    <img
                      v-else-if="att.type === 'IMAGE'"
                      :src="resolveMediaUrl(att.url)"
                      alt="Anexo"
                      class="h-full w-full object-cover"
                      @error="failedEditThumbIds = { ...failedEditThumbIds, [att.id ?? att.url + attIdx]: true }"
                    />
                    <div
                      v-else
                      class="text-muted-foreground flex h-full w-full items-center justify-center"
                    >
                      <Film class="h-4 w-4" />
                    </div>
                  </div>
                  <span
                    class="text-xs font-medium text-foreground"
                    :class="isAttachmentRemoved(att.id) && 'line-through'"
                  >
                    {{ att.type === 'IMAGE' ? 'Imagem' : 'Vídeo' }}
                  </span>
                  <button
                    v-if="att.id"
                    type="button"
                    class="focus-brand flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors"
                    :class="
                      isAttachmentRemoved(att.id)
                        ? 'text-brand-text hover:bg-brand/15'
                        : 'text-muted-foreground hover:bg-destructive/15 hover:text-destructive'
                    "
                    :aria-label="
                      isAttachmentRemoved(att.id)
                        ? 'Restaurar anexo'
                        : 'Remover anexo'
                    "
                    :title="
                      isAttachmentRemoved(att.id)
                        ? 'Restaurar anexo'
                        : 'Remover anexo'
                    "
                    @click="toggleRemoveAttachment(att.id)"
                  >
                    <RotateCcw
                      v-if="isAttachmentRemoved(att.id)"
                      class="h-3.5 w-3.5"
                    />
                    <Trash2 v-else class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <textarea
                ref="editField"
                v-model="draft"
                rows="2"
                maxlength="2000"
                aria-label="Editar mensagem"
                class="border-input bg-background text-foreground focus-brand max-h-60 min-h-16 w-full resize-y rounded-lg border px-3 py-2 text-[15px] leading-relaxed focus:border-ring focus:outline-none"
                @keydown="onEditKeydown"
              />
              <div class="flex flex-wrap items-center gap-2">
                <Button type="submit" size="sm" :disabled="!canSaveEdit">
                  {{ savingEdit ? 'Salvando...' : 'Salvar' }}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  :disabled="savingEdit"
                  @click="cancelEdit"
                >
                  Cancelar
                </Button>
                <span v-if="editError" class="text-destructive text-xs">{{ editError }}</span>
              </div>
            </form>

            <template v-else>
              <p
                v-for="(line, index) in tokenLines"
                :key="index"
                class="text-foreground/90 text-[15px] leading-relaxed break-words whitespace-pre-wrap"
              >
                <template v-for="(token, tokenIndex) in line" :key="tokenIndex">
                  <a
                    v-if="token.type === 'link'"
                    :href="token.href"
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    class="text-brand-text font-medium break-all underline underline-offset-2 transition-opacity hover:opacity-80"
                    :title="token.href"
                    @click.stop
                  >
                    {{ token.text }}
                  </a>
                  <button
                    v-else-if="token.type === 'mention'"
                    type="button"
                    class="focus-brand mx-0.5 inline-flex max-w-full cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 align-middle text-[14px] leading-snug font-semibold transition hover:brightness-95"
                    :class="
                      isSelfMention(token.username)
                        ? 'bg-presence-online/20 text-presence-online hover:bg-presence-online/25'
                        : 'bg-brand-soft text-brand-text hover:bg-brand/20'
                    "
                    :title="
                      memberForMention(token.username)
                        ? `Ver perfil de ${memberForMention(token.username)!.name}`
                        : `Ver perfil de @${token.username}`
                    "
                    :aria-label="`Ver perfil de @${token.username}`"
                    @click.stop="openMentionProfile(token.username, $event)"
                  >
                    <Avatar
                      v-if="memberForMention(token.username)"
                      :src="memberForMention(token.username)!.avatarUrl ?? undefined"
                      :fallback="(memberForMention(token.username)!.name || token.username).slice(0, 2).toUpperCase()"
                      class="h-4 w-4 shrink-0 text-[8px]"
                    />
                    <span class="truncate">{{ token.text }}</span>
                  </button>
                  <template v-else>{{ token.text }}</template>
                </template>
              </p>
              <LinkPreviewCard
                v-if="firstLinkUrl && !editing"
                :url="firstLinkUrl"
                class="max-w-md"
              />
              <span
                v-if="message.editedAt && grouped"
                class="text-muted-foreground mt-0.5 inline-flex items-center gap-1 text-[10px]"
                :title="editedTooltip"
                :aria-label="editedTooltip"
              >
                <Pencil class="h-3 w-3" />
                Editada
              </span>
            </template>

            <div v-if="message.reactions.length" class="mt-1 flex flex-wrap gap-1">
              <span
                v-for="reaction in message.reactions"
                :key="reaction.emoji"
                class="bg-brand-soft text-brand-text border-brand/20 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs"
              >
                {{ reaction.emoji }}
                <span v-if="reaction.count" class="text-[10px] font-semibold">
                  {{ reaction.count }}
                </span>
              </span>
            </div>
          </template>
        </div>
      </div>

      <div
        v-if="!message.pending && !message.deleted && !editing"
        class="border-border bg-card pointer-events-none absolute top-1.5 right-2 z-20 flex items-center gap-0.5 rounded-lg border p-0.5 opacity-0 shadow-sm transition-opacity duration-150 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100"
      >
        <button
          type="button"
          class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-8 w-8 items-center justify-center rounded-md"
          aria-label="Responder mensagem"
          v-tooltip="'Responder'"
          @click="reply"
        >
          <Reply class="h-4 w-4" />
        </button>
        <button
          v-if="canEdit"
          type="button"
          class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-8 w-8 items-center justify-center rounded-md"
          aria-label="Editar mensagem"
          v-tooltip="'Editar'"
          @click="beginEdit"
        >
          <Pencil class="h-4 w-4" />
        </button>
        <button
          v-if="canDelete"
          type="button"
          class="focus-brand text-muted-foreground hover:bg-accent hover:text-destructive flex h-8 w-8 items-center justify-center rounded-md"
          aria-label="Apagar mensagem"
          v-tooltip="'Apagar'"
          @click="askDelete"
        >
          <Trash2 class="h-4 w-4" />
        </button>
        <button
          v-if="copyMode"
          type="button"
          class="focus-brand text-muted-foreground hover:bg-accent hover:text-foreground flex h-8 w-8 items-center justify-center rounded-md"
          :aria-label="
            copied
              ? copyMode === 'image'
                ? 'Imagem copiada'
                : 'Texto copiado'
              : copyMode === 'image'
                ? 'Copiar imagem'
                : 'Copiar texto'
          "
          v-tooltip="
            copied
              ? 'Copiado'
              : copyMode === 'image'
                ? 'Copiar imagem'
                : 'Copiar texto'
          "
          @click="copyMessage"
        >
          <Check v-if="copied" class="text-presence-online h-4 w-4" />
          <Copy v-else class="h-4 w-4" />
        </button>
      </div>
    </div>

    <Modal
      :open="confirmDeleteOpen"
      title="Apagar mensagem?"
      description="Essa ação não pode ser desfeita."
      @close="closeDeleteModal"
    >
      <p class="text-muted-foreground text-sm leading-relaxed">
        A mensagem será removida para todos os participantes do canal.
      </p>
      <p v-if="deleteError" class="text-destructive mt-2 text-sm">{{ deleteError }}</p>
      <template #footer>
        <Button variant="outline" :disabled="deleting" @click="closeDeleteModal">Cancelar</Button>
        <Button variant="danger" :disabled="deleting" @click="confirmDelete">
          {{ deleting ? 'Apagando...' : 'Apagar' }}
        </Button>
      </template>
    </Modal>
  </article>
</template>


<style scoped>
.reply-target-flash {
  animation: reply-target-flash var(--motion-duration-highlight) ease;
  border-radius: 10px;
}

@keyframes reply-target-flash {
  0%,
  100% {
    background-color: transparent;
  }
  15%,
  70% {
    background-color: color-mix(in oklch, var(--brand) 14%, transparent);
  }
}

</style>
