# Virtual Drag List

基于 Vue 3 + TypeScript + TanStack Virtual 实现的百万级动态高度虚拟列表拖拽 Demo。

项目主要用于探索大数据量场景下的虚拟滚动、动态高度测量、拖拽目标定位和高性能拖拽交互。

## 一、项目介绍

普通列表拖拽通常通过修改数组顺序、移动 DOM 节点等方式实现。

但当列表数据达到几十万甚至百万级，并且列表项高度不固定时，传统实现会面临以下问题：

- 大量 DOM 节点造成浏览器渲染压力。
- 动态高度导致列表位置计算复杂。
- 拖拽节点离开可视区域后可能被虚拟滚动回收。
- 高频拖拽事件可能造成大量重复计算。
- 拖拽过程中频繁修改原始数组会引发不必要的响应式更新。

本项目采用虚拟滚动与拖拽控制器分离的设计，将渲染、位置计算和拖拽交互拆分为独立模块。

### 核心功能

- 支持 100000+ 条模拟数据。
- 支持动态高度列表项。
- 基于虚拟滚动减少实际 DOM 数量。
- 支持列表项拖拽。
- 使用独立 Drag Layer 展示拖拽镜像。
- 使用 requestAnimationFrame 合并高频拖拽更新。
- 使用二分查找定位拖拽目标。
- 支持拖拽过程中的边缘自动滚动。
- 拖拽结束后统一提交数据排序。

## 二、技术栈

| 技术 | 用途 |
|---|---|
| Vue 3 | 组件与响应式状态管理 |
| TypeScript | 类型约束 |
| @tanstack/vue-virtual | 虚拟滚动与动态高度测量 |
| Pointer Events | 鼠标、触摸和触控笔事件处理 |
| requestAnimationFrame | 高频事件更新合并 |
| Fenwick Tree | 动态高度前缀和计算（独立算法模块） |

## 三、项目目录

```text
src/
├── components/
│   ├── DragPreview.vue
│   └── VirtualDragList.vue
│
├── composables/
│   └── useVirtualDrag.ts
│
├── types/
│   └── index.ts
│
├── utils/
│   ├── FenwickTree.ts
│   └── mockData.ts
│
├── App.vue
└── main.ts
```

### 模块职责

| 文件 | 职责 |
|---|---|
| `VirtualDragList.vue` | 虚拟列表渲染、虚拟器初始化、拖拽逻辑接入 |
| `DragPreview.vue` | 使用 Teleport 渲染独立拖拽镜像 |
| `useVirtualDrag.ts` | 拖拽状态管理、目标位置计算、自动滚动 |
| `types/index.ts` | 定义列表数据、测量信息和拖拽状态类型 |
| `FenwickTree.ts` | 树状数组实现，用于动态高度的高效前缀和计算 |
| `mockData.ts` | 生成不同高度的模拟列表数据 |
| `App.vue` | Demo 入口组件 |

## 四、安装与运行

### 4.1 环境要求

- Node.js 18+
- Vue 3
- TypeScript
- Vite

### 4.2 安装依赖

```bash
pnpm add vue @tanstack/vue-virtual
```

如果使用 Vite 创建项目：

```bash
pnpm create vite virtual-drag-list --template vue-ts

cd virtual-drag-list

pnpm install

pnpm add @tanstack/vue-virtual
```

### 4.3 启动项目

```bash
pnpm dev
```

## 五、核心实现原理

整个项目分为三个核心部分：

1. 虚拟滚动与动态高度管理。
2. 独立拖拽控制器。
3. 拖拽预览与目标位置管理。

### 5.1 虚拟滚动

使用 `@tanstack/vue-virtual` 管理虚拟列表。

```ts
import { useVirtualizer } from '@tanstack/vue-virtual'

const virtualizer = useVirtualizer(
  computed(() => ({
    count: items.value.length,

    getScrollElement: () => scrollElement.value,

    estimateSize: () => 120,

    overscan: 10,

    getItemKey: (index) => items.value[index].id,
  }))
)
```

主要配置：

| 配置 | 作用 |
|---|---|
| `count` | 列表数据总量 |
| `getScrollElement` | 获取滚动容器 |
| `estimateSize` | 初始高度估算 |
| `overscan` | 可视区域上下额外渲染的节点数量 |
| `getItemKey` | 使用业务 ID 保证节点身份稳定 |

虚拟器负责计算当前需要渲染的节点：

```ts
const virtualItems = computed(() => {
  return virtualizer.value.getVirtualItems()
})
```

通过 `measureElement` 测量真实 DOM 高度：

```vue
<div
  v-for="virtualRow in virtualItems"
  :key="virtualRow.key"
  :data-index="virtualRow.index"
  :ref="(el) => el && virtualizer.measureElement(el)"
>
  {{ items[virtualRow.index].title }}
</div>
```

**为什么使用虚拟滚动？**

百万条数据不意味着需要创建百万个 DOM 节点。

虚拟滚动只渲染当前可视区域附近的节点，数据量与实际 DOM 数量解耦，从而降低浏览器渲染和内存压力。

### 5.2 动态高度管理

固定高度列表可以通过索引直接计算节点位置：

```ts
const start = index * itemHeight
```

但动态高度列表必须累加前面所有节点的高度：

```ts
const start = heights
  .slice(0, index)
  .reduce((sum, height) => sum + height, 0)
```

当数据量达到百万级时，频繁遍历计算会产生较大开销。

因此可以使用 Fenwick Tree（树状数组）优化高度计算。

核心操作：

| 操作 | 时间复杂度 |
|---|---|
| 单点高度更新 | O(log N) |
| 前缀和查询 | O(log N) |
| 根据累计高度查找索引 | O(log N) |

例如：

```text
节点高度：

[100, 150, 200, 120, 180]

前缀和：

[100, 250, 450, 570, 750]
```

查询第 4 个节点的起始位置：

```text
100 + 150 + 200 = 450px
```

**注意：**

当前 Demo 使用 TanStack Virtual 管理虚拟列表的尺寸和位置，`FenwickTree.ts` 是独立的数据结构示例，并没有同时接管 TanStack Virtual 的高度管理。

如果后续改为完全自研虚拟滚动引擎，可以将 Fenwick Tree 接入高度计算流程。不要让两套系统重复维护同一份高度数据。

### 5.3 独立 Drag Layer

拖拽过程中，不直接移动原始列表 DOM，而是创建独立的拖拽镜像。

使用 Vue Teleport 将镜像挂载到 body：

```vue
<Teleport to="body">
  <div
    v-if="dragState.active"
    class="drag-preview"
  >
    {{ dragState.item.title }}
  </div>
</Teleport>
```

拖拽镜像使用固定定位：

```css
.drag-preview {
  position: fixed;
  pointer-events: none;
  z-index: 9999;
}
```

原始列表节点继续保留在原位置：

```css
.drag-source {
  opacity: 0.3;
}
```

这样可以避免拖拽镜像依赖虚拟列表中的原始 DOM 生命周期。

**核心思想：**

- 原始节点负责维持列表布局。
- Drag Layer 负责展示跟随鼠标移动的镜像。
- 两者相互独立，不直接影响彼此的位置计算。

### 5.4 Pointer Events

使用 Pointer Events 统一处理鼠标和触摸输入。

```ts
window.addEventListener('pointermove', onPointerMove)

window.addEventListener('pointerup', onPointerUp)

window.addEventListener('pointercancel', onPointerCancel)
```

拖拽过程主要分为：

```text
pointerdown
    |
    v
记录起始位置
    |
    v
判断是否超过激活距离
    |
    v
进入拖拽状态
    |
    v
pointermove
    |
    v
更新镜像位置
    |
    v
计算目标位置
    |
    v
pointerup
    |
    v
提交排序
```

为了避免普通点击被误判为拖拽，可以设置激活距离：

```ts
const DRAG_THRESHOLD = 5
```

只有指针移动距离超过阈值，才进入正式拖拽状态。

### 5.5 requestAnimationFrame

`pointermove` 可能在一帧内触发多次。

如果每次事件都执行目标位置计算和自动滚动逻辑，就会产生大量重复计算。

因此使用 `requestAnimationFrame` 合并更新：

```ts
let rafId = 0

let latestX = 0
let latestY = 0

function onPointerMove(event: PointerEvent) {
  latestX = event.clientX
  latestY = event.clientY

  if (rafId) return

  rafId = requestAnimationFrame(() => {
    rafId = 0

    updateDragPreview(latestX, latestY)

    updateDropTarget(latestY)

    updateAutoScroll(latestY)
  })
}
```

它的作用是：

- 保存最新的指针坐标。
- 合并一帧内的多次事件。
- 在浏览器下一次绘制前统一执行更新。

需要注意，`requestAnimationFrame` 只能减少重复执行次数，并不能替代算法优化。

### 5.6 二分查找目标位置

拖拽时，需要根据指针 Y 坐标计算目标索引。

普通遍历的时间复杂度是 O(N)，对于百万级列表不合适。

由于列表节点的起始位置和中点位置具有递增特性，可以使用二分查找：

```ts
function findTargetIndex(
  y: number,
  measurements: Measurement[]
) {
  let left = 0
  let right = measurements.length

  while (left < right) {
    const mid = Math.floor((left + right) / 2)

    const item = measurements[mid]

    const middle = item.start + item.size / 2

    if (y < middle) {
      right = mid
    } else {
      left = mid + 1
    }
  }

  return left
}
```

时间复杂度：

```text
普通遍历：O(N)

二分查找：O(log N)
```

**重要限制：**

二分查找必须使用覆盖完整列表的有序测量信息。

TanStack Virtual 的 `getVirtualItems()` 只返回当前虚拟渲染范围，不能直接用它完成跨越整个百万级列表的目标索引定位。

当前拖拽模块通过 `getMeasurements()` 接收测量信息。接入时需要确认所用 TanStack Virtual 版本提供对应的实例方法，并确保返回的是完整、有序的测量数据。

### 5.7 自动滚动

当指针进入滚动容器的顶部或底部边缘区域时，触发自动滚动。

```ts
const EDGE_SIZE = 60
const MAX_SPEED = 20
```

滚动速度根据指针距离边缘的距离动态计算。

```ts
function calculateScrollSpeed(
  pointerY: number,
  rect: DOMRect
) {
  const topDistance = pointerY - rect.top

  const bottomDistance = rect.bottom - pointerY

  if (topDistance < EDGE_SIZE) {
    return -MAX_SPEED *
      (1 - topDistance / EDGE_SIZE)
  }

  if (bottomDistance < EDGE_SIZE) {
    return MAX_SPEED *
      (1 - bottomDistance / EDGE_SIZE)
  }

  return 0
}
```

实际工程建议结合 `deltaTime` 计算滚动距离，保证不同屏幕刷新率下的滚动速度一致。

自动滚动后需要重新计算目标位置，因为列表内容坐标已经发生变化。

### 5.8 拖拽结束后统一提交排序

拖拽过程中不应该频繁修改原始数组。

只维护以下状态：

```ts
interface DragState {
  active: boolean
  sourceIndex: number
  targetIndex: number
}
```

当用户释放指针时，再执行一次排序：

```ts
function reorder<T>(
  list: T[],
  from: number,
  to: number
) {
  if (from === to) return list

  const next = list.slice()

  const [item] = next.splice(from, 1)

  next.splice(to, 0, item)

  return next
}
```

这里的 `to` 表示移除源节点之后的插入索引。

如果目标计算返回的是原始列表中的节点索引或插入边界，则需要根据具体语义进行转换。

排序后还需要检查虚拟列表的尺寸缓存是否正确关联到新的数据顺序，必要时刷新测量信息。

## 六、useVirtualDrag 的依赖注入设计

`useVirtualDrag.ts` 不直接依赖 TanStack Virtual，而是通过参数接收虚拟列表提供的数据。

```ts
interface DragOptions {
  items: {
    value: ListItem[]
  }

  scrollElement: {
    value: HTMLElement | null
  }

  getMeasurements: () => Measurement[]

  getTotalSize: () => number
}
```

在 `VirtualDragList.vue` 中创建虚拟器：

```ts
const virtualizer = useVirtualizer(
  computed(() => ({
    count: items.value.length,
    getScrollElement: () => scrollElement.value,
    estimateSize: () => 120,
    overscan: 10,
    getItemKey: (index) => items.value[index].id,
  }))
)
```

然后将虚拟器能力传入拖拽模块：

```ts
const drag = useVirtualDrag({
  items,
  scrollElement,

  getMeasurements: () => {
    return virtualizer.value.getMeasurements()
  },

  getTotalSize: () => {
    return virtualizer.value.getTotalSize()
  },
})
```

### 为什么采用这种设计？

因为拖拽逻辑不应该直接依赖某个虚拟滚动库。

通过函数参数注入，拖拽模块只需要知道：

| 方法 | 用途 |
|---|---|
| `getMeasurements()` | 获取列表节点的位置和高度信息 |
| `getTotalSize()` | 获取虚拟列表总高度 |

至于这些数据来自 TanStack Virtual，还是来自自研虚拟列表引擎，拖拽模块不需要关心。

这种方式属于依赖注入（Dependency Injection），能够降低模块之间的耦合。

## 七、性能优化策略

| 优化点 | 实现方式 | 预期收益 |
|---|---|---|
| DOM 数量控制 | 虚拟滚动 | 避免创建大量 DOM |
| 动态高度计算 | Fenwick Tree 或虚拟器内部测量机制 | 降低位置计算成本 |
| 拖拽镜像 | Teleport + position: fixed | 与原始列表布局解耦 |
| 高频事件 | requestAnimationFrame | 减少重复计算 |
| 目标位置查找 | 二分查找 | 降低查找复杂度 |
| 数据排序 | 拖拽结束后统一提交 | 减少响应式更新 |
| 大规模数据响应式 | shallowRef | 减少深层代理开销 |
| 节点身份维护 | 稳定业务 ID | 避免排序后节点身份错乱 |

## 八、测试建议

建议逐步增加数据量进行测试：

| 数据量 | 测试目的 |
|---|---|
| 1,000 | 验证基本拖拽逻辑 |
| 10,000 | 验证虚拟滚动和动态高度 |
| 100,000 | 验证目标查找和自动滚动 |
| 500,000 | 观察内存及滚动性能 |
| 1,000,000 | 验证大数据量下的整体表现 |

重点观察：

1. 页面初始化耗时。
2. 实际 DOM 节点数量。
3. 页面内存占用。
4. 滚动过程是否出现明显卡顿。
5. 拖拽镜像是否稳定跟随指针。
6. 跨越较大距离拖拽是否能够正确定位。
7. 自动滚动时目标位置是否同步更新。
8. 排序结束后节点高度和滚动位置是否正确。

可以使用 Chrome DevTools：

- Performance：观察主线程任务、帧耗时和 Layout。
- Memory：观察堆内存和内存增长。
- Elements：检查实际 DOM 数量。
- Rendering：开启 Paint Flashing 观察重绘范围。

## 九、当前 Demo 的实现边界

本项目是高性能动态列表拖拽的技术验证 Demo，不等同于已经完成生产级验证的拖拽组件。

正式应用前还需要补齐或验证以下内容：

- 完整的拖拽占位节点及布局反馈。
- 跨越整个数据集的目标索引计算。
- 拖拽过程中数据源外部更新的冲突处理。
- 排序后虚拟滚动测量缓存的刷新。
- Pointer Capture、pointercancel 和窗口失焦处理。
- Escape 取消拖拽。
- 自动滚动的帧时间控制。
- 大规模数组排序及数据内存优化。
- 超长列表的滚动高度和浏览器布局边界。

特别注意：浏览器对超大 CSS 尺寸存在实现相关的限制。百万条数据即使使用虚拟滚动，也需要验证总滚动高度是否超出目标浏览器的可用布局范围。必要时需要采用分段滚动或逻辑滚动偏移方案。

## 十、总结

百万级动态高度列表拖拽的核心，不是单纯优化拖拽事件，而是将数据、DOM、布局和交互拆分。

整体设计原则：

1. **数据与 DOM 分离：** 使用虚拟滚动控制实际渲染节点数量。
2. **高度与位置高效管理：** 使用成熟虚拟器或 Fenwick Tree 维护动态高度。
3. **拖拽预览与原始节点分离：** 使用独立 Drag Layer。
4. **高频交互与数据更新分离：** 使用 requestAnimationFrame 合并更新，拖拽结束后再提交排序。
5. **全量数据与可视数据区分：** 目标索引计算不能局限于当前渲染窗口。

最终目标是让拖拽交互只更新必要的局部状态，而不是每次指针移动都重新处理整个百万级列表。