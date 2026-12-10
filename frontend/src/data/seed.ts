import { MODULES } from './modules'
import type { EntryRow } from './types'

// 示例数据：首次打开时播种，之后浏览器里的改动优先，重置才会回到这份。
// 数据本身高度规律（每模块 3 条：草稿/待确认/已确认），由模块元数据按规则生成，
// 生成结果与原逐条手写的种子完全一致，避免在大包首载里重复传输成段样例文本。

/** 各模块登记编号前缀 */
const REG_PREFIX: Record<string, string> = {
  zone: 'ZONE',
  control: 'CONT',
  leveling: 'LEVE',
  traverse: 'TRAV',
  detail: 'DETA',
  sketch: 'SKET',
  gnss: 'GNSS',
  photo: 'PHOT',
  instrument: 'INST',
  monument: 'MONU',
  transform: 'TRAN',
  boundary: 'BOUN',
  review: 'REVI',
  report: 'REPO',
  archive: 'ARCH',
  calc: 'CALC',
  metadata: 'META',
  handover: 'HAND',
}

/** 取登记编号形式（前缀-000N）的字段 */
const ID_FIELDS = new Set(['登记编号', '测站编号', '图幅编号', '照片编号', '仪器编号', '档案编号', '项目编号'])
/** 取日期形式（2026-09-0N）的字段 */
const DATE_FIELDS = new Set(['作业日期', '埋设日期', '检定日期', '完成日期', '归档日期', '保管期限'])

const STATUS_BY_INDEX = ['草稿', '待确认', '已确认']

function seedRowsFor(key: string, entity: string, fields: string[]): EntryRow[] {
  const prefix = REG_PREFIX[key]
  return STATUS_BY_INDEX.map((status, index) => {
    const n = index + 1
    const sample = `${entity}样例${n}`
    const row: EntryRow = {
      id: n,
      status,
      pending: n < 3,
      abnormal: n === 2,
    }
    for (const field of fields) {
      if (ID_FIELDS.has(field)) row[field] = `${prefix}-${String(n).padStart(4, '0')}`
      else if (DATE_FIELDS.has(field)) row[field] = `2026-09-0${n}`
      else if (field === '卫星数量') row[field] = 10 * n
      else row[field] = sample
    }
    return row
  })
}

export const SEED_ROWS: Record<string, EntryRow[]> = Object.fromEntries(
  MODULES.map((meta) => [meta.key, seedRowsFor(meta.key, meta.entity, meta.fields)]),
)
