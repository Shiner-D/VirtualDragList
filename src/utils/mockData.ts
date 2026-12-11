import type { ListItem } from '../types'

const colors = [
  '#E8F1FF',
  '#E9F8EF',
  '#FFF3E5',
  '#F4ECFF',
  '#FFF0F0'
]

export function generateMockData(
  count = 100000
): ListItem[] {
  return Array.from({ length: count }, (_, index) => {
    const contentLength =
      Math.floor(Math.random() * 5) + 1

    return {
      id: `item-${index}`,

      title: `数据节点 ${index + 1}`,

      description:
        `这是第 ${index + 1} 个节点，支持动态高度与拖拽排序。`,

      content: Array(contentLength)
        .fill(
          '这是用于模拟节点高度变化的文本内容。实际业务中可以替换为复杂的表单、图片、卡片或其他内容。'
        )
        .join('\n\n'),

      color: colors[index % colors.length] as string
    }
  })
}