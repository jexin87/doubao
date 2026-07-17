<script setup lang="ts">
import type { ChatMessage } from "../types/index.js";

defineProps<{
  message: ChatMessage;
}>();

/** 简易 Markdown 渲染：代码块、行内代码、换行 */
function formatContent(text: string): string {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="code-block"><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, "<code class='inline-code'>$1</code>")
    .replace(/\n/g, "<br>");
}
</script>

<template>
  <div class="message-row" :class="message.role">
    <div class="avatar">
      {{ message.role === "user" ? "我" : "豆" }}
    </div>
    <div class="bubble">
      <div class="content" v-html="formatContent(message.content)" />
      <span v-if="message.streaming" class="cursor">▍</span>
    </div>
  </div>
</template>

<style scoped>
.message-row {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  animation: fadeIn 0.3s ease;
}

.message-row.user {
  flex-direction: row-reverse;
}

.avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
}

.user .avatar {
  background: #4f6ef7;
  color: white;
}

.assistant .avatar {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
}

.bubble {
  max-width: 75%;
  padding: 12px 16px;
  border-radius: 12px;
  line-height: 1.6;
  font-size: 14px;
  position: relative;
}

.user .bubble {
  background: #4f6ef7;
  color: white;
  border-bottom-right-radius: 4px;
}

.assistant .bubble {
  background: #f4f5f7;
  color: #1a1a2e;
  border-bottom-left-radius: 4px;
}

.cursor {
  animation: blink 1s infinite;
  color: #667eea;
}

@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

:deep(.code-block) {
  background: #1e1e2e;
  color: #cdd6f4;
  padding: 12px;
  border-radius: 8px;
  overflow-x: auto;
  margin: 8px 0;
  font-size: 13px;
}

:deep(.inline-code) {
  background: rgba(0, 0, 0, 0.08);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 13px;
}

.user :deep(.inline-code) {
  background: rgba(255, 255, 255, 0.2);
}
</style>
