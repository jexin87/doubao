import { Router } from "express";
import { chatService } from "../services/chat-service.js";
import { SseWriter } from "./sse.js";
import { asyncHandler, AppError } from "../middleware/error-handler.js";
import type { ChatRequestBody } from "../types/index.js";

const router = Router();

/**
 * SSE 流式对话接口
 * POST /api/chat/stream
 * 对标豆包实时逐字返回
 */
router.post(
  "/stream",
  asyncHandler(async (req, res) => {
    const body = req.body as ChatRequestBody;

    if (!body.sessionId || !body.message?.trim()) {
      throw new AppError("sessionId 和 message 为必填参数", 400);
    }

    const sse = new SseWriter(res);

    // 心跳保活，防止代理超时断开
    const heartbeat = setInterval(() => sse.ping(), 15000);

    sse.onClose(() => {
      clearInterval(heartbeat);
    });

    try {
      await chatService.streamChat(
        body.sessionId,
        body.message.trim(),
        {
          useRag: body.useRag ?? false,
          useAgent: body.useAgent ?? false,
        },
        (event) => sse.send(event)
      );
    } catch (err) {
      if (!sse.isClosed) {
        const message = err instanceof Error ? err.message : "对话失败";
        sse.send({ type: "error", error: message });
      }
    } finally {
      clearInterval(heartbeat);
      sse.end();
    }
  })
);

export default router;
