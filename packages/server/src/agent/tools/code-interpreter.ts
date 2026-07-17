import vm from "node:vm";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";

/**
 * 代码解释器工具：在 Node.js vm 沙箱中执行 JavaScript 代码
 * 仅用于学习演示，有超时限制，禁止 require/fs 等危险操作
 */
export const codeInterpreterTool = new DynamicStructuredTool({
  name: "code_interpreter",
  description:
    "执行 JavaScript 代码片段并返回输出结果。适合数据处理、算法验证等场景。",
  schema: z.object({
    code: z.string().describe("要执行的 JavaScript 代码"),
  }),
  func: async ({ code }) => {
    const logs: string[] = [];
    const sandbox: vm.Context = {
      console: {
        log: (...args: unknown[]) => {
          logs.push(args.map(String).join(" "));
        },
      },
      Math,
      JSON,
      Array,
      Object,
      String,
      Number,
      Boolean,
      Date,
      Map,
      Set,
      parseInt,
      parseFloat,
      isNaN,
      isFinite,
    };

    try {
      const script = new vm.Script(code);
      const context = vm.createContext(sandbox);
      const result = script.runInContext(context, { timeout: 5000 });

      const output: string[] = [];
      if (logs.length > 0) {
        output.push(`控制台输出：\n${logs.join("\n")}`);
      }
      if (result !== undefined) {
        output.push(`返回值：${JSON.stringify(result, null, 2)}`);
      }
      return output.length > 0 ? output.join("\n\n") : "代码执行完成，无输出。";
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return `代码执行错误：${message}`;
    }
  },
});
