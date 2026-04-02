# Telegram Downloader Viewer项目设计文档

## 1. 项目概述

本项目是一个 **Next.js + TypeScript 前端应用**，用于展示通过以下命令导出的 Telegram 消息与附件：

- `chat export --with-content --all --raw`
- `tdl dl -f a.json`

目标是以接近 **Telegram Web** 的消息阅读方式，展示多个 channel 的历史消息，支持文本与多媒体消息浏览，并在超大消息量场景下保持可用性。

---

## 2. 输入数据与目录约定

### 2.1 频道目录结构

频道数据存放在 `channels/` 目录下（可通过环境变量 `CHANNELS_DIR` 配置路径，默认为 `channels`）。每个频道对应一个子目录，命名格式为：

```
{channel_name}[_@{channel_str_id}]
```

其中 `_@{channel_str_id}` 部分是可选的。例如：

```
channels/
  my_channel/
    tdl-export.json
    downloads/
  another_channel_@someid/
    tdl-export.json
    downloads/
```

### 2.2 消息元数据

每个频道目录下包含 `tdl-export.json`，格式如下：

```json
{
  "id": <channel_id>,
  "messages": [
    {
      "id": <msg_id>,
      "type": "message",
      "file": "<filename 或空字符串>",
      "date": 1622056791,
      "text": "<可选，没有文本时不出现该字段>",
      "raw": {
        "Entities": [
          {
            "Offset": <num>,
            "Length": <num>,
            "URL": "<url>"
          }
        ]
      }
    }
  ]
}
```

字段说明：

- `id`: channel ID
- `messages[].id`: 消息 ID
- `messages[].file`: 附件文件名（无附件时为空）
- `messages[].date`: Unix 时间戳（秒）
- `messages[].text`: 文本内容（可选）
- `messages[].raw.Entities`: 文本实体（可选，可能为 `null`）

`Entities` 说明：

- 每个实体可能包含 `Offset`、`Length`、`URL` 字段。
- 字段可能缺失，只有同时具备 `Offset`、`Length`、`URL` 且值合法时，才用于超链接渲染。

### 2.3 附件目录

下载附件命名规则：

- `{channel_id}_{msg_id}_{filename}`

附件目录位于每个频道目录下的 `downloads/` 子目录中。

> **注意：文件名不可靠。** `tdl dl` 在保存文件时可能对原始文件名进行转换（如将空格替换为下划线），导致磁盘上的实际文件名与 `tdl-export.json` 中 `file` 字段记录的原始文件名不一致。因此不应依赖完整文件名来定位附件，而应使用 `{channel_id}_{msg_id}_` 作为唯一前缀在对应频道的 `downloads/` 目录中查找匹配文件。

---

## 3. 需求目标（MVP）

实现多频道消息展示界面，仿照 Telegram Web 阅读体验，支持以下消息形态：

1. 纯文本消息
2. 图像消息
3. 视频消息
4. 音频消息
5. 其他文件消息（仅下载）

并满足：

- 消息总数很大时支持动态滚动加载（无限滚动）
- `tdl-export.json` 可一次性加载到前端内存

### 非目标（本期不做）

- 消息编辑、删除、转发、回复线程等交互
- 登录、鉴权、多账号
- 复杂搜索、过滤、置顶、收藏
- 实时同步与发送消息

---

## 4. 页面与交互设计

## 4.1 布局

采用 Telegram Web 风格的双栏布局：

- 左侧侧边栏：频道列表，可收起
- 右侧主区域：顶部 Header + 消息列表

侧边栏：

- 宽度 300px，可通过关闭按钮收起
- 收起后 Header 出现菜单按钮可重新展开
- 每个频道项显示：头像（频道名首字）、频道名称（主标题）、@channel_str_id（副标题，可选）、数字 channel_id 与消息数
- 选中频道有高亮背景
- 移动端点击频道后自动收起侧边栏，并有背景遮罩

Header：

- 显示当前选中频道名称、消息总数
- 侧边栏收起时显示菜单按钮

主内容区：

- 消息列表（按消息 `id` 升序）
- 消息气泡：左对齐、带时间戳

滚动行为：

- 首屏仅渲染”最新一批”消息
- 用户向上滚动时按批次加载更早消息
- 保持滚动体验平滑，避免一次渲染全部 DOM
- 切换频道时重置滚动位置到底部

## 4.2 消息渲染规则

每条消息按以下顺序渲染：

1. 文本（如 `text` 存在）
2. 附件（如 `file` 非空）
3. 底部右下角信息栏（时间、消息 ID、Raw 按钮）

消息右下角显示以下内容，字体大小与时间一致：

- 时间（由 `date` 格式化）
- 消息 ID（`#msgId`）
- "Raw" 按钮：点击后在新窗口中展示该消息的 `raw` JSON 对象

当同一消息同时有文本与附件时，二者在同一消息卡片中展示。

文本规则：

- 保留换行展示
- 优先使用 `raw.Entities` 中带 `Offset` + `Length` + `URL` 的实体，将 `text` 对应区间渲染为超链接
- 无有效实体时，回退为自动识别 URL（linkify）
- 存在有效实体时，实体区间外的文本仍执行 linkify（且不得覆盖实体区间）

`Entities` 渲染细则：

- 仅处理同时满足以下条件的实体：
    - `Offset` 为数字且 `Offset >= 0`
    - `Length` 为数字且 `Length > 0`
    - `URL` 为非空字符串
    - `Offset + Length <= text.length`
- 不满足条件的实体直接忽略，避免渲染越界或异常。
- 多个实体按 `Offset` 升序处理，实体区间不得重叠；与前一实体重叠的后续实体忽略。
- 先按有效实体区间切分文本并渲染实体链接，再仅对剩余非实体区间做 linkify。

排序与时间规则：

- 消息顺序按 `id` 排序（`id` 越大越新）
- `date` 仅用于时间信息展示，不参与排序

## 4.3 媒体类型识别

基于附件扩展名判断类型：

- 图像：`jpg`, `jpeg`, `png`, `gif`, `webp`, `bmp`
- 视频：`mp4`, `webm`, `mov`, `mkv`
- 音频：`mp3`, `m4a`, `aac`, `wav`, `ogg`, `flac`
- 其他：以上之外均归类为文件

渲染方式：

- 图像：`<img>` 预览（限制最大宽高，点击后在 modal 蒙层中放大预览）
    - 放大交互使用 `react-medium-image-zoom`
    - 支持点击背景关闭与按 `Esc` 关闭
- 视频：`<video controls>`（支持在线打开/播放，并可拖动进度条定位）
- 音频：`<audio controls>`（支持在线打开/播放，并可拖动进度条定位）
    - 音频消息气泡宽度策略与普通文字消息一致（遵循同一 `max-width` 规则）
    - 音频播放器在气泡内使用 `width: 100%`，避免浏览器默认控件宽度导致可拖动区域过窄
- 其他文件：仅提供下载按钮/链接（不做在线打开）

媒体路由要求：

- 附件下载路由需支持 HTTP `Range` 请求（返回 `206 Partial Content`）
- 响应头需包含 `Accept-Ranges: bytes` 与正确的 `Content-Range`
- 无 `Range` 请求时也应返回可流式读取内容，避免一次性整文件读入内存

---

## 5. 技术方案（Next.js）

## 5.1 技术栈

- Next.js（App Router）
- TypeScript
- pnpm（依赖与脚本管理）
- Tailwind CSS

## 5.2 数据读取策略

服务端启动时扫描 `CHANNELS_DIR`（环境变量，默认 `channels`）下的所有子目录，读取每个子目录的 `tdl-export.json`，将全部频道数据传递给客户端。

客户端：

- 一次性接收所有频道数据
- 根据当前选中频道，预处理该频道消息，生成可渲染结构
- 初始仅渲染最新一批消息，向上滚动时继续加载更早批次
- 附件 URL 根据目录与命名规则拼接

### URL 生成规则

对于有附件的消息：

- 前端生成的访问路径：`/{attachmentsBasePath}/{channelDirName}/{channel_id}_{msg_id}`
- 后端路由收到请求后，在 `{CHANNELS_DIR}/{channelDirName}/downloads/` 目录中以 `{channel_id}_{msg_id}_` 为前缀查找匹配的文件并返回

其中 `attachmentsBasePath` 固定为 `downloads`，`channelDirName` 为频道目录名（URL 编码）。

> 由于 `tdl dl` 保存的文件名可能与原始文件名不同（见 2.3 节），URL 中不包含文件名部分，仅通过前缀匹配来定位文件，确保无论文件名如何变化都能正确加载附件。

## 5.3 建议目录结构

```text
app/
  page.tsx                # 主页面（扫描频道目录）
  client-page.tsx         # 客户端多频道切换、消息加载与无限滚动
  globals.css
  components/
    message-bubble.tsx    # 消息气泡组件
    sidebar.tsx           # 频道侧边栏组件
  downloads/
    [...path]/
      route.ts            # 附件服务路由（支持 Range）
lib/
  tdl.ts                  # 类型定义、消息预处理、媒体类型判断
channels/                 # 频道数据目录（可通过 CHANNELS_DIR 环境变量配置）
  {channel_name}[_@{channel_str_id}]/
    tdl-export.json
    downloads/
```

---

## 6. 数据模型设计

```ts
type ExportMessage = {
    id: number;
    type: "message";
    file?: string;
    date: number;
    text?: string;
    raw?: {
        Entities?: Array<{
            Offset?: number;
            Length?: number;
            URL?: string;
        }> | null;
    };
};

type ExportData = {
    id: number;
    messages: ExportMessage[];
};

type ChannelMeta = {
    dirName: string; // 完整目录名
    channelName: string; // 从目录名解析的频道名
    channelStrId?: string; // 从目录名解析的 @id（可选）
    channelId: number; // 来自 tdl-export.json 的数字 ID
    messageCount: number;
};

type ChannelData = ChannelMeta & {
    data: ExportData;
};

type MediaKind = "image" | "video" | "audio" | "file" | "none";

type ViewMessage = {
    channelId: number;
    msgId: number;
    date: number;
    timeText: string;
    text?: string;
    originalFileName?: string;
    storageFileName?: string;
    fileUrl?: string;
    mediaKind: MediaKind;
    downloadable: boolean;
};
```

---

## 7. 关键实现点

1. 容错解析：处理 `text` 缺失、`file` 为空、异常扩展名。
2. 稳定排序：按 `id` 升序。
3. 上拉加载：基于 `IntersectionObserver` 或滚动阈值，向上滚动分批加载更早消息。
4. 批次策略：例如首屏最新 50 条、每次向上追加更早 50 条（可配置）。
5. 文本处理：保留换行；优先按 `raw.Entities`（`Offset`/`Length`/`URL`）渲染超链接，实体区间不允许重叠；无效或重叠实体忽略，并对非实体区间执行 linkify。
6. 可读性优先：消息卡片风格统一、间距接近 Telegram Web。
7. 样式实现使用 Tailwind。
8. 下载路由支持 `Range` 分段读取与流式返回，保证音视频可 seek（拖动定位）。

---

## 8. 验收标准

满足以下条件即视为本期完成：

- 能扫描 `channels/` 目录并加载所有频道数据
- 侧边栏正确显示所有频道（名称、@id、数字 ID、消息数）
- 点击侧边栏频道可切换消息区域
- 侧边栏可收起和展开
- 切换频道时滚动位置重置到底部
- 能读取各频道的 `tdl-export.json` 并正确展示频道消息
- 支持大消息量下的动态滚动加载（无限滚动）
- 消息顺序按 `id` 正确排序
- 加载方向为“初始最新一批 + 向上加载更早消息”
- 文本消息显示正常
- 带有效 `raw.Entities` 的文本可按 `Offset`/`Length` 精确渲染链接并点击打开
- 多个 `raw.Entities` 同时存在时，重叠区间不会重复渲染链接
- 存在有效 `raw.Entities` 时，非实体文本中的 URL 仍可被 linkify 并点击打开
- 无有效 `raw.Entities` 时，文本中的 URL 仍可自动识别并点击打开
- 图像可预览，视频/音频可在线打开与播放
- 图像支持点击后 modal 放大预览，并可通过点击背景或 `Esc` 关闭
- 视频/音频在浏览器中可拖动进度条定位（seek）
- 音频消息在视觉宽度上与普通文字消息气泡一致，不出现明显更窄的播放器
- 其他附件仅提供下载
- `date` 时间显示正确（仅作为展示信息）
- 消息右下角显示消息 ID，字体大小与时间一致
- 消息右下角显示 "Raw" 按钮，点击后在新界面展示该消息的 `raw` JSON 对象
- 页面风格接近 Telegram Web 的阅读体验（简化版）

---

## 10. 运行边界

- 当前版本定位为本地离线浏览工具。
- 暂不考虑公网部署后的附件权限控制、鉴权与路径映射问题。

---

## 9. 后续可选迭代

- 时间分组（按天分隔）
- 媒体画廊视图
- 文本搜索
- 大数据量虚拟列表
- 深色/浅色主题切换
