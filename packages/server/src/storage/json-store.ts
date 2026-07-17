import fs from "node:fs/promises";
import path from "node:path";

/**
 * 本地 JSON 文件存储工具
 * 用于持久化会话、知识库元数据等，无需数据库
 */
export class JsonStore<T> {
  private readonly filePath: string;
  private cache: T | null = null;

  constructor(filePath: string, private readonly defaultValue: T) {
    this.filePath = filePath;
  }

  /** 确保目录存在 */
  private async ensureDir(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
  }

  /** 读取 JSON 数据，文件不存在时返回默认值 */
  async read(): Promise<T> {
    if (this.cache !== null) {
      return this.cache;
    }
    try {
      const raw = await fs.readFile(this.filePath, "utf-8");
      this.cache = JSON.parse(raw) as T;
      return this.cache;
    } catch {
      this.cache = this.defaultValue;
      return this.defaultValue;
    }
  }

  /** 写入 JSON 数据 */
  async write(data: T): Promise<void> {
    await this.ensureDir();
    this.cache = data;
    await fs.writeFile(this.filePath, JSON.stringify(data, null, 2), "utf-8");
  }

  /** 清除内存缓存，强制下次从磁盘读取 */
  invalidateCache(): void {
    this.cache = null;
  }
}

/** 读写单个 JSON 文件（非数组/映射场景） */
export async function readJsonFile<T>(filePath: string, defaultValue: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

/** 写入单个 JSON 文件 */
export async function writeJsonFile<T>(filePath: string, data: T): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8");
}

/** 确保目录存在 */
export async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

/** 删除文件（忽略不存在的情况） */
export async function removeFile(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch {
    // 文件不存在时静默忽略
  }
}
