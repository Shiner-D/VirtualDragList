import {
  ref,
  shallowRef,
  onUnmounted
} from 'vue'

import type { ListItem } from '../types'

interface Measurement {
  index: number
  start: number
  size: number
  end: number
}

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

export function useVirtualDrag(options: DragOptions) {
  const isDragging = ref(false)

  const activeItem = shallowRef<ListItem | null>(null)

  const sourceIndex = ref(-1)

  // 在原始列表中的插入位置
  const targetIndex = ref(-1)

  const previewWidth = ref(0)
  const previewHeight = ref(0)

  const previewTransform = ref('translate3d(0,0,0)')

  const dropLineY = ref(0)

  let pointerX = 0
  let pointerY = 0

  let offsetX = 0
  let offsetY = 0

  let rafId = 0

  let pointerId = -1

  const EDGE_SIZE = 80
  const MAX_SCROLL_SPEED = 18

  // 二分查找：根据鼠标所在位置计算目标索引
  function findTargetIndex(
    offset: number,
    measurements: Measurement[]
  ): number {
    let left = 0
    let right = measurements.length

    while (left < right) {
      const mid = (left + right) >> 1

      const item = measurements[mid]!

      const middle =
        item.start + item.size / 2

      if (middle < offset) {
        left = mid + 1
      } else {
        right = mid
      }
    }

    return left
  }

  // 更新拖拽镜像位置
  function updatePreview() {
    previewTransform.value =
      `translate3d(
        ${pointerX - offsetX}px,
        ${pointerY - offsetY}px,
        0
      )`
  }

  // 计算目标节点
  function updateTarget() {
    const container = options.scrollElement.value

    if (!container) return

    const rect = container.getBoundingClientRect()

    const measurements = options.getMeasurements()

    const contentY =
      container.scrollTop +
      pointerY -
      rect.top

    const index = findTargetIndex(
      contentY,
      measurements
    )

    if (targetIndex.value !== index) {
      targetIndex.value = index
    }

    dropLineY.value =
      index >= measurements.length
        ? options.getTotalSize()
        : measurements[index]?.start ?? 0
  }

  // 根据鼠标位置自动滚动
  function autoScroll() {
    const container = options.scrollElement.value

    if (!container) return

    const rect = container.getBoundingClientRect()

    if (
      pointerY < rect.top + EDGE_SIZE &&
      container.scrollTop > 0
    ) {
      const distance =
        rect.top + EDGE_SIZE - pointerY

      const speed = Math.min(
        MAX_SCROLL_SPEED,
        Math.max(1, distance / 4)
      )

      container.scrollTop -= speed
    }

    else if (
      pointerY > rect.bottom - EDGE_SIZE &&
      container.scrollTop <
        container.scrollHeight - container.clientHeight
    ) {
      const distance =
        pointerY - (rect.bottom - EDGE_SIZE)

      const speed = Math.min(
        MAX_SCROLL_SPEED,
        Math.max(1, distance / 4)
      )

      container.scrollTop += speed
    }
  }

  // 每帧最多执行一次
  function frame() {
    if (!isDragging.value) return

    autoScroll()

    updatePreview()

    updateTarget()

    rafId = requestAnimationFrame(frame)
  }

  function startDrag(
    event: PointerEvent,
    index: number,
    element: HTMLElement
  ) {
    if (event.button !== 0) return

    const item = options.items.value[index]

    if (!item) return

    event.preventDefault()

    const rect = element.getBoundingClientRect()

    pointerId = event.pointerId

    sourceIndex.value = index

    targetIndex.value = index

    activeItem.value = item

    pointerX = event.clientX
    pointerY = event.clientY

    offsetX = event.clientX - rect.left
    offsetY = event.clientY - rect.top

    previewWidth.value = rect.width
    previewHeight.value = rect.height

    isDragging.value = true

    window.addEventListener(
      'pointermove',
      onPointerMove,
      { passive: true }
    )

    window.addEventListener(
      'pointerup',
      onPointerUp
    )

    window.addEventListener(
      'pointercancel',
      onPointerCancel
    )

    if (!rafId) {
      rafId = requestAnimationFrame(frame)
    }
  }

  function onPointerMove(event: PointerEvent) {
    if (
      !isDragging.value ||
      event.pointerId !== pointerId
    ) return

    pointerX = event.clientX
    pointerY = event.clientY
  }

  function onPointerUp(event: PointerEvent) {
    if (event.pointerId !== pointerId) return

    finishDrag(true)
  }

  function onPointerCancel(event: PointerEvent) {
    if (event.pointerId !== pointerId) return

    finishDrag(false)
  }

  // 执行最终排序
  function finishDrag(commit: boolean) {
    if (!isDragging.value) return

    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }

    window.removeEventListener(
      'pointermove',
      onPointerMove
    )

    window.removeEventListener(
      'pointerup',
      onPointerUp
    )

    window.removeEventListener(
      'pointercancel',
      onPointerCancel
    )

    const from = sourceIndex.value
    const to = targetIndex.value

    if (
      commit &&
      from >= 0 &&
      to >= 0 &&
      from !== to
    ) {
      const next = options.items.value.slice()

      const [moved] = next.splice(from, 1)

      if (moved === undefined) {
        return
      }

      // 目标索引是原始数组中的插入位置。
      // 删除源节点后，如果向后移动，索引需要减一。
      const insertIndex =
        to > from ? to - 1 : to

      next.splice(insertIndex, 0, moved)

      options.items.value = next
    }

    isDragging.value = false

    activeItem.value = null

    sourceIndex.value = -1

    targetIndex.value = -1

    pointerId = -1
  }

  onUnmounted(() => {
    if (rafId) {
      cancelAnimationFrame(rafId)
    }

    window.removeEventListener(
      'pointermove',
      onPointerMove
    )

    window.removeEventListener(
      'pointerup',
      onPointerUp
    )

    window.removeEventListener(
      'pointercancel',
      onPointerCancel
    )
  })

  return {
    isDragging,
    activeItem,
    sourceIndex,
    targetIndex,

    previewWidth,
    previewHeight,
    previewTransform,

    dropLineY,

    startDrag
  }
}