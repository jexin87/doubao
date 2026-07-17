import { ref } from "vue";
import type { Session } from "../types/index.js";
import { sessionApi } from "../api/client.js";

/**
 * 会话管理 Composable
 * 新建、删除、切换历史会话
 */
export function useSessions() {
  const sessions = ref<Session[]>([]);
  const currentSessionId = ref<string | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  /** 加载会话列表 */
  async function loadSessions(): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      sessions.value = await sessionApi.list();
      if (!currentSessionId.value && sessions.value.length > 0) {
        currentSessionId.value = sessions.value[0].id;
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : "加载会话失败";
    } finally {
      loading.value = false;
    }
  }

  /** 新建对话 */
  async function createSession(): Promise<Session> {
    const session = await sessionApi.create();
    sessions.value.unshift(session);
    currentSessionId.value = session.id;
    return session;
  }

  /** 切换会话 */
  function selectSession(id: string): void {
    currentSessionId.value = id;
  }

  /** 删除会话 */
  async function deleteSession(id: string): Promise<void> {
    await sessionApi.delete(id);
    sessions.value = sessions.value.filter((s) => s.id !== id);
    if (currentSessionId.value === id) {
      currentSessionId.value = sessions.value[0]?.id ?? null;
    }
  }

  /** 更新本地会话标题 */
  function updateLocalTitle(id: string, title: string): void {
    const session = sessions.value.find((s) => s.id === id);
    if (session) {
      session.title = title;
    }
  }

  /** 当前选中的会话对象 */
  function getCurrentSession(): Session | undefined {
    return sessions.value.find((s) => s.id === currentSessionId.value);
  }

  return {
    sessions,
    currentSessionId,
    loading,
    error,
    loadSessions,
    createSession,
    selectSession,
    deleteSession,
    updateLocalTitle,
    getCurrentSession,
  };
}
