<script setup lang="ts">
import type { ListItem } from '../types'

defineProps<{
    item: ListItem | null
    visible: boolean
    width: number
    height: number
    transform: string
}>()
</script>

<template>
    <Teleport to="body">
        <div v-if="visible && item" class="drag-preview" :style="{
            width: `${width}px`,
            height: `${height}px`,
            transform
        }">
            <div class="preview-card" :style="{ background: item.color }">
                <strong>{{ item.title }}</strong>

                <p>{{ item.description }}</p>

                <div class="preview-content">
                    {{ item.content }}
                </div>
            </div>
        </div>
    </Teleport>
</template>

<style scoped>
.drag-preview {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 99999;

    pointer-events: none;

    opacity: 0.92;

    will-change: transform;
}

.preview-card {
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    overflow: hidden;

    padding: 16px;

    border: 1px solid rgba(0, 0, 0, 0.08);
    border-radius: 12px;

    box-shadow:
        0 12px 35px rgba(0, 0, 0, 0.2);
}

.preview-content {
    white-space: pre-wrap;
    overflow: hidden;
}

p {
    color: #666;
}
</style>