<script setup lang="ts">
import { ref, watch, nextTick } from "vue";
import type { ChatMessage } from "../types/index.js";
import MessageBubble from "./MessageBubble.vue";

const props = defineProps<{
  messages: ChatMessage[];
  isStreaming: boolean;
  useRag: boolean;
  useAgent: boolean;
  runtimeModel: string;
}>();

const emit = defineEmits<{
  send: [message: string];
  stop: [];
  "update:useRag": [value: boolean];
  "update:useAgent": [value: boolean];
}>();

const inputText = ref("");
const messagesContainer = ref<HTMLElement | null>(null);

/** 自动滚动到底部 */
watch(
  () => props.messages,
  async () => {
    await nextTick();
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
    }
  },
  { deep: true }
);

function handleSend(): void {
  const text = inputText.value.trim();
  if (!text) return;
  emit("send", text);
  inputText.value = "";
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSend();
  }
}
</script>

<template>
  <main class="chat-panel">
    <header class="chat-header">
      <div class="header-left">
        <h3>对话</h3>
        <span class="model-badge">{{ runtimeModel }}</span>
      </div>
      <div class="toggles">
        <label class="toggle">
          <input
            type="checkbox"
            :checked="useRag"
            @change="emit('update:useRag', ($event.target as HTMLInputElement).checked)"
          />
          知识库 RAG
        </label>
        <label class="toggle">
          <input
            type="checkbox"
            :checked="useAgent"
            @change="emit('update:useAgent', ($event.target as HTMLInputElement).checked)"
          />
          Agent 工具
        </label>
      </div>
    </header>

    <div ref="messagesContainer" class="messages-area">
      <div v-if="messages.length === 0" class="welcome">
        <div class="welcome-icon">🫘</div>
        <h2>你好，我是豆包本地版</h2>
        <p>支持流式对话、知识库检索、Agent 工具调用</p>
        <div class="hints">
          <span>试试问：计算 (123 + 456) * 2</span>
          <span>或上传文档后开启 RAG 提问</span>
        </div>
      </div>

      <MessageBubble
        v-for="msg in messages"
        :key="msg.id"
        :message="msg"
      />
    </div>

    <footer class="input-area">
      <textarea
        v-model="inputText"
        placeholder="输入消息，Enter 发送，Shift+Enter 换行..."
        rows="1"
        :disabled="isStreaming"
        @keydown="handleKeydown"
      />
      <button
        v-if="isStreaming"
        class="btn-stop"
        @click="emit('stop')"
      >
        停止
      </button>
      <button
        v-else
        class="btn-send"
        :disabled="!inputText.trim()"
        @click="handleSend"
      >
        发送
      </button>
    </footer>
  </main>
</template>

<style scoped>
.chat-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  min-width: 0;
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-bottom: 1px solid #eee;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chat-header h3 {
  margin: 0;
  font-size: 16px;
  color: #1a1a2e;
}

.model-badge {
  font-size: 12px;
  background: #f0f0ff;
  color: #667eea;
  padding: 2px 10px;
  border-radius: 12px;
}

.toggles {
  display: flex;
  gap: 16px;
}

.toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #666;
  cursor: pointer;
}

.messages-area {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

.welcome {
  text-align: center;
  padding: 80px 20px;
  color: #666;
}

.welcome-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.welcome h2 {
  color: #1a1a2e;
  margin: 0 0 8px;
}

.hints {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 24px;
  font-size: 13px;
  color: #999;
}

.input-area {
  display: flex;
  gap: 12px;
  padding: 16px 24px;
  border-top: 1px solid #eee;
  align-items: flex-end;
}

textarea {
  flex: 1;
  resize: none;
  border: 1px solid #ddd;
  border-radius: 12px;
  padding: 12px 16px;
  font-size: 14px;
  font-family: inherit;
  line-height: 1.5;
  max-height: 120px;
  outline: none;
  transition: border-color 0.2s;
}

textarea:focus {
  border-color: #667eea;
}

.btn-send,
.btn-stop {
  padding: 10px 24px;
  border: none;
  border-radius: 10px;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.2s;
}

.btn-send {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
}

.btn-send:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-stop {
  background: #f87171;
  color: white;
}
</style>
