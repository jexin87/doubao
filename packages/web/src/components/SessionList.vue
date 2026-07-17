<script setup lang="ts">
import type { Session } from "../types/index.js";

defineProps<{
  sessions: Session[];
  currentId: string | null;
  loading: boolean;
}>();

const emit = defineEmits<{
  select: [id: string];
  create: [];
  delete: [id: string];
}>();

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  if (isToday) {
    return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
}
</script>

<template>
  <aside class="session-panel">
    <div class="panel-header">
      <h2>豆包本地版</h2>
      <button class="btn-new" @click="emit('create')">+ 新对话</button>
    </div>

    <div v-if="loading" class="loading">加载中...</div>

    <ul v-else class="session-list">
      <li
        v-for="session in sessions"
        :key="session.id"
        class="session-item"
        :class="{ active: session.id === currentId }"
        @click="emit('select', session.id)"
      >
        <div class="session-info">
          <span class="title">{{ session.title }}</span>
          <span class="time">{{ formatTime(session.updatedAt) }}</span>
        </div>
        <button
          class="btn-delete"
          title="删除对话"
          @click.stop="emit('delete', session.id)"
        >
          ×
        </button>
      </li>

      <li v-if="sessions.length === 0" class="empty">
        暂无对话，点击上方新建
      </li>
    </ul>
  </aside>
</template>

<style scoped>
.session-panel {
  width: 260px;
  background: #1a1a2e;
  color: #e0e0e0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #2a2a4a;
}

.panel-header {
  padding: 20px 16px 12px;
  border-bottom: 1px solid #2a2a4a;
}

.panel-header h2 {
  font-size: 18px;
  margin: 0 0 12px;
  background: linear-gradient(135deg, #667eea, #a78bfa);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.btn-new {
  width: 100%;
  padding: 10px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  transition: opacity 0.2s;
}

.btn-new:hover {
  opacity: 0.9;
}

.loading {
  padding: 20px;
  text-align: center;
  color: #888;
}

.session-list {
  list-style: none;
  margin: 0;
  padding: 8px;
  overflow-y: auto;
  flex: 1;
}

.session-item {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  margin-bottom: 4px;
  transition: background 0.2s;
}

.session-item:hover {
  background: #2a2a4a;
}

.session-item.active {
  background: #3a3a6a;
}

.session-info {
  flex: 1;
  min-width: 0;
}

.title {
  display: block;
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.time {
  font-size: 11px;
  color: #888;
}

.btn-delete {
  background: none;
  border: none;
  color: #666;
  font-size: 18px;
  cursor: pointer;
  padding: 0 4px;
  opacity: 0;
  transition: opacity 0.2s, color 0.2s;
}

.session-item:hover .btn-delete {
  opacity: 1;
}

.btn-delete:hover {
  color: #f87171;
}

.empty {
  text-align: center;
  color: #666;
  padding: 40px 16px;
  font-size: 13px;
}
</style>
