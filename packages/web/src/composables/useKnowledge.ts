import { ref } from "vue";
import type { KnowledgeDocument } from "../types/index.js";
import { knowledgeApi } from "../api/client.js";

/**
 * 知识库管理 Composable
 * 上传文档、列表展示、删除
 */
export function useKnowledge() {
  const documents = ref<KnowledgeDocument[]>([]);
  const uploading = ref(false);
  const error = ref<string | null>(null);

  /** 加载文档列表 */
  async function loadDocuments(): Promise<void> {
    error.value = null;
    try {
      documents.value = await knowledgeApi.list();
    } catch (err) {
      error.value = err instanceof Error ? err.message : "加载知识库失败";
    }
  }

  /** 上传文档 */
  async function uploadDocument(file: File): Promise<void> {
    uploading.value = true;
    error.value = null;
    try {
      const doc = await knowledgeApi.upload(file);
      documents.value.unshift(doc);
    } catch (err) {
      error.value = err instanceof Error ? err.message : "上传失败";
      throw err;
    } finally {
      uploading.value = false;
    }
  }

  /** 删除文档 */
  async function deleteDocument(id: string): Promise<void> {
    await knowledgeApi.delete(id);
    documents.value = documents.value.filter((d) => d.id !== id);
  }

  return {
    documents,
    uploading,
    error,
    loadDocuments,
    uploadDocument,
    deleteDocument,
  };
}
