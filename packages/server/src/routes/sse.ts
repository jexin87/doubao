import type { Response } from "express";
import type { SseEventPayload } from "../types/index.js";

/**
 * SSE 工具：初始化流式响应头并发送事件
 */
export class SseWriter {
  private closed = false;

  constructor(private readonly res: Response) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
  }

  /** 发送 SSE 事件 */
  send(event: SseEventPayload): void {
    if (this.closed) return;
    this.res.write(`data: ${JSON.stringify(event)}\n\n`);
  }

  /** 发送心跳保活 */
  ping(): void {
    if (this.closed) return;
    this.res.write(": ping\n\n");
  }

  /** 结束 SSE 连接 */
  end(): void {
    if (this.closed) return;
    this.closed = true;
    this.res.end();
  }

  /** 监听客户端断开 */
  onClose(callback: () => void): void {
    this.res.on("close", () => {
      this.closed = true;
      callback();
    });
  }

  get isClosed(): boolean {
    return this.closed;
  }
}
