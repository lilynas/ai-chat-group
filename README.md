# AI 智能体群聊 🤖

多 AI Agent 角色协作的群聊 Web 应用，兼容 OpenAI SDK，支持容器化部署。

## ✨ 功能特性

- 🔌 **OpenAI SDK 兼容** — 支持任何 OpenAI-compatible API（GPT-4o, DeepSeek, Claude, Ollama 等）
- 🧑‍💻 **自定义 Agent 角色** — 创建、编辑角色，或使用 AI 一键生成
- 📦 **内置角色模板** — 产品经理、技术架构师、创意总监等
- 💬 **多角色群聊** — 多个 AI Agent 同时参与讨论
- 🔄 **流式输出** — WebSocket 实时流式渲染 Agent 回复
- 🎯 **@提及机制** — 指定 Agent 优先回复
- 🔢 **自定义轮次** — 无上限对话轮次，可随时手动中断
- 📤 **分享对话** — 生成分享链接，Markdown 格式导出
- 💾 **SQLite 存储** — 群聊和消息数据持久化
- ☁️ **WebDAV 同步** — 支持 WebDAV 或手动导入/导出配置和数据
- 📝 **Markdown 渲染** — 完整支持代码高亮、表格、LaTeX 公式、GFM 等
- 🔐 **认证系统** — JWT 认证，安全的 WebUI
- 🌗 **暗色/亮色主题** — 一键切换
- 🐳 **容器化部署** — Docker 一键部署
- 🧠 **多 Provider 支持** — 不同 Agent 可连接不同 LLM Provider

## 🚀 快速开始

### Docker 部署（推荐）

```bash
# 1. 克隆项目
git clone <repo-url>
cd ai-group-chat

# 2. 创建环境配置
cp .env.example .env
# 编辑 .env 文件，填入你的 LLM API Key 和 JWT Secret

# 3. 启动
docker compose up -d

# 4. 访问 http://localhost:8080
```

### 本地开发

```bash
# 后端
cd backend
pip install -r requirements.txt
python -m app.main

# 前端（另一个终端）
cd frontend
npm install
npm run dev

# 访问 http://localhost:5173
```

## 📖 使用指南

### 1. 首次使用

1. 打开浏览器访问应用
2. 注册账号（第一个注册的用户自动成为管理员）
3. 进入 **设置** 页面，配置 LLM Base URL 和 API Key

### 2. 创建角色

- 点击 **角色管理** → **创建角色**
- 或使用内置模板快速创建
- 或使用 **AI 生成**：输入简短描述，AI 自动生成完整角色

### 3. 创建群聊

- 点击 **新建群聊**
- 输入标题，选择参与角色
- 设置最大对话轮次

### 4. 开始对话

- 进入群聊房间
- 输入消息，设置轮次数，点击发送
- AI 角色将依次回复
- 可以使用 **@提及** 让特定角色优先回复
- 随时点击 **停止** 中断对话

### 5. 分享与备份

- 点击 **分享** 生成分享链接
- 在设置中 **导出/导入** 数据
- 配置 WebDAV 实现云端同步

## 🏗️ 技术栈

| 层 | 技术 |
|---|---|
| 前端 | React 18 + Vite + Vanilla CSS |
| 后端 | Python FastAPI + SQLAlchemy |
| 数据库 | SQLite (async) |
| 认证 | JWT + bcrypt |
| LLM | OpenAI Python SDK |
| 容器 | Docker multi-stage build |

## 📁 项目结构

```
ai-group-chat/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI 入口
│   │   ├── config.py        # 配置管理
│   │   ├── database.py      # 数据库连接
│   │   ├── models.py        # ORM 模型
│   │   ├── schemas.py       # Pydantic 模型
│   │   ├── auth.py          # JWT 认证
│   │   ├── routers/         # API 路由
│   │   ├── services/        # 业务逻辑
│   │   └── utils/           # 工具函数
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # 路由
│   │   ├── api/             # API 客户端
│   │   ├── contexts/        # 状态管理
│   │   ├── components/      # 组件
│   │   └── pages/           # 页面
│   └── package.json
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

## 📝 License

MIT
