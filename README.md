# 女娲 · AI 数字分身蒸馏与对话系统

> 基于 FastAPI + React 的 Web 版 AI 智能体管理系统。上传目标人物的 PDF/TXT 资料，通过女娲三步蒸馏工作流生成数字分身 SKILL.md，支持联网搜索、思考过程展示、流式 SSE 角色扮演对话。

**GitHub**: https://github.com/332572800/nuwa-persona-system

---

## 1. 功能特性

### 核心功能
- **女娲三步蒸馏**：特征提取 → 草稿生成 → 自我反思修正，禁止单次调用
- **联网搜索**：对话时自动判断是否需要检索，DuckDuckGo 搜索后喂给 LLM，附带来源链接
- **思考过程展示**：模型推理过程可展开/收起查看（类 ChatGPT / Gemini 交互）
- **Markdown 渲染**：AI 回复支持粗体、列表、代码块、引用、链接等 GFM 语法
- **多分身并发**：多个分身独立维护聊天历史，A 分身思考时可切换到 B 分身对话
- **模型独立配置**：蒸馏和对话可分别设置不同的 Base URL、API Key、模型名

### 交互细节
- SSE 流式打字机效果 + "深度思考中" 动画
- 搜索结果卡片展示标题、摘要、来源域名，可直接点击跳转原文
- 思考过程面板：回答完成后可展开查看完整推理链
- 每个分身卡片显示蒸馏模型标签

---

## 2. 系统架构

```
  Browser (:8080)
      │
      ├─ PersonaList          ─ 左侧边栏：分身列表 + 模型标签 + 齿轮设置
      ├─ NewPersonaModal      ─ 新建分身：文件上传 + 蒸馏进度
      ├─ ChatInterface        ─ 对话区域：Markdown 渲染 + 搜索卡片 + 推理面板
      └─ SettingsModal        ─ 设置面板：蒸馏/对话模型独立配置
      │
      ▼
  FastAPI Backend (:8080)
      │
      ├─ /api/personas/*      ─ CRUD
      ├─ /api/settings        ─ 系统设置（模型配置）
      ├─ /api/distill         ─ 蒸馏管道（Node 1→2→3）
      ├─ /api/chat            ─ 对话引擎（搜索决策 → 联网检索 → 流式回答）
      └─ /*                   ─ 前端 SPA 静态文件
      │
      ├─ SQLite: personas + system_settings 表
      └─ DuckDuckGo: 联网搜索
      │
      ▼
  LLM API (VLLM / OpenAI 兼容)
```

---

## 3. 项目目录结构

```
skill/
├── 技术栈                          # 原始需求与架构设计文档
├── README.md                       # 本文件
│
├── backend/                        # Python 后端
│   ├── main.py                     # FastAPI 应用入口（全部 9 个路由）
│   ├── agent_pipeline.py           # 女娲三步蒸馏管道
│   ├── web_search.py               # DuckDuckGo 联网搜索
│   ├── models.py                   # SQLModel 数据模型 + 请求模型
│   ├── database.py                 # SQLite 引擎 + Session 工厂 + 设置初始化
│   ├── settings.py                 # LLM 连接默认配置（可被 DB 设置覆盖）
│   ├── requirements.txt            # Python 依赖
│   └── data/
│       ├── personas.db             # SQLite 数据库文件（自动创建）
│       └── uploads/                # 上传文件临时目录
│
└── frontend/                       # React 前端
    ├── package.json                # Node 依赖
    ├── vite.config.ts              # Vite 配置 (含 API 代理)
    ├── tailwind.config.js          # Tailwind CSS v3 配置
    ├── index.html                  # SPA 入口
    └── src/
        ├── main.tsx                # React 入口
        ├── index.css               # Tailwind 指令 + 全局样式
        ├── App.tsx                 # 根组件（全局状态管理中心）
        ├── lib/
        │   └── api.ts              # API 调用封装 + SSE 流解析
        └── components/
            ├── PersonaList.tsx      # 左侧分身列表 + 模型标签
            ├── NewPersonaModal.tsx  # 新建分身弹窗
            ├── ChatInterface.tsx    # 对话界面（搜索卡片 + 推理面板）
            └── SettingsModal.tsx    # 模型 API 设置弹窗
```

---

## 4. 后端详解

### 4.1 启动命令

```bash
cd skill/backend
pip install -r requirements.txt
python main.py
# → Uvicorn 监听 0.0.0.0:8080，reload 开启
```

### 4.2 数据库

两张 SQLite 表（SQLModel ORM）：

**`personas` 表：**

| 列 | 类型 | 说明 |
|----|------|------|
| `id` | TEXT (PK) | UUID v4 |
| `name` | TEXT (索引) | 分身名称 |
| `description` | TEXT | 简介 |
| `skill_content` | TEXT | 蒸馏后的 SKILL.md 全文 |
| `distill_model` | TEXT | 蒸馏时使用的模型名 |

**`system_settings` 表（Key-Value）：**

| Key | 默认值 | 说明 |
|-----|--------|------|
| `distill_base_url` | `http://220.250.27.13:54321/v1` | 蒸馏 API 地址 |
| `distill_api_key` | `EMPTY` | 蒸馏 API Key |
| `distill_model` | `Qwen3.5-35B-A3B` | 蒸馏模型名 |
| `chat_base_url` | `http://220.250.27.13:54321/v1` | 对话 API 地址 |
| `chat_api_key` | `EMPTY` | 对话 API Key |
| `chat_model` | `Qwen3.5-35B-A3B` | 对话模型名 |

启动时自动建表并写入默认值。设置可通过 API 或前端面板修改。

### 4.3 API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/personas` | 列出所有分身 |
| `POST` | `/api/personas` | 创建空分身 |
| `GET` | `/api/personas/{id}` | 获取单个分身 |
| `PUT` | `/api/personas/{id}` | 更新分身 |
| `DELETE` | `/api/personas/{id}` | 删除分身 |
| `POST` | `/api/distill` | **蒸馏**：multipart 上传文件，三步管道生成 SKILL.md |
| `POST` | `/api/chat` | **对话**：SSE 流式返回（含搜索/推理/内容事件） |
| `GET` | `/api/settings` | 获取系统设置 |
| `PUT` | `/api/settings` | 更新系统设置 |
| `GET` | `/docs` | Swagger UI |
| `GET` | `/` | 前端 SPA |

### 4.4 蒸馏管道 (`agent_pipeline.py`)

```
用户上传 PDF/TXT
      │
      ▼
Node 1: 特征提取 (temp=0.2, max_tokens=16000)
  提取 6 维度：思考方式 · 性格 · 原则底线 · 决策模式 · 表达风格 · 盲区局限
      │
      ▼
Node 2: 草稿生成 (temp=0.2, max_tokens=16000)
  输出四段式 SKILL.md：#Profile · #Rules · #Workflow · #Initialization
      │
      ▼
Node 3: 反思修正 (temp=0.15, max_tokens=20000)
  审查：逻辑一致性 · 完整性 · 准确性 · 可操作性 · 反模式
  输出: 审查意见 + 最终 SKILL_Final.md → 存入 personas.skill_content
```

**设计要点**：
- 三步串行执行，禁止跳过
- Node 3 在实际测试中成功发现并修正了逻辑矛盾
- PDF 使用 PyMuPDF 解析，TXT 直接读取
- 上传文件在蒸馏完成后自动清理

### 4.5 对话引擎 (`/api/chat`)

三段式处理流程：

```
Phase 1: 搜索决策
  调用 LLM (enable_thinking=False, 0.1 temp, 256 tokens)
  输出 JSON: {"need_search": true/false, "query": "搜索词"}
      │
      ├─ need_search=false → 跳过 Phase 2
      └─ need_search=true
            │
            ▼
Phase 2: 联网搜索
  DuckDuckGo 检索 5 条结果
  SSE 事件: search_start → search_result×N → search_end
      │
      ▼
Phase 3: 主回答 (temp=0.7, max_tokens=16384, stream=True)
  System prompt = persona.skill_content + 搜索结果 + 引用格式指令
  SSE 事件: reasoning_start → reasoning×N → reasoning_end → content×N → [DONE]
```

**SSE 事件协议：**

| 事件 | 字段 | 说明 |
|------|------|------|
| `search_start` | `query`, `count` | 开始搜索 |
| `search_result` | `title`, `body`, `href` | 单条搜索结果 |
| `search_end` | — | 搜索完成 |
| `reasoning_start` | — | 推理开始 |
| `reasoning` | `content` | 推理片段 |
| `reasoning_end` | — | 推理结束 |
| `content` | `text` | 回答内容片段 |
| `[DONE]` | — | 流结束 |

### 4.6 联网搜索 (`web_search.py`)

使用 `ddgs` 库（DuckDuckGo 搜索），封装两个函数：

```python
search_web(query, max_results=5) → list[dict]  # {title, body, href}
format_search_results(results) → str            # 格式化为 LLM prompt
```

---

## 5. 前端详解

### 5.1 技术栈

| 组件 | 方案 |
|------|------|
| 构建工具 | Vite 5 |
| UI 框架 | React 18 + TypeScript |
| 样式 | Tailwind CSS 3 |
| Markdown | react-markdown + remark-gfm |
| 通信 | 原生 `fetch` + SSE `ReadableStream` |

### 5.2 启动命令

```bash
cd skill/frontend
npm install
npm run dev       # 开发模式 (localhost:5173，API 代理到 :8080)
npm run build     # 生产构建 → dist/
```

### 5.3 组件树与数据流

```
App.tsx ─── 全局状态管理中心
│
├── chatStates: Record<personaId, ChatState>
│   ├── messages             # 对话历史
│   ├── streamingContent     # 流式中间文本
│   ├── searchResults        # 搜索结果列表
│   ├── searchQuery          # 搜索词
│   ├── reasoningContent     # 推理全文
│   ├── reasoningOpen        # 推理面板展开/收起
│   ├── isStreaming          # 是否等待回复
│   └── isSearching          # 是否搜索中
│
├── PersonaList          ← 分身列表 + distill_model 标签 + ⚙ 设置入口
├── ChatInterface        ← 对话界面 + 搜索卡片 + 推理面板 + Markdown
├── NewPersonaModal      ← 新建分身（上传 → 蒸馏进度）
└── SettingsModal        ← 模型 API 配置（蒸馏/对话独立）
```

### 5.4 跨分身状态管理

- 每个分身的聊天历史、搜索状态、推理内容独立存储在 `Record<personaId, ChatState>` 中
- 切换分身时自动恢复该分身的完整对话上下文
- 分身 A 思考/回答时可切换到分身 B 正常对话，两者互不阻塞
- 闭包陷阱：`handleSend` 使用函数式 `setChatStates(s => ...)` 读写最新 state

### 5.5 样式约定

| 元素 | 样式 |
|------|------|
| 主色调 | Purple (`purple-500/600/700`) |
| 用户气泡 | `bg-purple-600 text-white rounded-br-md` |
| AI 气泡 | `bg-gray-100 text-gray-800 rounded-bl-md` |
| 搜索卡片 | `bg-blue-50 border-blue-200`，每条来源可点击 |
| 搜索进度 | 蓝色脉冲点 + "正在联网检索" |
| 深度思考 | 紫色跳动圆点 + "深度思考中..." |
| 推理面板 | `bg-gray-50` 等宽字体，展开/收起 |
| 模型标签 | `bg-purple-100 text-purple-700 font-mono` |

---

## 6. 部署说明

本系统部署在 ThinkHead BD AILAB 云开发环境（Kubernetes Pod）。

| 组件 | 地址 |
|------|------|
| 公网入口 | `http://cci-proxy.cn-fj-01.thinkheadbd.com:20830/` |
| 内网 Pod IP | `10.119.16.31` |
| 默认 LLM | `http://220.250.27.13:54321/v1` (Qwen3.5-35B-A3B) |

**网络链路**：公网 → `cci-proxy.cn-fj-01.thinkheadbd.com:20830` (frp) → frps (10.123.0.131) → frpc (Pod 内 pClient) → FastAPI (0.0.0.0:8080)

**frp 配置**：`/root/.devmachine/pClient/pClient.conf`，`webapp` 段将本地 8080 映射到远端 20830。

---

## 7. LLM 模型说明

| 参数 | 值 |
|------|-----|
| 默认模型 | Qwen3.5-35B-A3B (MoE) |
| 服务框架 | VLLM (OpenAI 兼容) |
| 思考模式 | 默认启用（蒸馏和对话均保留） |
| 搜索决策 | `enable_thinking=False`（轻量结构化任务） |
| 蒸馏温度 | 0.15 ~ 0.2 |
| 对话温度 | 0.7 |

> 思考模式会先产生推理链再输出内容。前端在等待期显示"深度思考中..."动画，回答完成后可展开查看完整推理过程。

---

## 8. 常见问题

### 服务无法访问
```bash
ps aux | grep "python.*main"
netstat -tlnp | grep 8080
cd /mnt/afs2/skill/backend && python main.py
```

### 聊天无响应
1. 确认 LLM 可达：`curl http://220.250.27.13:54321/v1/models`
2. 确认 persona 有 `skill_content`（空分身无法对话）
3. 耐心等待 30-90 秒（思考模型需时间推理）

### 蒸馏失败
1. 确认上传了 PDF 或 TXT 文件
2. 文件名不要包含特殊字符
3. 查看终端日志获取具体错误

### 前端修改不生效
```bash
cd /mnt/afs2/skill/frontend && npm run build
# 无需重启 FastAPI，自动从 dist/ 读取新构建
```

### 切换分身后记录丢失
当前版本已修复。每个分身的聊天历史独立持久化。

---

## 9. 开发约定

- **技术术语**保留英文原词（API, SSE, UUID, SKILL.md, reasoning）
- **代码注释**仅对非显而易见逻辑添加简短注释
- **错误处理**仅在系统边界（HTTP / 外部 API）做校验
- 不做 `// TODO` 标记，不引入未完成的抽象层
