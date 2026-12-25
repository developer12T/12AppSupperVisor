<template>
    <div class="p-4 bg-gray-50">
        <LoadingOverlay :show="isLoading" text="กำลังโหลดข้อมูล..." />

        <div class="flex flex-wrap items-center gap-3 mb-4">
            <div class="mr-auto">
                <h2 class="text-2xl font-bold">เบิกสินค้ารอสรรหา</h2>
                <p v-if="view === 'summary'" class="text-gray-600">รายการรอสรรหาและใบเบิกต้นทริปจริงตามวันที่เบิก</p>
                <p v-else class="text-gray-600">เบิกต้นทริปเดือน{{ monthLabel }} ให้เขตที่ยังไม่มีพนักงาน รายการนี้ไม่เข้า M3</p>
            </div>
            <select v-if="view === 'entry'" :value="period" :disabled="isLoading || isBusy" class="select select-info w-48"
                aria-label="เลือกเดือน" @change="changeFilter($event, 'period')">
                <option v-for="m in entryMonths" :key="m.period" :value="m.period">{{ m.label }}</option>
            </select>
            <select v-if="view === 'entry' && canSelectZone" :value="selectedZone" :disabled="isLoading || isBusy"
                class="select select-info w-40" aria-label="เลือกโซน" @change="changeFilter($event, 'zone')">
                <option value="" disabled>เลือกโซน</option>
                <option v-for="z in store.zones" :key="z" :value="z">{{ z }}</option>
            </select>
        </div>

        <div role="tablist" class="tabs tabs-border mb-4">
            <button v-for="t in VIEWS" :key="t.id" type="button" role="tab" class="tab"
                :class="{ 'tab-active': view === t.id }" :aria-selected="view === t.id"
                :disabled="isLoading || isBusy" @click="changeView(t.id)">{{ t.label }}</button>
        </div>

        <div v-if="loadError" class="alert alert-error mb-4">
            โหลดข้อมูลไม่สำเร็จ: {{ loadError }}
            <button class="btn btn-sm" @click="init">ลองใหม่</button>
        </div>

        <VacantWarehouseSummary v-if="view === 'summary' && !loadError" :plans="store.plans" :orders="store.orders"
            :warehouses="store.warehouses" :zone="ownZone" :from="range.from" :to="range.to"
            :min-date="MIN_DATE" :max-date="todayText" :loading="isLoading" @change-range="changeRange" />

        <div v-if="view === 'entry'" class="flex flex-col lg:flex-row gap-4 items-start">
            <!-- เขตในโซน -->
            <section class="bg-white border border-gray-200 rounded-xl p-3 w-full lg:w-64 shrink-0">
                <h3 class="font-bold">เลือกเขตที่ว่าง</h3>
                <p class="text-sm text-gray-500 mb-2">เฉพาะเขตที่ไม่มีผู้ใช้งานในโซน {{ selectedZone }}</p>
                <p v-if="!store.areas.length && !isLoading && !loadError" class="text-gray-500 py-4">
                    {{ selectedZone ? 'โซนนี้ไม่มีเขตว่าง' : 'เลือกโซนก่อน' }}
                </p>
                <ul class="space-y-1 max-h-[65vh] overflow-y-auto">
                    <li v-for="area in store.areas" :key="area">
                        <button type="button" @click="selectArea(area)" :disabled="isBusy"
                            class="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-gray-100"
                            :class="{ 'bg-blue-100': area === selectedArea }">
                            <span class="font-semibold">{{ area }}</span>
                            <span class="badge" :class="planCount(area) ? 'badge-success' : 'badge-ghost'">
                                {{ planCount(area) ? `${planCount(area)} รายการ` : 'ยังไม่เบิก' }}
                            </span>
                        </button>
                    </li>
                </ul>
            </section>

            <p v-if="!selectedArea" class="text-gray-500 p-6">เลือกเขตเพื่อเริ่มเบิกสินค้า</p>

            <div v-else class="flex-1 min-w-0 w-full space-y-4">
                <div class="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                    <!-- เลือกสินค้า -->
                    <section class="bg-white border border-gray-200 rounded-xl p-4 min-w-0">
                        <h3 class="font-bold mb-2">เลือกสินค้า</h3>
                        <div class="flex flex-wrap gap-2 mb-3">
                            <input v-model="search" type="search" class="input input-bordered flex-1 min-w-40"
                                placeholder="ค้นหารหัสหรือชื่อสินค้า" aria-label="ค้นหาสินค้า" />
                            <select v-model="selectedGroup" class="select select-bordered w-44" aria-label="กลุ่มสินค้า">
                                <option value="">ทุกกลุ่ม</option>
                                <option v-for="g in groups" :key="g" :value="g">{{ g }}</option>
                            </select>
                        </div>
                        <div class="max-h-[55vh] overflow-y-auto divide-y divide-gray-200">
                            <p v-if="!filteredProducts.length" class="text-gray-500 py-4">ไม่พบสินค้า</p>
                            <div v-for="p in filteredProducts" :key="p.id" class="flex flex-wrap items-center gap-2 py-2">
                                <ProductThumb :id="p.id" :name="p.name" />
                                <div class="flex-1 min-w-40">
                                    <div>{{ p.name }}</div>
                                    <div class="text-sm text-gray-500">{{ p.id }}</div>
                                </div>
                                <template v-if="inputs[p.id]">
                                    <input v-model.number="inputs[p.id].qty" type="number" min="1" step="1"
                                        class="input input-bordered input-sm w-20 text-right" aria-label="จำนวน" />
                                    <select v-model="inputs[p.id].unit" class="select select-bordered select-sm w-24"
                                        aria-label="หน่วย">
                                        <option v-for="u in p.listUnit" :key="u.unit" :value="u.unit">
                                            {{ u.name || u.unit }}
                                        </option>
                                    </select>
                                    <button class="btn btn-sm btn-primary" @click="addProduct(p)">
                                        เพิ่ม
                                    </button>
                                </template>
                            </div>
                        </div>
                    </section>

                    <!-- รายการเบิก -->
                    <section class="bg-white border border-gray-200 rounded-xl p-4 min-w-0">
                        <h3 class="font-bold">เบิกต้นทริปเขต {{ selectedArea }} เดือน{{ monthLabel }}</h3>
                        <p class="text-sm text-gray-500 mb-2">
                            {{ currentPlan ? `บันทึกล่าสุด ${formatTime(currentPlan.updatedAt)} โดย ${currentPlan.updatedBy || '-'}`
                                : 'ยังไม่เคยบันทึก' }}
                        </p>
                        <p v-if="!items.length" class="text-gray-500 py-4">ยังไม่มีสินค้าในรายการ</p>
                        <div v-else class="max-h-[35vh] overflow-y-auto divide-y divide-gray-200">
                            <div v-for="item in items" :key="item.id + item.unit"
                                class="flex flex-wrap items-center gap-2 py-2">
                                <ProductThumb :id="item.id" :name="item.name" />
                                <div class="flex-1 min-w-40">
                                    <div>{{ item.name }}</div>
                                    <div class="text-sm text-gray-500">{{ item.id }}</div>
                                </div>
                                <input :value="item.qty" type="number" min="1" step="1"
                                    class="input input-bordered input-sm w-20 text-right" aria-label="จำนวนในรายการ"
                                    @change="changeQty(item, $event)" />
                                <span class="w-14">{{ item.unitName || item.unit }}</span>
                                <button class="btn btn-sm btn-ghost text-error" :aria-label="`ลบ ${item.name}`"
                                    @click="items = items.filter(i => i !== item)">
                                    <Icon icon="mdi:trash" class="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                        <div class="flex justify-between font-bold border-t border-gray-300 pt-2 mt-2">
                            <span>รวม {{ items.length }} รายการ</span>
                            <span>{{ totalQty }}</span>
                        </div>

                        <label class="block mt-4">
                            <span class="block text-sm mb-1">หมายเหตุ</span>
                            <textarea v-model="note" rows="2" class="textarea textarea-bordered w-full"></textarea>
                        </label>
                        <button class="btn btn-primary w-full mt-4" :disabled="!isDirty || isBusy" @click="save">
                            {{ isBusy ? 'กำลังบันทึก...' : isDirty ? 'บันทึกรายการ' : 'บันทึกแล้ว' }}
                        </button>
                    </section>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { Icon } from '@iconify/vue'
import { toast } from 'vue3-toastify'
import 'vue3-toastify/dist/index.css'
import ProductThumb from '../../components/ProductThumb.vue'
import VacantWarehouseSummary from '../../components/VacantWarehouseSummary.vue'
import LoadingOverlay from '../LoadingOverlay.vue'
import { useVacantWithdrawStore } from '../../store/modules/vacantWithdraw'
import { formatToYYYYMM } from '../../utils/format'
import { formatUnitTotal } from '../../utils/unitTotal'

const store = useVacantWithdrawStore()

const canSelectZone = localStorage.getItem('role') !== 'supervisor'
const ownZone = canSelectZone ? '' : localStorage.getItem('zone') || ''

const today = new Date()
const monthOption = offset => {
    const date = new Date(today.getFullYear(), today.getMonth() + offset, 1)
    return {
        period: formatToYYYYMM(date),
        label: date.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })
    }
}
// คีย์ได้เฉพาะเดือนหน้าและเดือนนี้ ส่วนแท็บสรุปดูย้อนหลังได้ถึงทริปแรกที่มีในระบบ
const FIRST_TRIP = '202509'
const MIN_DATE = '2025-08-01' // ใบของทริปแรกคีย์ล่วงหน้าได้หนึ่งเดือน
const months = []
for (let i = 1; monthOption(i).period >= FIRST_TRIP; i--) months.push(monthOption(i))
const entryMonths = months.slice(0, 2)

// ช่วงวันที่ของแท็บสรุป เริ่มที่เดือนนี้
const todayText = today.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
const range = ref({ from: `${todayText.slice(0, 8)}01`, to: todayText })
// ใบที่สร้างในเดือนหนึ่งเป็นได้ทั้งทริปเดือนนั้นและทริปเดือนถัดไป
const tripPeriods = computed(() => {
    const [year, month] = range.value.to.split('-').map(Number)
    const first = range.value.from.slice(0, 7).replace('-', '')
    const last = formatToYYYYMM(new Date(year, month, 1))
    return months.map(m => m.period).filter(p => p >= first && p <= last)
})

const VIEWS = [
    { id: 'entry', label: 'คีย์เบิก' },
    { id: 'summary', label: 'สรุป' }
]
const view = ref('entry')
const isLoading = ref(false)
const isBusy = ref(false)
const loadError = ref('')
const period = ref(months[0].period)
const monthLabel = computed(() => months.find(m => m.period === period.value).label)
const selectedZone = ref(ownZone)
const selectedArea = ref('')
const selectedGroup = ref('')
const search = ref('')
const inputs = ref({})
const items = ref([])
const note = ref('')
const savedState = ref('')

const groups = computed(() => [...new Set(store.products.map(p => p.group).filter(Boolean))])
const filteredProducts = computed(() => {
    const q = search.value.trim().toLowerCase()
    return store.products.filter(p =>
        (!selectedGroup.value || p.group === selectedGroup.value) &&
        (!q || `${p.id} ${p.name}`.toLowerCase().includes(q))
    )
})
const findPlan = area => store.plans.find(p => p.area === area)
const planCount = area => findPlan(area)?.listProduct.length || 0
const currentPlan = computed(() => findPlan(selectedArea.value))

const totalQty = computed(() => formatUnitTotal(items.value))

const snapshot = () => JSON.stringify([note.value, items.value.map(i => [i.id, i.unit, i.qty])])
const isDirty = computed(() => !!selectedArea.value && snapshot() !== savedState.value)
const confirmLeave = () =>
    !isDirty.value || window.confirm(`รายการของเขต ${selectedArea.value} ยังไม่ได้บันทึก ต้องการทิ้งการแก้ไขหรือไม่`)

const formatTime = date => new Date(date).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })
const notify = (message, type) => toast(message, { type, theme: 'colored' })

async function init() {
    loadError.value = ''
    if (canSelectZone && !store.zones.length) {
        isLoading.value = true
        loadError.value = ''
        try {
            await store.getZones()
        } catch (error) {
            loadError.value = error.message
        } finally {
            isLoading.value = false
        }
    }
    if (!loadError.value) await reload()
}

let summaryRequest = 0
async function loadSummary() {
    const request = ++summaryRequest
    selectedArea.value = ''
    store.plans = []
    store.orders = []
    isLoading.value = true
    loadError.value = ''
    try {
        const [summary] = await Promise.all([
            store.getSummary(tripPeriods.value, ownZone),
            store.getWarehouses()
        ])
        // เปลี่ยนวันที่ระหว่างโหลด ใช้เฉพาะผลของครั้งล่าสุด
        if (request === summaryRequest) Object.assign(store, summary)
    } catch (error) {
        if (request === summaryRequest) loadError.value = error.message
    } finally {
        if (request === summaryRequest) isLoading.value = false
    }
}

async function changeRange(value) {
    const loaded = tripPeriods.value.join()
    range.value = value
    // ยังอยู่ในเดือนที่โหลดไว้แล้ว แค่กรองใหม่
    if (tripPeriods.value.join() !== loaded) await loadSummary()
}

async function reload() {
    if (view.value === 'summary') await loadSummary()
    else if (selectedZone.value) await loadAreas()
}

async function changeView(id) {
    if (id === view.value || !confirmLeave()) return
    view.value = id
    loadError.value = ''
    await reload()
}

async function loadAreas() {
    selectedArea.value = ''
    store.areas = []
    store.plans = []
    isLoading.value = true
    loadError.value = ''
    try {
        await Promise.all([
            store.getAreas(selectedZone.value),
            store.getPlans(period.value, selectedZone.value)
        ])
    } catch (error) {
        loadError.value = error.message
    } finally {
        isLoading.value = false
    }
}

async function changeFilter(event, key) {
    const target = key === 'zone' ? selectedZone : period
    if (!confirmLeave()) {
        event.target.value = target.value
        return
    }
    target.value = event.target.value
    await reload()
}

async function selectArea(area) {
    if (isLoading.value || area === selectedArea.value || !confirmLeave()) return
    isLoading.value = true
    loadError.value = ''
    selectedArea.value = ''
    try {
        // โหลดรายการใหม่ทุกครั้ง เผื่อมีคนอื่นบันทึกเขตนี้ไปแล้ว
        await Promise.all([
            store.getProducts(area, period.value),
            store.getPlans(period.value, selectedZone.value)
        ])
        inputs.value = Object.fromEntries(
            store.products
                .filter(p => p.listUnit?.length)
                .map(p => [p.id, {
                    qty: 1,
                    unit: (p.listUnit.find(u => u.unit === 'CTN') || p.listUnit[0]).unit
                }])
        )
        const plan = findPlan(area)
        items.value = (plan?.listProduct || []).map(i => ({ ...i }))
        note.value = plan?.remark || ''
        savedState.value = snapshot()
        selectedArea.value = area
    } catch (error) {
        loadError.value = error.message
    } finally {
        isLoading.value = false
    }
}

const QTY_ERROR = 'จำนวนต้องเป็นเลขจำนวนเต็มตั้งแต่ 1 ขึ้นไป'
const isValidQty = qty => Number.isInteger(qty) && qty > 0

function addProduct(product) {
    const input = inputs.value[product.id]
    if (!isValidQty(input.qty)) return notify(QTY_ERROR, 'error')
    const existing = items.value.find(i => i.id === product.id && i.unit === input.unit)
    if (existing) {
        existing.qty += input.qty
    } else {
        items.value.push({
            id: product.id,
            name: product.name,
            unit: input.unit,
            unitName: product.listUnit.find(u => u.unit === input.unit)?.name || '',
            qty: input.qty
        })
    }
    input.qty = 1
}

function changeQty(item, event) {
    const qty = Number(event.target.value)
    if (!isValidQty(qty)) {
        event.target.value = item.qty
        return notify(QTY_ERROR, 'error')
    }
    item.qty = qty
}

async function save() {
    isBusy.value = true
    const state = snapshot()
    try {
        await store.savePlan({
            remark: note.value,
            area: selectedArea.value,
            tripPeriod: period.value,
            user: localStorage.getItem('fullName') || '',
            listProduct: items.value.map(({ id, unit, qty }) => ({ id, unit, qty }))
        })
        savedState.value = state
        notify(`บันทึกรายการเขต ${selectedArea.value} แล้ว`, 'success')
    } catch (error) {
        notify(error.message, 'error')
    } finally {
        isBusy.value = false
    }
}

const warnUnload = event => {
    if (isDirty.value) event.preventDefault()
}

onBeforeRouteLeave(() => confirmLeave())
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnUnload))
onMounted(() => {
    window.addEventListener('beforeunload', warnUnload)
    // store อยู่ข้ามหน้า ล้างของรอบก่อนไม่ให้เห็นเขตของโซนอื่น
    store.$reset()
    init()
})
</script>
