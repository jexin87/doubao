import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { ragService } from "../../rag/rag-service.js";

/**
 * 文档检索工具：从 LanceDB 知识库中检索相关片段
 * 供 Agent 自主判断是否需要查询知识库
 */
export function createDocumentRetrievalTool(): DynamicStructuredTool {
  return new DynamicStructuredTool({
    name: "document_retrieval",
    description:
      "从用户上传的知识库文档中检索与问题相关的片段。当问题涉及已上传文档内容时使用。",
    schema: z.object({
      query: z.string().describe("检索关键词或问题"),
    }),
    func: async ({ query }) => {
      return ragService.searchForAgent(query);
    },
  });
}
