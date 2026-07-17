import * as lancedb from "@lancedb/lancedb";
import { ChatModelFactory } from "../models/chat-model.js";
import { config, paths } from "../config/env.js";
import { ensureDir } from "../storage/json-store.js";
import type { RetrievalResult } from "../types/index.js";

/** LanceDB 向量记录结构 */
interface VectorRecord {
  id: string;
  documentId: string;
  source: string;
  content: string;
  vector: number[];
}

const TABLE_NAME = "knowledge_vectors";

/**
 * 向量库层：LanceDB 本地向量存储与检索
 */
export class VectorStoreService {
  private db: lancedb.Connection | null = null;

  /** 获取或初始化 LanceDB 连接 */
  private async getDb(): Promise<lancedb.Connection> {
    if (!this.db) {
      await ensureDir(paths.vectors);
      this.db = await lancedb.connect(paths.vectors);
    }
    return this.db;
  }

  /** 获取或创建向量表 */
  private async getTable(): Promise<lancedb.Table> {
    const db = await this.getDb();
    const tables = await db.tableNames();

    if (tables.includes(TABLE_NAME)) {
      return db.openTable(TABLE_NAME);
    }

    // 创建空表需要一条样本记录来确定 schema
    const embeddings = ChatModelFactory.createEmbeddingModel();
    const sampleVector = await embeddings.embedQuery("init");
    const initRecord: VectorRecord = {
      id: "__init__",
      documentId: "__init__",
      source: "init",
      content: "init",
      vector: sampleVector,
    };

    const table = await db.createTable(TABLE_NAME, [initRecord]);
    await table.delete('id = "__init__"');
    return table;
  }

  /** 将文档块向量化并写入 LanceDB */
  async addDocuments(
    chunks: Array<{ pageContent: string; metadata: Record<string, string> }>
  ): Promise<number> {
    if (chunks.length === 0) return 0;

    const embeddings = ChatModelFactory.createEmbeddingModel();
    const table = await this.getTable();

    const records: VectorRecord[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const vector = await embeddings.embedQuery(chunk.pageContent);
      records.push({
        id: `${chunk.metadata.documentId}_${i}`,
        documentId: chunk.metadata.documentId ?? "",
        source: chunk.metadata.source ?? "unknown",
        content: chunk.pageContent,
        vector,
      });
    }

    await table.add(records);
    return records.length;
  }

  /** 相似度检索 Top-K 文档片段 */
  async search(query: string, topK?: number): Promise<RetrievalResult[]> {
    const k = topK ?? config.ragTopK;
    const embeddings = ChatModelFactory.createEmbeddingModel();
    const queryVector = await embeddings.embedQuery(query);

    const table = await this.getTable();
    const results = await table
      .vectorSearch(queryVector)
      .limit(k)
      .toArray();

    return results.map((row) => {
      const record = row as unknown as VectorRecord & { _distance?: number };
      const distance = record._distance ?? 1;
      return {
        content: record.content,
        score: 1 / (1 + distance),
        source: record.source,
        documentId: record.documentId,
      };
    });
  }

  /** 删除指定文档的所有向量 */
  async deleteByDocumentId(documentId: string): Promise<void> {
    const db = await this.getDb();
    const tables = await db.tableNames();
    if (!tables.includes(TABLE_NAME)) return;

    const table = await db.openTable(TABLE_NAME);
    await table.delete(`documentId = '${documentId}'`);
  }
}

/** 单例导出 */
export const vectorStore = new VectorStoreService();
