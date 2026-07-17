import { config } from "../config/env.js";
import { vectorStore } from "./vector-store.js";
import type { RetrievalResult } from "../types/index.js";

/**
 * RAG 检索服务：封装向量检索与上下文拼接逻辑
 */
export class RagService {
  /**
   * 检索相关文档并格式化为 LLM 可读的上下文字符串
   */
  async retrieveContext(query: string): Promise<{
    context: string;
    results: RetrievalResult[];
  }> {
    const results = await vectorStore.search(query, config.ragTopK);

    if (results.length === 0) {
      return { context: "", results: [] };
    }

    const context = results
      .map(
        (r, i) =>
          `[片段 ${i + 1}] 来源：${r.source}（相关度：${(r.score * 100).toFixed(1)}%）\n${r.content}`
      )
      .join("\n\n---\n\n");

    return { context, results };
  }

  /** 供 Agent 工具调用的检索接口 */
  async searchForAgent(query: string): Promise<string> {
    const { context, results } = await this.retrieveContext(query);
    if (results.length === 0) {
      return "未在知识库中找到相关内容。";
    }
    return context;
  }
}

export const ragService = new RagService();
