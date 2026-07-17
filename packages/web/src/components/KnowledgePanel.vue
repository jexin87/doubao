<script setup lang="ts">
import { ref } from "vue";
import type { KnowledgeDocument } from "../types/index.js";

defineProps<{
  documents: KnowledgeDocument[];
  uploading: boolean;
}>();

const emit = defineEmits<{
  upload: [file: File];
  delete: [id: string];
}>();

const fileInput = ref<HTMLInputElement | null>(null);
const isDragOver = ref(false);

function triggerUpload(): void {
  fileInput.value?.click();
}

function handleFileChange(e: Event): void {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) {
    emit("upload", file);
    input.value = "";
  }
}

function handleDrop(e: DragEvent): void {
  isDragOver.value = false;
  const file = e.dataTransfer?.files[0];
  if (file) {
    emit("upload", file);
  }
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
</script>

<template>
  <aside class="knowledge-panel">
    <div class="panel-header">
      <h3>知识库</h3>
      <p class="subtitle">上传 txt/md 文档，开启 RAG 增强问答</p>
    </div>

    <div
      class="upload-zone"
      :class="{ dragover: isDragOver, uploading }"
      @click="triggerUpload"
      @dragover.prevent="isDragOver = true"
      @dragleave="isDragOver = false"
      @drop.prevent="handleDrop"
    >
      <input
        ref="fileInput"
        type="file"
        accept=".txt,.md"
        hidden
        @change="handleFileChange"
      />
      <div v-if="uploading" class="upload-text">向量化处理中...</div>
      <div v-else>
        <div class="upload-icon">📄</div>
        <p>点击或拖拽上传</p>
        <span class="hint">支持 .txt / .md，最大 5MB</span>
      </div>
    </div>

    <ul class="doc-list">
      <li v-for="doc in documents" :key="doc.id" class="doc-item">
        <div class="doc-info">
          <span class="doc-name">{{ doc.originalName }}</span>
          <span class="doc-meta">
            {{ formatSize(doc.size) }} · {{ doc.chunkCount }} 片段
          </span>
        </div>
        <button class="btn-delete" @click="emit('delete', doc.id)">×</button>
      </li>

      <li v-if="documents.length === 0" class="empty">
        暂无文档
      </li>
    </ul>
  </aside>
</template>

<style scoped>
.knowledge-panel {
  width: 280px;
  background: #fafafa;
  border-left: 1px solid #eee;
  display: flex;
  flex-direction: column;
}

.panel-header {
  padding: 16px;
  border-bottom: 1px solid #eee;
}

.panel-header h3 {
  margin: 0 0 4px;
  font-size: 15px;
  color: #1a1a2e;
}

.subtitle {
  margin: 0;
  font-size: 12px;
  color: #999;
}

.upload-zone {
  margin: 16px;
  padding: 24px 16px;
  border: 2px dashed #ddd;
  border-radius: 12px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s;
}

.upload-zone:hover,
.upload-zone.dragover {
  border-color: #667eea;
  background: #f8f8ff;
}

.upload-zone.uploading {
  opacity: 0.7;
  cursor: wait;
}

.upload-icon {
  font-size: 32px;
  margin-bottom: 8px;
}

.upload-zone p {
  margin: 0 0 4px;
  font-size: 14px;
  color: #333;
}

.hint {
  font-size: 11px;
  color: #999;
}

.doc-list {
  list-style: none;
  margin: 0;
  padding: 0 16px 16px;
  overflow-y: auto;
  flex: 1;
}

.doc-item {
  display: flex;
  align-items: center;
  padding: 10px;
  background: white;
  border-radius: 8px;
  margin-bottom: 8px;
  border: 1px solid #eee;
}

.doc-info {
  flex: 1;
  min-width: 0;
}

.doc-name {
  display: block;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #333;
}

.doc-meta {
  font-size: 11px;
  color: #999;
}

.btn-delete {
  background: none;
  border: none;
  color: #ccc;
  font-size: 18px;
  cursor: pointer;
  padding: 0 4px;
}

.btn-delete:hover {
  color: #f87171;
}

.empty {
  text-align: center;
  color: #ccc;
  padding: 20px;
  font-size: 13px;
}
</style>
