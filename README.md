# 女娲 · AI 数字分身蒸馏与对话系统

> 基于 FastAPI + React 的 Web 版 AI 智能体管理系统。上传目标人物的 PDF/TXT 资料，通过女娲三步蒸馏工作流生成数字分身 SKILL.md，然后以流式 SSE 进行角色扮演对话。

---

## 1. 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                    Browser (:8080)                          │
│  ┌──────────────────────┐  ┌──────────────────────────────┐│
│  │   PersonaList        │  │   ChatInterface              ││
│  │   (左侧边栏)          │  │   (对话区域)                  ││
│  │   - 分身列表          │  │   - SSE 流式打字机效果         ││
│  │   - 新建分身按钮      │  │   - 深度思考中动画            ││
│  │                      │  │   - 清除对话按钮              ││
│  └──────────────────────┘  └──────────────────────────────┘│
│  ┌──────────────────────────────────────────────────────────┐│
│  │   NewPersonaModal (新建分身弹窗)                          ││
│  │   - 文件拖拽/选择 (PDF/TXT)                               ││
│  │   - 蒸馏进度指示 (特征提取 → 草稿生成 → 自我反思)          ││
│  └──────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   FastAPI Backend (:8080)                    │
│                                                             │
│  ┌──────────────────┐  ┌──────────────┐  ┌───────────────┐ │
│  │  CRUD Routes     │  │ /api/distill  │  │  /api/chat    │ │
│  │  /api/personas   │  │  蒸馏接口      │  │  对话接口      │ │
│  └──────────────────┘  └──────┬───────┘  └───────┬───────┘ │
│                               │                   │         │
│                        ┌──────▼───────┐           │         │
│                        │ agent_pipeline│          │         │
│                        │  Node 1 特征提取│         │         │
│                        │  Node 2 草稿生成│         │         │
│                        │  Node 3 反思修正│         │         │
│                        └──────┬───────┘           │         │
│                               │                   │         │
│                        ┌──────▼───────────────────▼───────┐ │
│                        │        SQLite (SQLModel)         │ │
│                        │        personas 表                │ │
│                        └──────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              Qwen3.5-35B-A3B (VLLM Server)                  │
│              http://220.250.27.13:54321/v1                  │
└─────────────────────────────────────────────────────────────┘
```

## 2. 项目目录结构

```
skill/
├── 技术栈                          # 原始需求与架构设计文档
├── README.md                       # 本文件
│
├── backend/                        # Python 后端
│   ├── main.py                     # FastAPI 应用入口，全部路由
│   ├── agent_pipeline.py           # 女娲三步蒸馏管道
│   ├── models.py                   # SQLModel 数据模型 + 请求模型
│   ├── database.py                 # SQLite 引擎 + Session 工厂
│   ├── settings.py                 # LLM 连接配置
│   ├── requirements.txt            # Python 依赖
│   └── data/
│       ├── personas.db             # SQLite 数据库文件（自动创建）
│       └── uploads/                # 上传文件临时目录
│
└── frontend/                       # React 前端
    ├── package.json                # Node 依赖
    ├── vite.config.ts              # Vite 配置 (含 API 代理)
    ├── tailwind.config.js          # Tailwind CSS v3 配置
    ├── postcss.config.js           # PostCSS 配置
    ├── tsconfig.json               # TypeScript 配置
    ├── index.html                  # SPA 入口 HTML
    └── src/
        ├── main.tsx                # React 入口
        ├── index.css               # Tailwind 指令 + 全局样式
        ├── App.tsx                 # 根组件（聊天状态管理中心）
        ├── lib/
        │   └── api.ts              # API 调用封装 + SSE 流解析
        └── components/
            ├── PersonaList.tsx      # 左侧分身列表
            ├── NewPersonaModal.tsx  # 新建分身弹窗
            └── ChatInterface.tsx    # 对话界面
```

## 3. 后端详解

### 3.1 启动命令

```bash
cd skill/backend
pip install -r requirements.txt
python main.py
# → Uvicorn 监听 0.0.0.0:8080，reload 开启
```

### 3.2 配置 (`settings.py`)

| 环境变量 | 默认值 | 说明 |
|----------|--------|------|
| `LLM_BASE_URL` | `http://220.250.27.13:54321/v1` | LLM API 地址 |
| `LLM_API_KEY` | `EMPTY` | API Key |
| `LLM_MODEL` | `Qwen3.5-35B-A3B` | 模型名称 |

可通过 `export LLM_MODEL=xxx` 覆盖默认值。

### 3.3 数据库 (`database.py` + `models.py`)

- **引擎**: SQLite，文件路径 `backend/data/personas.db`
- **ORM**: SQLModel (SQLAlchemy + Pydantic)
- **建表**: 应用启动时在 lifespan 中自动调用 `create_all()`
- **Session**: 通过 FastAPI `Depends(get_session)` 注入，请求结束后自动关闭

**`personas` 表结构：**

| 列 | 类型 | 说明 |
|----|------|------|
| `id` | TEXT (PK) | UUID 字符串，自动生成 |
| `name` | TEXT (索引) | 分身名称 |
| `description` | TEXT | 简介（可选） |
| `skill_content` | TEXT | 蒸馏后的 SKILL.md 全文（蒸馏前为 NULL） |

**Pydantic 模型：**
- `PersonaCreate` — 创建请求体 (name + description)
- `PersonaUpdate` — 更新请求体（全部字段可选）
- `PersonaRead` — 响应体 (id + name + description + skill_content)
- `ChatRequest` — 聊天请求体 (persona_id + messages[])
- `ChatMessage` — 聊天消息 (role + content)

### 3.4 API 端点一览

| 方法 | 路径 | 说明 | 请求体 |
|------|------|------|--------|
| `GET` | `/api/personas` | 列出所有分身 | — |
| `POST` | `/api/personas` | 创建空分身（无 skill_content） | JSON `PersonaCreate` |
| `GET` | `/api/personas/{id}` | 获取单个分身 | — |
| `PUT` | `/api/personas/{id}` | 更新分身信息 | JSON `PersonaUpdate` |
| `DELETE` | `/api/personas/{id}` | 删除分身 | — |
| `POST` | `/api/distill` | **蒸馏接口** | Multipart: name + description + files[] |
| `POST` | `/api/chat` | **对话接口** (SSE 流) | JSON `ChatRequest` |
| `GET` | `/docs` | Swagger UI 文档 | — |
| `GET` | `/` | 前端 SPA | — |

### 3.5 蒸馏管道 (`agent_pipeline.py`)

这是整个系统的核心。`/api/distill` 收到请求后，调用 `distill_pipeline()` 串行执行三个节点：

```
用户上传 PDF/TXT
      │
      ▼
┌──────────────────────────────────────┐
│  Node 1: 特征提取者                    │
│  temperature=0.2, max_tokens=16000   │
│  输入: 原始文档全文                     │
│  输出: 6 个维度的特征碎片报告             │
│  - 思考方式与心智模型                    │
│  - 性格特征                            │
│  - 原则与底线                          │
│  - 决策模式                            │
│  - 表达风格                            │
│  - 盲区与局限                          │
└──────────────┬───────────────────────┘
               │ 特征报告 (text)
               ▼
┌──────────────────────────────────────┐
│  Node 2: 女娲草稿生成器                 │
│  temperature=0.2, max_tokens=16000   │
│  输入: Node 1 的特征报告               │
│  输出: 严格四段式 SKILL_Draft.md       │
│  # Profile | # Rules | # Workflow    │
│  # Initialization                    │
└──────────────┬───────────────────────┘
               │ 草稿 SKILL.md
               ▼
┌──────────────────────────────────────┐
│  Node 3: 自我反思与修正官              │
│  temperature=0.15, max_tokens=20000  │
│  输入: 草稿 + 原始文档片段              │
│  审查: 逻辑一致性、完整性、准确性、       │
│        可操作性、反模式                  │
│  输出: 审查意见 + 最终 SKILL_Final.md   │
└──────────────┬───────────────────────┘
               │ 最终 SKILL.md
               ▼
        存入数据库 personas.skill_content
```

**关键设计决策：**
- **禁止单次调用**。三步串行保证质量，Node 3 是"灵魂所在"——它在实际测试中成功发现并修正了逻辑矛盾（如"设定荒谬截止日期" vs "不承诺不切实际的日期"）。
- **温度梯度**：提取 0.2 → 草拟 0.2 → 反思 0.15，逐步降低以保证逻辑严谨。
- **思考模式保留**：不关闭 `enable_thinking`，让模型深度推理每一份资料。
- **文件支持**：PDF 使用 PyMuPDF (fitz) 解析，TXT 直接读取，单个文档截断至 30000 字符。
- **临时文件清理**：`finally` 块中 `shutil.rmtree` 确保上传文件蒸馏后自动删除。

### 3.6 对话引擎 (`/api/chat`)

- 从数据库读取 `persona.skill_content` 作为**唯一** System Prompt
- 拼接用户的历史 `messages[]`
- 调用 LLM 流式 API (`temperature=0.7`, `max_tokens=16384`, `stream=True`)
- 通过 `StreamingResponse` 返回 SSE 事件流 (`text/event-stream`)
- 每条 SSE 消息格式：`data: {"content": "..."}\n\n`，结束标记：`data: [DONE]\n\n`
- 仅流式传输 `delta.content`，跳过 reasoning tokens（思考模型内部推理不暴露给终端用户）

### 3.7 前端静态文件服务

生产模式下 FastAPI 直接托管前端构建产物：

```python
# static files from frontend/dist/
app.mount("/assets", StaticFiles(...))

# SPA fallback: 所有未匹配路由返回 index.html
@app.get("/{full_path:path}")
async def serve_frontend(...)
```

路由优先级：API 路由 → `/assets/*` → SPA catch-all。

## 4. 前端详解

### 4.1 技术栈

| 组件 | 方案 |
|------|------|
| 构建工具 | Vite 5 |
| UI 框架 | React 18 + TypeScript |
| 样式 | Tailwind CSS 3 |
| 通信 | 原生 `fetch` + SSE `ReadableStream` |

### 4.2 启动命令

```bash
cd skill/frontend
npm install
npm run dev       # 开发模式 (localhost:5173，API 代理到 :8080)
npm run build     # 生产构建 → dist/
```

### 4.3 组件树与数据流

```
App.tsx (状态管理中心)
│
├── chatStates: Record<personaId, ChatState>
│   ├── messages: ChatMessage[]       # 该分身的完整对话历史
│   ├── streamingContent: string      # 当前流式输出的中间内容
│   └── isStreaming: boolean          # 是否正在等待回复
│
├── PersonaList
│   ├── props: personas[], selectedId, onSelect, onNew, onRefresh
│   └── 功能: 分身列表展示、刷新、新建入口
│
├── ChatInterface
│   ├── props: persona, chatState, onSend, onClear
│   ├── key={persona.id}  ← 切换分身时 React 重新挂载
│   └── 功能: 消息渲染、SSE 打字机效果、发送/清除
│
└── NewPersonaModal
    ├── props: open, onClose, onCreated
    └── 功能: 填写名称、上传文件、触发蒸馏、进度显示
```

### 4.4 状态管理关键逻辑 (`App.tsx`)

**聊天历史跨分身持久化：**

```typescript
// 每个分身的聊天状态独立存储在 Record 中
const [chatStates, setChatStates] = useState<Record<string, ChatState>>({});

// 切换分身时读取对应状态，不存在则提供空初始值
const getChatState = (id: string): ChatState =>
  chatStates[id] ?? { messages: [], streamingContent: '', isStreaming: false };
```

**并发对话支持：**

分身 A 正在流式接收回复时，用户可以切换到分身 B 正常对话。A 的 `chatStates[A.id]` 继续被异步回调更新，不受 B 影响。两个分身的对话互不阻塞。

**闭包陷阱修复：**

`handleSend` 使用 `setChatStates((s) => { ... })` 的函数式更新模式读取最新 state，而非从闭包读取。确保即使 `useCallback` deps 为空，也能拿到最新的聊天历史。

### 4.5 SSE 流解析 (`api.ts`)

```typescript
export async function* chatStream(personaId: string, messages: ChatMessage[]): AsyncGenerator<string>
```

- 使用 `fetch` 发起 POST，获取 `ReadableStream`
- 按行解析 SSE 协议：`data: {...}\n\n`
- 遇到 `[DONE]` 结束迭代
- 每解析到一个 content chunk 即 yield，驱动上层的打字机效果

### 4.6 Tailwind 样式约定

- 主色调：Purple (`purple-500/600/700`)
- 用户消息气泡：`bg-purple-600 text-white rounded-br-md`
- AI 消息气泡：`bg-gray-100 text-gray-800 rounded-bl-md`
- 思考中指示器：紫色跳动圆点 + "深度思考中..." 文字
- 清除按钮：灰色常态 → 悬停变红

## 5. 外部访问

本系统部署在 ThinkHead BD AILAB 云开发环境（Kubernetes Pod）。

| 组件 | 地址 |
|------|------|
| 公网入口 | `http://cci-proxy.cn-fj-01.thinkheadbd.com:20830/` |
| 内网 Pod IP | `10.119.16.31` |
| LLM API | `http://220.250.27.13:54321/v1` (Qwen3.5-35B-A3B) |

**网络链路：**
```
公网 → cci-proxy.cn-fj-01.thinkheadbd.com:20830 (frp)
     → frps 服务器 (10.123.0.131:20001)
     → frpc (Pod 内 pClient)
     → FastAPI (0.0.0.0:8080)
```

**frp 配置：** `/root/.devmachine/pClient/pClient.conf`
- `webapp` 段将本地 `127.0.0.1:8080` 映射到远端端口 `20830`
- SSH 反向代理段保留 (本地 `2222` → 远端 `20829`)

## 6. LLM 模型说明

| 参数 | 值 |
|------|-----|
| 模型 | Qwen3.5-35B-A3B (MoE 架构) |
| 服务框架 | VLLM (OpenAI 兼容 API) |
| 思考模式 | **启用** (默认，不可关闭) |
| 推理开销 | 每次对话约 99% token 用于 reasoning，最终才产出 content |
| 蒸馏温度 | 0.15 ~ 0.2（逻辑严谨优先） |
| 对话温度 | 0.7（鲜活度优先） |

> 思考模式会极大延长响应时间（数千个 reasoning chunks 后才产生第一条可见内容），前端在等待期显示"深度思考中..."动画。这是功能而非 bug——思考链是模型输出质量的保证。

## 7. 常见问题

### 服务无法访问
```bash
# 检查进程
ps aux | grep "python.*main"
# 检查端口
netstat -tlnp | grep 8080
# 重启
cd /mnt/afs2/skill/backend && python main.py
```

### 聊天无响应
1. 确认 LLM 服务器可达：`curl http://220.250.27.13:54321/v1/models`
2. 检查 persona 是否有 `skill_content`（空分身无法对话）
3. 对话最终一定会返回内容，耐心等待约 30-90 秒

### 蒸馏失败
1. 确认上传了至少一个 PDF 或 TXT 文件
2. 文件名不能包含特殊字符
3. 查看终端日志获取具体错误

### 前端修改不生效
```bash
cd /mnt/afs2/skill/frontend && npm run build
# FastAPI 会自动从 dist/ 读取新构建产物，无需重启
```

### 切换分身后聊天记录丢失
这是旧版本的 bug，当前版本已修复。确保前端已重新构建 (`npm run build`)。

## 8. 开发约定

- **文档风格**：技术术语保留英文原词（API, SSE, UUID, SKILL.md, reasoning），说明性文字用中文
- **代码注释**：仅对非显而易见的逻辑添加简短注释；函数名和变量名自解释
- **后端错误处理**：仅在系统边界（HTTP 请求/外部 API 调用）做校验，内部信任类型系统
- **前端错误处理**：网络错误显示友好提示，API 错误通过 catch 捕获并展示
- **无半成品**：不做 `// TODO` 标记，不引入未完成的抽象层
