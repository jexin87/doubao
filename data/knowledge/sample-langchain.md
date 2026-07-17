# LangChain 学习笔记

## 什么是 LangChain？

LangChain 是一个用于开发大语言模型应用的框架，提供了模型调用、记忆管理、RAG 检索、Agent 工具调用等核心能力。

## 核心组件

1. **Models** - 封装 OpenAI、Ollama 等 LLM 调用
2. **Memory** - ConversationBufferMemory 保存对话历史
3. **Retrieval** - 向量数据库检索增强生成（RAG）
4. **Agents** - LangGraph 实现多步骤工具调用

## RAG 工作流程

上传文档 → 文本分割 → Embedding 向量化 → 存入 LanceDB → 提问时检索相关片段 → 注入上下文 → LLM 回答

## 示例问题

- LangChain 有哪些核心组件？
- RAG 的工作流程是什么？
- BufferMemory 的作用是什么？
