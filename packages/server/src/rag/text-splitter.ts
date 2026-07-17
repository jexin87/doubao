import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { config } from "../config/env.js";

/**
 * 文本分割器：将上传文档切分为适合 Embedding 的小块
 */
export function createTextSplitter(): RecursiveCharacterTextSplitter {
  return new RecursiveCharacterTextSplitter({
    chunkSize: config.chunkSize,
    chunkOverlap: config.chunkOverlap,
    separators: ["\n\n", "\n", "。", "！", "？", "；", " ", ""],
  });
}

/** 分割文本并返回文档块数组 */
export async function splitText(
  text: string,
  metadata: Record<string, string>
): Promise<Array<{ pageContent: string; metadata: Record<string, string> }>> {
  const splitter = createTextSplitter();
  const docs = await splitter.createDocuments([text], [metadata]);
  return docs.map((doc) => ({
    pageContent: doc.pageContent,
    metadata: doc.metadata as Record<string, string>,
  }));
}
