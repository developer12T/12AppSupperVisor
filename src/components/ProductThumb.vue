<template>
    <div v-if="failed"
        class="w-16 h-16 shrink-0 rounded border border-gray-200 bg-gray-50 text-gray-400 text-xs flex items-center justify-center">
        ไม่มีรูป
    </div>
    <button v-else type="button" class="w-16 h-16 shrink-0 cursor-zoom-in" :aria-label="`ดูรูปใหญ่ ${name}`"
        @click="openLarge">
        <img :src="src" :alt="name" loading="lazy" class="w-full h-full object-contain rounded bg-white"
            @error="failed = true" />
    </button>
    <dialog ref="dialog" class="modal" @click="dialog.close()" @close="isOpen = false">
        <div v-if="isOpen" class="modal-box text-center">
            <img :src="src" :alt="name" class="mx-auto max-h-[60vh] object-contain" />
            <p class="font-bold mt-3">{{ name }}</p>
            <p class="text-sm text-gray-500">{{ id }}</p>
            <button type="button" class="btn btn-sm mt-3">ปิด</button>
        </div>
    </dialog>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
    id: { type: String, required: true },
    name: { type: String, default: '' }
})

const dialog = ref(null)
const failed = ref(false)
// สร้างรูปใหญ่ตอนเปิดเท่านั้น ไม่ให้โหลดรูปทุกสินค้าพร้อมกัน
const isOpen = ref(false)
const src = computed(() => `https://apps.onetwotrading.co.th/images/products/${props.id}.webp`)

function openLarge() {
    isOpen.value = true
    dialog.value.showModal()
}
</script>
