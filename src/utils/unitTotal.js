// รวมจำนวนแยกตามหน่วย เพราะลังกับชิ้นบวกกันไม่ได้
export function formatUnitTotal (items) {
  const total = {}
  for (const item of items) {
    const unit = item.unitName || item.unit
    total[unit] = (total[unit] || 0) + item.qty
  }
  return (
    Object.entries(total)
      .map(([unit, qty]) => `${qty.toLocaleString()} ${unit}`)
      .join(', ') || '0'
  )
}
