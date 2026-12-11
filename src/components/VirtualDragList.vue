<script setup lang="ts">
import {
    ref,
    shallowRef,
    computed
} from 'vue'
import type { ComponentPublicInstance } from 'vue'

import { useVirtualizer } from '@tanstack/vue-virtual'

import type { ListItem } from '../types'

import { generateMockData } from '../utils/mockData'

import { useVirtualDrag } from '../composables/useVirtualDrag'

import DragPreview from './DragPreview.vue'

// ==============================
// 1. 数据初始化
// ==============================

// 使用 shallowRef，避免 Vue 对 10 万条对象进行深层响应式代理
const items = shallowRef<ListItem[]>(
    generateMockData(100000)
)

const scrollElement = ref<HTMLElement | null>(null)

// ==============================
// 2. 虚拟滚动
// ==============================

const virtualizer = useVirtualizer(
    computed(() => ({
        count: items.value.length, // 总数据量

        getScrollElement: () => scrollElement.value, // 滚动容器

        estimateSize: () => 150, // 节点预估高度

        overscan: 10, // 可视区域之外额外渲染多少节点

        getItemKey: (index: number) => {
            return items.value[index]?.id ?? index
        }
    }))
)

const virtualItems = computed(() => {
    return virtualizer.value.getVirtualItems()
})

const totalSize = computed(() => {
    return virtualizer.value.getTotalSize()
})

function measureVirtualElement(
    node: Element | ComponentPublicInstance | null
) {
    virtualizer.value.measureElement(
        node instanceof Element ? node : null
    )
}

// ==============================
// 3. 拖拽引擎
// ==============================

const drag = useVirtualDrag({
    items,

    scrollElement,

    getMeasurements: () => {
        return virtualizer.value.getVirtualItems()
    },

    getTotalSize: () => {
        return virtualizer.value.getTotalSize()
    }
})

// ==============================
// 4. 拖拽开始
// ==============================

function handlePointerDown(
    event: PointerEvent,
    index: number
) {
    const handle = event.currentTarget as HTMLElement

    const card = handle.closest(
        '.list-card'
    ) as HTMLElement | null

    if (!card) return

    drag.startDrag(event, index, card)
}

// ==============================
// 5. 统计信息
// ==============================

const renderedCount = computed(() => {
    return virtualItems.value.length
})

const totalCount = computed(() => {
    return items.value.length
})

// ==============================
// 6. 数据操作
// ==============================

function appendData() {
    const start = items.value.length

    const newItems = generateMockData(1000).map(
        (item, index) => ({
            ...item,
            id: `item-${start + index}`
        })
    )

    items.value = [
        ...items.value,
        ...newItems
    ]
}

function resetData() {
    items.value = generateMockData(100000)

    // 清除虚拟器旧的尺寸缓存
    virtualizer.value.measure()
}

</script>

<template>
    <div class="demo">

        <!-- 顶部信息 -->
        <header class="toolbar">

            <div>
                <h2>Virtual Drag List</h2>

                <p>
                    100,000+ 动态高度节点虚拟滚动与拖拽 Demo
                </p>
            </div>

            <div class="toolbar-actions">

                <button @click="appendData">
                    新增 1000 条
                </button>

                <button @click="resetData">
                    重置数据
                </button>

            </div>

        </header>

        <!-- 性能信息 -->
        <div class="statistics">

            <div>
                <span>总数据量</span>
                <strong>{{ totalCount.toLocaleString() }}</strong>
            </div>

            <div>
                <span>当前 DOM 节点</span>
                <strong>{{ renderedCount }}</strong>
            </div>

            <div>
                <span>拖拽状态</span>
                <strong>
                    {{ drag.isDragging.value ? 'Dragging' : 'Idle' }}
                </strong>
            </div>

            <div>
                <span>目标索引</span>
                <strong>{{ drag.targetIndex.value }}</strong>
            </div>

        </div>

        <!-- 滚动容器 -->
        <div ref="scrollElement" class="scroll-container">

            <!-- 虚拟内容容器 -->
            <div class="virtual-content" :style="{
                height: `${totalSize}px`
            }">

                <!-- 拖拽占位线 -->
                <div v-if="drag.isDragging.value" class="drop-indicator" :style="{
                    transform: `translate3d(0, ${drag.dropLineY.value}px, 0)`
                }" />

                <!-- 虚拟节点 -->
                <div v-for="virtualRow in virtualItems" :key="String(virtualRow.key)" :data-index="virtualRow.index"
                    :ref="measureVirtualElement" class="virtual-item" :class="{
                        'is-dragging-source':
                            drag.sourceIndex.value === virtualRow.index
                    }" :style="{
            transform: `translate3d(0, ${virtualRow.start}px, 0)`
        }">

                    <div class="list-card" :style="{
                        background: items[virtualRow.index]?.color
                    }">

                        <div class="card-header">

                            <div class="card-title">
                                <strong>
                                    {{ items[virtualRow.index]?.title }}
                                </strong>

                                <span>
                                    ID: {{ items[virtualRow.index]?.id }}
                                </span>
                            </div>

                            <!-- 拖拽手柄 -->
                            <button class="drag-handle" type="button" aria-label="拖拽排序" @pointerdown="
                                handlePointerDown(
                                    $event,
                                    virtualRow.index
                                )
                                ">
                                <span>⠿</span>
                            </button>

                        </div>

                        <p class="description">
                            {{ items[virtualRow.index]?.description }}
                        </p>

                        <div class="content">
                            {{ items[virtualRow.index]?.content }}
                        </div>

                        <div class="card-footer">
                            <span>
                                原始索引：{{ virtualRow.index }}
                            </span>

                            <span>
                                动态高度节点
                            </span>
                        </div>

                    </div>

                </div>

            </div>

        </div>

        <!-- 独立拖拽镜像 -->
        <DragPreview :item="drag.activeItem.value" :visible="drag.isDragging.value" :width="drag.previewWidth.value"
            :height="drag.previewHeight.value" :transform="drag.previewTransform.value" />

    </div>
</template>

<style scoped>
.demo {
    width: 100%;
    height: 100vh;

    display: flex;
    flex-direction: column;

    background: #f5f6f8;
    color: #222;
}

.toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;

    padding: 20px 24px;

    background: white;
    border-bottom: 1px solid #eee;
}

.toolbar h2 {
    margin: 0;
    font-size: 20px;
}

.toolbar p {
    margin: 6px 0 0;
    color: #888;
    font-size: 13px;
}

.toolbar-actions {
    display: flex;
    gap: 10px;
}

.toolbar-actions button {
    padding: 9px 16px;

    border: 1px solid #ddd;
    border-radius: 7px;

    background: white;
    cursor: pointer;
}

.statistics {
    display: flex;
    gap: 30px;

    padding: 14px 24px;

    background: white;
    border-bottom: 1px solid #eee;
}

.statistics div {
    display: flex;
    flex-direction: column;
    gap: 5px;
}

.statistics span {
    color: #888;
    font-size: 12px;
}

.statistics strong {
    font-size: 16px;
}

/* 滚动容器 */

.scroll-container {
    flex: 1;
    min-height: 0;

    overflow-y: auto;
    overflow-x: hidden;

    position: relative;

    padding: 16px;
    box-sizing: border-box;

    overscroll-behavior: contain;
}

.virtual-content {
    position: relative;
    width: 100%;
}

/* 虚拟节点 */

.virtual-item {
    position: absolute;

    top: 0;
    left: 0;

    width: 100%;

    padding-bottom: 12px;
    box-sizing: border-box;
}

.list-card {
    padding: 18px;

    border-radius: 10px;

    border: 1px solid rgba(0, 0, 0, .05);

    box-sizing: border-box;
}

.card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.card-title {
    display: flex;
    flex-direction: column;
    gap: 5px;
}

.card-title strong {
    font-size: 15px;
}

.card-title span {
    font-size: 11px;
    color: #777;
}

.description {
    font-size: 13px;
    color: #555;
}

.content {
    font-size: 13px;
    line-height: 1.8;

    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.card-footer {
    display: flex;
    justify-content: space-between;

    margin-top: 15px;

    color: #888;
    font-size: 11px;
}

/* 拖拽手柄 */

.drag-handle {
    width: 36px;
    height: 36px;

    border: none;
    border-radius: 6px;

    background: rgba(255, 255, 255, .7);

    cursor: grab;

    font-size: 24px;
    color: #555;

    touch-action: none;
    user-select: none;
}

.drag-handle:active {
    cursor: grabbing;
}

/* 原始节点 */

.is-dragging-source {
    opacity: .3;
}

/* 拖拽占位线 */

.drop-indicator {
    position: absolute;

    left: 0;
    right: 0;

    top: 0;

    height: 3px;

    background: #2563eb;

    border-radius: 3px;

    z-index: 10;

    pointer-events: none;
}
</style>