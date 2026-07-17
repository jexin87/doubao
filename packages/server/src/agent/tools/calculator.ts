import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";

/**
 * 计算器工具：安全解析数学表达式
 * 仅允许数字、运算符和括号，防止代码注入
 */
export const calculatorTool = new DynamicStructuredTool({
  name: "calculator",
  description: "用于精确计算数学表达式，输入如 '2 + 3 * 4' 或 '(10 - 2) / 4'",
  schema: z.object({
    expression: z.string().describe("要计算的数学表达式"),
  }),
  func: async ({ expression }) => {
    const sanitized = expression.replace(/[^0-9+\-*/().%\s]/g, "");
    if (!sanitized.trim()) {
      return "错误：表达式为空或包含非法字符";
    }
    try {
      // 使用 Function 构造器在安全沙箱中计算（仅数学字符）
      const result = new Function(`"use strict"; return (${sanitized})`)() as number;
      if (typeof result !== "number" || !Number.isFinite(result)) {
        return "错误：计算结果无效";
      }
      return `计算结果：${expression} = ${result}`;
    } catch {
      return `错误：无法计算表达式「${expression}」`;
    }
  },
});
