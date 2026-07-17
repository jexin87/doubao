<script setup lang="ts">
import { onMounted, watch, ref } from "vue";
import SessionList from "./components/SessionList.vue";
import ChatWindow from "./components/ChatWindow.vue";
import KnowledgePanel from "./components/KnowledgePanel.vue";
import { useSessions } from "./composables/useSessions.js";
import { useChat } from "./composables/useChat.js";
import { useKnowledge } from "./composables/useKnowledge.js";
import { healthApi } from "./api/client.js";

const {
  sessions,
  currentSessionId,
  loading: sessionsLoading,
  loadSessions,
  createSession,
  selectSession,
  deleteSession,
  updateLocalTitle,
} = useSessions();

const {
  messages,
  isStreaming,
  error: chatError,
  useRag,
  useAgent,
  loadMessages,
  sendMessage,
  stopGeneration,
  clearMessages,
} = useChat();

const {
  documents,
  uploading,
  error: knowledgeError,
  loadDocuments,
  uploadDocument,
  deleteDocument,
} = useKnowledge();

const runtimeModel = ref("加载中...");
const globalError = ref<string | null>(null);

onMounted(async () => {
  try {
    const info = await healthApi.check();
    runtimeModel.value = `${info.provider} / ${info.model}`;
  } catch {
    runtimeModel.value = "后端未连接";
    globalError.value = "无法连接后端服务，请确认已启动 server（端口 3001）";
  }

  await Promise.all([loadSessions(), loadDocuments()]);

  if (!currentSessionId.value) {
    await createSession();
  }
});

/** 切换会话时加载对应消息 */
watch(currentSessionId, async (id) => {
  if (id) {
    clearMessages();
    await loadMessages(id);
  }
});

/** 新建对话 */
async function handleCreate(): Promise<void> {
  await createSession();
  clearMessages();
}

/** 发送消息 */
async function handleSend(content: string): Promise<void> {
  const sessionId = currentSessionId.value;
  if (!sessionId) {
    await createSession();
  }
  const id = currentSessionId.value;
  if (!id) return;

  await sendMessage(id, content, (title) => {
    updateLocalTitle(id, title);
  });
}

/** 上传知识库文档 */
async function handleUpload(file: File): Promise<void> {
  try {
    await uploadDocument(file);
  } catch {
    // 错误已在 composable 中处理
  }
}

/** 合并错误提示 */
watch([chatError, knowledgeError], ([c, k]) => {
  globalError.value = c ?? k;
});
</script>

<template>
  <div class="app-layout">
    <SessionList
      :sessions="sessions"
      :current-id="currentSessionId"
      :loading="sessionsLoading"
      @select="selectSession"
      @create="handleCreate"
      @delete="deleteSession"
    />

    <ChatWindow
      :messages="messages"
      :is-streaming="isStreaming"
      :use-rag="useRag"
      :use-agent="useAgent"
      :runtime-model="runtimeModel"
      @send="handleSend"
      @stop="stopGeneration"
      @update:use-rag="useRag = $event"
      @update:use-agent="useAgent = $event"
    />

    <KnowledgePanel
      :documents="documents"
      :uploading="uploading"
      @upload="handleUpload"
      @delete="deleteDocument"
    />

    <Transition name="toast">
      <div v-if="globalError" class="error-toast" @click="globalError = null">
        ⚠️ {{ globalError }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
  position: relative;
}

.error-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  background: #fef2f2;
  color: #dc2626;
  padding: 12px 24px;
  border-radius: 10px;
  border: 1px solid #fecaca;
  font-size: 14px;
  cursor: pointer;
  z-index: 100;
  max-width: 500px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}
</style>
