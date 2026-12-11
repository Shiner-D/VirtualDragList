export interface ListItem {
  id: string
  title: string
  description: string
  content: string
  color: string
}

export interface VirtualDragState {
  activeId: string | null
  sourceIndex: number
  targetIndex: number
  pointerX: number
  pointerY: number
  offsetX: number
  offsetY: number
}

export interface LayoutItem {
  id: string
  index: number
  start: number
  size: number
  end: number
}