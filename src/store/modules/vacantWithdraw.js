import { defineStore } from 'pinia'
import api from '../../utils/axios'

// เมนูนี้ใช้กับหน่วยรถ CASH เท่านั้น ส่ง channel ต่อ request เพื่อไม่ไปเปลี่ยนค่ากลางของหน้าอื่น
const config = { headers: { 'x-channel': 'cash' } }
const HIDDEN_ZONES = ['IT', 'FT', 'PC']

const errorMessage = error =>
  error.response?.data?.message || error.message || 'เกิดข้อผิดพลาด'

// backend ตอบ 404 เมื่อไม่มีข้อมูล ซึ่งไม่ใช่ error สำหรับหน้านี้
const emptyOn404 = (error, empty) => {
  if (error.response?.status === 404) return empty
  throw new Error(errorMessage(error))
}

export const useVacantWithdrawStore = defineStore('vacantWithdraw', {
  state: () => ({
    zones: [],
    areas: [],
    plans: [],
    orders: [],
    products: [],
    warehouses: {}
  }),
  actions: {
    async getZones () {
      this.zones = await api
        .post('/api/cash/user/getZone', { role: 'sale' }, config)
        .then(r =>
          r.data.data.map(z => z.zone).filter(z => z && !HIDDEN_ZONES.includes(z))
        )
        .catch(error => emptyOn404(error, []))
    },
    // เฉพาะเขตที่มีร้านค้าแต่ไม่มีผู้ใช้งาน
    async getAreas (zone) {
      try {
        const [users, stores] = await Promise.all([
          api.post(
            '/api/cash/user/getAreaByZone',
            { zone: [zone], role: 'sale', platformType: 'CASH' },
            config
          ),
          api.get('/api/cash/store/getAreaAllFromStore', config)
        ])
        const hasUser = new Set(users.data.data.map(a => a.area))
        this.areas = stores.data.data
          .map(a => a.area)
          .filter(a => a && a.slice(0, 2) === zone && !hasUser.has(a))
          .sort()
      } catch (error) {
        // ถ้าโหลดรายชื่อผู้ใช้ไม่ได้ ห้ามถือว่าทุกเขตว่าง
        throw new Error(errorMessage(error))
      }
    },
    // รายการเบิกล่วงหน้าของทุกเขตในโซน (ไม่ใช่ใบเบิก ไม่เข้า M3)
    async getPlans (tripPeriod, zone) {
      this.plans = await api
        .get('/api/cash/distribution/vacant', {
          ...config,
          params: { tripPeriod, zone }
        })
        .then(r => r.data.data)
        .catch(error => {
          throw new Error(errorMessage(error))
        })
    },
    // รายการรอสรรหาและใบเบิกต้นทริปจริง (ไม่รวมใบ NPD) ของหลายเดือนทริป ใช้ดูอย่างเดียว
    async getSummary (tripPeriods, zone) {
      const fetchAll = path =>
        Promise.all(
          tripPeriods.map(tripPeriod =>
            api
              .get(path, { ...config, params: { tripPeriod, zone } })
              .then(r => r.data.data)
          )
        ).then(lists => lists.flat())
      try {
        const [plans, orders] = await Promise.all([
          fetchAll('/api/cash/distribution/vacant'),
          fetchAll('/api/cash/distribution/vacant/orders')
        ])
        return { plans, orders }
      } catch (error) {
        throw new Error(errorMessage(error))
      }
    },
    async getProducts (area, period) {
      this.products = await api
        .post(
          '/api/cash/product/get',
          { type: 'withdraw', area, period },
          config
        )
        .then(r => r.data.data)
        .catch(error => emptyOn404(error, []))
    },
    async getWarehouses () {
      const list = await api
        .get('/api/cash/distribution/getWareHouse', config)
        .then(r => r.data.data)
        .catch(error => emptyOn404(error, []))
      this.warehouses = Object.fromEntries(list.map(w => [w.wh_code, w.wh_name]))
    },
    async savePlan (payload) {
      try {
        const response = await api.post(
          '/api/cash/distribution/vacant',
          payload,
          config
        )
        const plan = response.data.data
        this.plans = [...this.plans.filter(p => p.area !== plan.area), plan]
      } catch (error) {
        throw new Error(errorMessage(error))
      }
    }
  }
})
