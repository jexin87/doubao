import type {
  ApiResponse,
  Session,
  KnowledgeDocument,
  SseEventPayload,
  RuntimeInfo,
} from "../types/index.js";

const BASE_URL = "/api";

/** 通用 JSON 请求 */
async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${url}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });

  const json = (await res.json()) as ApiResponse<T>;
  if (!json.success) {
    throw new Error(json.error ?? "请求失败");
  }
  return json.data as T;
}

/** 会话 API */
export const sessionApi = {
  list: (): Promise<Session[]> => request<Session[]>("/sessions"),
  get: (id: string): Promise<Session> => request<Session>(`/sessions/${id}`),
  create: (title?: string): Promise<Session> =>
    request<Session>("/sessions", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  updateTitle: (id: string, title: string): Promise<Session> =>
    request<Session>(`/sessions/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  delete: (id: string): Promise<void> =>
    request<void>(`/sessions/${id}`, { method: "DELETE" }),
};

/** 知识库 API */
export const knowledgeApi = {
  list: (): Promise<KnowledgeDocument[]> =>
    request<KnowledgeDocument[]>("/knowledge"),
  upload: async (file: File): Promise<KnowledgeDocument> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${BASE_URL}/knowledge/upload`, {
      method: "POST",
      body: formData,
    });
    const json = (await res.json()) as ApiResponse<KnowledgeDocument>;
    if (!json.success) {
      throw new Error(json.error ?? "上传失败");
    }
    return json.data as KnowledgeDocument;
  },
  delete: (id: string): Promise<void> =>
    request<void>(`/knowledge/${id}`, { method: "DELETE" }),
};

/** 健康检查 */
export const healthApi = {
  check: (): Promise<RuntimeInfo> => request<RuntimeInfo>("/health"),
};

/** SSE 流式对话 */
export function streamChat(
  sessionId: string,
  message: string,
  options: { useRag: boolean; useAgent: boolean },
  onEvent: (event: SseEventPayload) => void,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    fetch(`${BASE_URL}/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        message,
        useRag: options.useRag,
        useAgent: options.useAgent,
      }),
      signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const err = (await res.json()) as ApiResponse<never>;
          throw new Error(err.error ?? `HTTP ${res.status}`);
        }

        const reader = res.body?.getReader();
        if (!reader) {
          throw new Error("无法建立 SSE 连接");
        }

        const decoder = new TextDecoder();
        let buffer = "";

        const processChunk = async (): Promise<void> => {
          const { done, value } = await reader.read();
          if (done) {
            resolve();
            return;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event = JSON.parse(line.slice(6)) as SseEventPayload;
                onEvent(event);
              } catch {
                // 忽略解析失败的行
              }
            }
          }

          await processChunk();
        };

        await processChunk();
      })
      .catch(reject);
  });
}
