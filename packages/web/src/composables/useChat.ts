import { ref } from "vue";
import type { ChatMessage, SseEventPayload } from "../types/index.js";
import { streamChat, sessionApi } from "../api/client.js";

/**
 * 聊天 Composable
 * SSE 流式对话、打字动画、错误处理
 */
export function useChat() {
  const messages = ref<ChatMessage[]>([]);
  const isStreaming = ref(false);
  const error = ref<string | null>(null);
  const useRag = ref(false);
  const useAgent = ref(false);
  let abortController: AbortController | null = null;

  /** 加载会话消息 */
  async function loadMessages(sessionId: string): Promise<void> {
    error.value = null;
    try {
      const session = await sessionApi.get(sessionId);
      messages.value = session.messages;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "加载消息失败";
      messages.value = [];
    }
  }

  /** 发送消息并流式接收回复 */
  async function sendMessage(
    sessionId: string,
    content: string,
    onTitleUpdate?: (title: string) => void
  ): Promise<void> {
    if (!content.trim() || isStreaming.value) return;

    error.value = null;
    isStreaming.value = true;
    abortController = new AbortController();

    // 添加用户消息
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };
    messages.value.push(userMsg);

    // 创建助手占位消息（流式填充）
    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      streaming: true,
    };
    messages.value.push(assistantMsg);
    const assistantIndex = messages.value.length - 1;

    try {
      await streamChat(
        sessionId,
        content.trim(),
        { useRag: useRag.value, useAgent: useAgent.value },
        (event: SseEventPayload) => {
          const msg = messages.value[assistantIndex];
          if (!msg) return;

          switch (event.type) {
            case "token":
              // Agent 模式返回完整内容，普通模式逐 token 追加
              if (useAgent.value && event.content) {
                msg.content = event.content;
              } else if (event.content) {
                msg.content += event.content;
              }
              break;
            case "tool_start":
              msg.content += `\n\n🔧 正在调用工具：${event.toolName ?? "unknown"}...\n`;
              break;
            case "tool_end":
              msg.content += `✅ 工具 ${event.toolName ?? ""} 完成\n`;
              break;
            case "session_title":
              if (event.title && onTitleUpdate) {
                onTitleUpdate(event.title);
              }
              break;
            case "error":
              error.value = event.error ?? "对话出错";
              msg.content += `\n\n⚠️ ${event.error}`;
              break;
            case "done":
              msg.streaming = false;
              if (event.content) {
                msg.content = event.content;
              }
              break;
          }
        },
        abortController.signal
      );
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        error.value = err.message;
        const msg = messages.value[assistantIndex];
        if (msg) {
          msg.content = `⚠️ ${err.message}`;
          msg.streaming = false;
        }
      }
    } finally {
      isStreaming.value = false;
      abortController = null;
      const msg = messages.value[assistantIndex];
      if (msg) {
        msg.streaming = false;
      }
    }
  }

  /** 停止生成 */
  function stopGeneration(): void {
    abortController?.abort();
    isStreaming.value = false;
  }

  /** 清空当前消息列表 */
  function clearMessages(): void {
    messages.value = [];
  }

  return {
    messages,
    isStreaming,
    error,
    useRag,
    useAgent,
    loadMessages,
    sendMessage,
    stopGeneration,
    clearMessages,
  };
}
