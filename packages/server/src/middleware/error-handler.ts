import type { Request, Response, NextFunction } from "express";

/** 应用自定义错误类 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 500
  ) {
    super(message);
    this.name = "AppError";
  }
}

/**
 * 全局错误处理中间件
 * 将模型超时、参数错误、向量库异常等统一转为友好 JSON 响应
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.message,
    });
    return;
  }

  const message =
    err instanceof Error ? err.message : "服务器内部错误，请稍后重试";

  console.error("[Error]", err);
  res.status(500).json({ success: false, error: message });
}

/** 异步路由包装器，自动捕获 Promise 异常 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}
