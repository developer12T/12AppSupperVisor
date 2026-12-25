<template>
    <div class="flex flex-wrap items-end gap-3 mb-4">
        <label>
            <span class="block text-sm mb-1">ที่มา</span>
            <select v-model="source" class="select select-info w-44">
                <option value="">ทั้งหมด</option>
                <option value="plan">รอสรรหา</option>
                <option value="order">ใบเบิกจริง</option>
            </select>
        </label>
        <label>
            <span class="block text-sm mb-1">วันที่เบิก ตั้งแต่</span>
            <select :value="activeFrom" class="select select-info w-40" @change="dateFrom = $event.target.value">
                <option value="">ทั้งหมด</option>
                <option v-for="d in dateOptions" :key="d" :value="d">{{ formatDate(d) }}</option>
            </select>
        </label>
        <label>
            <span class="block text-sm mb-1">ถึง</span>
            <select :value="activeTo" class="select select-info w-40" @change="dateTo = $event.target.value">
                <option value="">ทั้งหมด</option>
                <option v-for="d in dateToOptions" :key="d" :value="d">{{ formatDate(d) }}</option>
            </select>
        </label>
        <label>
            <span class="block text-sm mb-1">WH ต้นทาง</span>
            <select :value="activeWarehouse" class="select select-info w-72" @change="warehouse = $event.target.value">
                <option value="">ทั้งหมด</option>
                <option v-for="code in warehouseOptions" :key="code" :value="code">
                    {{ [code, warehouses[code]].filter(Boolean).join(' ') }}
                </option>
            </select>
        </label>
        <label>
            <span class="block text-sm mb-1">เขต</span>
            <select :value="activeArea" class="select select-info w-40" @change="area = $event.target.value">
                <option value="">ทั้งหมด</option>
                <option v-for="a in areaOptions" :key="a" :value="a">{{ a }}</option>
            </select>
        </label>
        <button type="button" class="btn btn-success text-white ml-auto" :disabled="loading || !rows.length"
            @click="exportExcel">ออกไฟล์ Excel</button>
    </div>
    <p v-if="!filteredPlans.length && !loading" class="text-gray-500 p-6">ไม่มีรายการเบิกในเดือนและโซนที่เลือก</p>
    <div v-else class="overflow-auto max-h-[75vh]">
        <table class="report w-full bg-white text-sm">
            <thead>
                <tr>
                    <th :colspan="COLUMNS.length" class="text-center font-normal">{{ TITLE }}</th>
                </tr>
                <tr>
                    <th v-for="c in COLUMNS" :key="c.label">{{ c.label }}</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(r, i) in rows" :key="i">
                    <td>{{ i + 1 }}</td>
                    <td>{{ r.orderId || '-' }}</td>
                    <td>{{ r.id }}</td>
                    <td>{{ r.name }}</td>
                    <td>{{ r.qtyPcs.toFixed(2) }}</td>
                    <td>{{ r.size }}</td>
                    <td>{{ r.toWarehouse }}</td>
                    <td>{{ r.sale }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import * as XLSX from 'xlsx'

const TITLE = 'รายงานยอดเบิกหน่วยรถ'
// width คือความกว้างคอลัมน์ในไฟล์ Excel
const COLUMNS = [
    { label: 'ลำดับที่', width: 8 },
    { label: 'เลขที่เอกสาร', width: 14 },
    { label: 'รหัส', width: 14 },
    { label: 'สินค้า', width: 48 },
    { label: 'จำนวน', width: 12 },
    { label: 'Size', width: 10 },
    { label: 'คลัง', width: 8 },
    { label: 'พนักงานขาย', width: 40 }
]

const props = defineProps({
    plans: { type: Array, required: true },
    // ใบเบิกต้นทริปจริง
    orders: { type: Array, required: true },
    // รหัสคลัง -> ชื่อคลัง
    warehouses: { type: Object, required: true },
    period: { type: String, required: true },
    zone: { type: String, default: '' },
    loading: { type: Boolean, default: false }
})

const source = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const warehouse = ref('')
const area = ref('')

// วันที่ตามเวลาไทย รูปแบบ YYYY-MM-DD
const thaiDate = time => new Date(time).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
const formatDate = day =>
    new Date(`${day}T00:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })

const savedPlans = computed(() =>
    [
        ...props.plans.map(p => ({ ...p, source: 'plan', date: thaiDate(p.createdAt) })),
        ...props.orders.map(p => ({ ...p, source: 'order', date: thaiDate(p.createdAt) }))
    ].filter(p => p.listProduct.length && (!source.value || p.source === source.value))
)
const dateOptions = computed(() => [...new Set(savedPlans.value.map(p => p.date))].sort())
const activeFrom = computed(() => dateOptions.value.includes(dateFrom.value) ? dateFrom.value : '')
// วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม
const dateToOptions = computed(() => dateOptions.value.filter(d => d >= activeFrom.value))
const activeTo = computed(() => dateToOptions.value.includes(dateTo.value) ? dateTo.value : '')
const datePlans = computed(() =>
    savedPlans.value.filter(p => p.date >= activeFrom.value && (!activeTo.value || p.date <= activeTo.value))
)
const warehouseOptions = computed(() => [...new Set(datePlans.value.map(p => p.fromWarehouse))].filter(Boolean).sort())
// ถ้าเปลี่ยนเดือน/โซนแล้วไม่มีตัวที่เคยเลือก ให้กลับไปแสดงทั้งหมด
const activeWarehouse = computed(() => warehouseOptions.value.includes(warehouse.value) ? warehouse.value : '')
const warehousePlans = computed(() =>
    datePlans.value.filter(p => !activeWarehouse.value || p.fromWarehouse === activeWarehouse.value)
)
const areaOptions = computed(() => [...new Set(warehousePlans.value.map(p => p.area))].sort())
const activeArea = computed(() => areaOptions.value.includes(area.value) ? area.value : '')
const filteredPlans = computed(() =>
    warehousePlans.value.filter(p => !activeArea.value || p.area === activeArea.value)
)

function saleLabel(plan) {
    if (plan.source === 'plan') return `${plan.area} (รอสรรหา)`
    const detail = [plan.sale?.fullname, plan.sale?.noTruck?.replace('-', '')].filter(Boolean).join(' / ')
    return detail ? `${plan.area} (${detail})` : plan.area
}

// หนึ่งแถวต่อหนึ่งสินค้าในใบเบิก เรียงให้สินค้าเดียวกันของเขตอยู่ติดกัน
const rows = computed(() =>
    filteredPlans.value
        .flatMap(p => p.listProduct.map(item => ({
            area: p.area,
            orderId: p.orderId,
            id: item.id,
            name: item.name,
            qtyPcs: item.qtyPcs,
            size: item.size,
            toWarehouse: p.toWarehouse,
            sale: saleLabel(p)
        })))
        .sort((a, b) =>
            a.area.localeCompare(b.area) ||
            b.id.localeCompare(a.id) ||
            a.orderId.localeCompare(b.orderId)
        )
)

// ออกเฉพาะแถวที่แสดงอยู่ตามตัวกรอง
function exportExcel() {
    const sheet = XLSX.utils.aoa_to_sheet([
        [TITLE],
        COLUMNS.map(c => c.label),
        ...rows.value.map((r, i) => [
            i + 1, r.orderId || '-', r.id, r.name, r.qtyPcs, r.size, r.toWarehouse, r.sale
        ])
    ])
    sheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: COLUMNS.length - 1 } }]
    sheet['!cols'] = COLUMNS.map(c => ({ wch: c.width }))
    const qtyColumn = COLUMNS.findIndex(c => c.label === 'จำนวน')
    rows.value.forEach((_, i) => {
        sheet[XLSX.utils.encode_cell({ r: i + 2, c: qtyColumn })].z = '0.00'
    })

    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, TITLE)
    const sourceName = { plan: 'รอสรรหา', order: 'ใบเบิกจริง' }[source.value]
    const parts = [
        TITLE,
        props.period,
        props.zone,
        sourceName,
        activeFrom.value && `ตั้งแต่${activeFrom.value}`,
        activeTo.value && `ถึง${activeTo.value}`,
        activeWarehouse.value && `WH${activeWarehouse.value}`,
        activeArea.value
    ]
    XLSX.writeFile(book, `${parts.filter(Boolean).join('_')}.xlsx`)
}
</script>

<style scoped>
.report th,
.report td {
    border: 1px solid #6b7280;
    padding: 0.6rem 0.5rem;
}

.report th {
    text-align: left;
}

.report thead tr:first-child th {
    background: #f0f0f0;
    text-align: center;
}

.report tbody tr:nth-child(odd) {
    background: #f3f3f3;
}
</style>
