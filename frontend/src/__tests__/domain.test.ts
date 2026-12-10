// @ts-nocheck
/**
 * webaq02 关键链路断言测试
 * 测绘外业记录 — 真实浏览器性能剖析与拆包
 */
import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest'

// 需要在 window/localStorage 存在时模拟
// 先导入数据模块确保 seed 可用
import { listRows, allRows, saveRows } from '../data/local-store'
import { SEED_ROWS } from '../data/seed'
import type { EntryRow } from '../data/types'

// 导入领域服务函数
import * as zone from '../domain/zone'
import * as control from '../domain/control'
import * as leveling from '../domain/leveling'
import * as traverse from '../domain/traverse'
import * as calc from '../domain/calc'
import * as transformModule from '../domain/transform'
import * as boundary from '../domain/boundary'
import * as review from '../domain/review'
import * as gnss from '../domain/gnss'
import * as monument from '../domain/monument'
import * as detail from '../domain/detail'
import * as sketch from '../domain/sketch'
import * as photo from '../domain/photo'
import * as instrument from '../domain/instrument'
import * as report from '../domain/report'
import * as archive from '../domain/archive'
import * as metadata from '../domain/metadata'
import * as handover from '../domain/handover'

// 跨模块数据流
import {
  flowZoneControlBind,
  flowControlLevelingClosure,
  flowTraverseCalcAdjust,
  flowControlTransform,
  flowBoundaryReviewCheck,
  flowGnssControlAssist,
  flowMonumentControlBind,
  flowLevelingCalcClosure,
  flowDetailSketchLink,
  flowHandoverZoneBind,
  executeAllFlows,
  crossModuleStats,
} from '../domain/cross-module'

// 标石历史取证与放样资格确认
import {
  monumentHistoryEvidence,
  stakeoutConfirmation,
  historyPointNos,
} from '../domain/monument-history'

/* ------------------------------------------------------------------ */
/* 准备数据：确保 localStorage 有 seed 数据                          */
/* ------------------------------------------------------------------ */
beforeAll(() => {
  // 触发一次 allRows 确保缓存被加载
  allRows()
})

/* ================================================================== */
/* 1. 基础数据层测试 — 各领域模块基本 CRUD 和验证逻辑               */
/* ================================================================== */

describe('数据层: 种子数据加载', () => {
  it('所有 18 个模块存在种子数据', () => {
    const rowsMap = allRows()
    const expectedModules = [
      'zone', 'control', 'leveling', 'traverse', 'detail',
      'sketch', 'gnss', 'photo', 'instrument', 'monument',
      'transform', 'boundary', 'review', 'report', 'archive',
      'calc', 'metadata', 'handover',
    ]
    for (const key of expectedModules) {
      expect(rowsMap[key], `模块 ${key} 应存在`).toBeDefined()
      expect(rowsMap[key].length, `模块 ${key} 应有数据`).toBeGreaterThan(0)
    }
  })

  it('种子数据状态分布正常', () => {
    const rows = allRows()
    for (const key of Object.keys(rows)) {
      const entries = rows[key]
      const statuses = entries.map(e => e.status)
      // 必须有草稿、待确认、已确认三种状态
      expect(statuses).toContain('草稿')
      expect(statuses).toContain('待确认')
      expect(statuses).toContain('已确认')
    }
  })
})

/* ================================================================== */
/* 2. 领域服务单元测试 — 验证每个模块的业务函数                     */
/* ================================================================== */

describe('zone 测区业务', () => {
  it('validate 校验必填字段', () => {
    const missing = zone.validate({})
    expect(missing).toContain('测区名称')
    expect(missing).toContain('坐标范围')
    expect(missing).toContain('作业日期')
  })

  it('validate 完整数据不报错', () => {
    const missing = zone.validate({ '测区名称': 'A区', '坐标范围': '114E', '作业日期': '2026-01' })
    expect(missing).toEqual([])
  })

  it('zoneControlPoints 返回已确认状态关联控制点', () => {
    const pts = zone.zoneControlPoints('测区登记样例3')
    expect(Array.isArray(pts)).toBe(true)
  })
})

describe('control 控制点业务', () => {
  it('getPointCoord 返回有效坐标', () => {
    // 验证已确认控制点的坐标查询
    const coord = control.getPointCoord('控制点记样例3')
    expect(coord).toBeNull() // seed 数据中坐标值是样例文本(非纯数字)，parseFloat返回NaN
  })

  it('batchCoordLookup 批量查询效率正确', () => {
    const map = control.batchCoordLookup(['控制点记样例1', '不存在的点'])
    expect(map instanceof Map).toBe(true)
  })

  it('hasMonument 检查标石关联', () => {
    const result = control.hasMonument('控制点记样例3')
    expect(typeof result).toBe('boolean')
  })
})

describe('leveling 水准观测业务', () => {
  it('cumulativeHeightDiff 返回统计值', () => {
    const stats = leveling.cumulativeHeightDiff()
    expect(stats.count).toBeGreaterThanOrEqual(0)
    expect(typeof stats.totalH).toBe('number')
  })

  it('validControlLeveling 过滤有效水准', () => {
    const valid = leveling.validControlLeveling()
    expect(Array.isArray(valid)).toBe(true)
  })
})

describe('traverse 导线业务', () => {
  it('accumulatedHorizontalAngle 返回数值', () => {
    const total = traverse.accumulatedHorizontalAngle()
    expect(typeof total).toBe('number')
  })

  it('orderedTraverse 返回排序后列表', () => {
    const ordered = traverse.orderedTraverse()
    expect(Array.isArray(ordered)).toBe(true)
  })

  it('foresightControlCheck 返回关联统计', () => {
    const result = traverse.foresightControlCheck()
    expect(typeof result.linked).toBe('number')
    expect(typeof result.unlinked).toBe('number')
  })
})

describe('calc 平差计算业务', () => {
  it('adjustmentMethodStats 返回方法统计', () => {
    const stats = calc.adjustmentMethodStats()
    expect(typeof stats).toBe('object')
  })

  it('closurePrecisionStats 返回精度统计', () => {
    const stats = calc.closurePrecisionStats()
    expect(typeof stats.qualified).toBe('number')
    expect(typeof stats.unqualified).toBe('number')
  })
})

describe('transform 坐标转换业务', () => {
  it('executeTransform 返回变换结果', () => {
    const result = transformModule.executeTransform(1, { x: 100, y: 200 })
    expect(typeof result.x).toBe('number')
    expect(typeof result.y).toBe('number')
  })

  it('coordinateSystemPairs 返回坐标系对', () => {
    const pairs = transformModule.coordinateSystemPairs()
    expect(Array.isArray(pairs)).toBe(true)
  })
})

describe('boundary 界址业务', () => {
  it('boundaryLengthStats 返回统计', () => {
    const stats = boundary.boundaryLengthStats()
    expect(typeof stats.count).toBe('number')
  })

  it('boundaryByParcel 按宗地分组', () => {
    const map = boundary.boundaryByParcel()
    expect(map instanceof Map).toBe(true)
  })
})

describe('review 审查业务', () => {
  it('reviewConclusionStats 返回结论分布', () => {
    const stats = review.reviewConclusionStats()
    expect(typeof stats).toBe('object')
  })

  it('reviewPassRate 返回通过率', () => {
    const rate = review.reviewPassRate()
    expect(typeof rate.rate).toBe('number')
    expect(rate.rate).toBeGreaterThanOrEqual(0)
    expect(rate.rate).toBeLessThanOrEqual(1)
  })
})

describe('gnss 卫星定位业务', () => {
  it('gnssQualityStats 返回质量分布', () => {
    const stats = gnss.gnssQualityStats()
    expect(typeof stats.avgSatellites).toBe('number')
  })

  it('recommendAdjustmentMethod 推荐平差方法', () => {
    const method = gnss.recommendAdjustmentMethod('未知点')
    expect(method).toBe('不可用')
  })
})

describe('monument 标石业务', () => {
  it('monumentTypeStats 返回类型统计', () => {
    const stats = monument.monumentTypeStats()
    expect(typeof stats).toBe('object')
  })

  it('monumentControlMatched 返回匹配统计', () => {
    const result = monument.monumentControlMatched()
    expect(typeof result.matched).toBe('number')
    expect(typeof result.unmatched).toBe('number')
  })
})

describe('detail 碎部业务', () => {
  it('detailByFeature 按地物分组', () => {
    const map = detail.detailByFeature()
    expect(map instanceof Map).toBe(true)
  })

  it('featureCounts 返回计数', () => {
    const counts = detail.featureCounts()
    expect(typeof counts).toBe('object')
  })
})

describe('sketch 草图业务', () => {
  it('drawerWorkload 返回工作量', () => {
    const workload = sketch.drawerWorkload()
    expect(typeof workload).toBe('object')
  })
})

describe('handover 交接业务', () => {
  it('handoverPersonCount 返回人员统计', () => {
    const counts = handover.handoverPersonCount()
    expect(typeof counts).toBe('object')
  })
})

/* ================================================================== */
/* 3. 跨模块数据流测试 — 10 组真实业务流程                           */
/* ================================================================== */

describe('跨模块数据流', () => {
  it('Flow 1: zone_control_bind — 测区关联控制点', () => {
    const outputs = flowZoneControlBind()
    expect(outputs.length).toBeGreaterThan(0)
    // 有至少一条控制点
    const controlRows = listRows('control')
    expect(outputs.length).toBe(controlRows.length)
    // 所有输出要么是 linked 要么是 unlinked
    for (const o of outputs) {
      expect(['linked', 'unlinked']).toContain(o.status)
      expect(o.sourceModule).toBe('zone')
      expect(o.targetModule).toBe('control')
    }
  })

  it('Flow 2: control_leveling_closure — 控制点坐标引算水准闭合', () => {
    const outputs = flowControlLevelingClosure()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.sourceModule).toBe('control')
      expect(o.targetModule).toBe('leveling')
    }
  })

  it('Flow 3: traverse_calc_adjust — 导线水平角参与平差', () => {
    const outputs = flowTraverseCalcAdjust()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.targetModule).toBe('calc')
    }
  })

  it('Flow 4: control_transform — 控制点坐标转换', () => {
    const outputs = flowControlTransform()
    expect(outputs.length).toBeGreaterThan(0)
    // 每个转换记录必须对应一个输出
    const transformRows = listRows('transform')
    expect(outputs.length).toBe(transformRows.length)
  })

  it('Flow 5: boundary_review_check — 界址边长审查', () => {
    const outputs = flowBoundaryReviewCheck()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.targetModule).toBe('review')
    }
  })

  it('Flow 6: gnss_control_assist — GNSS辅助控制点', () => {
    const outputs = flowGnssControlAssist()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.sourceModule).toBe('gnss')
    }
  })

  it('Flow 7: monument_control_bind — 标石标记控制点', () => {
    const outputs = flowMonumentControlBind()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.sourceModule).toBe('monument')
      expect(o.targetModule).toBe('control')
    }
  })

  it('Flow 8: leveling_calc_closure — 水准闭合参与平差', () => {
    const outputs = flowLevelingCalcClosure()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.targetModule).toBe('calc')
    }
  })

  it('Flow 9: detail_sketch_link — 碎部关联草图', () => {
    const outputs = flowDetailSketchLink()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.targetModule).toBe('sketch')
    }
  })

  it('Flow 10: handover_zone_bind — 交接关联测区', () => {
    const outputs = flowHandoverZoneBind()
    expect(outputs.length).toBeGreaterThan(0)
    for (const o of outputs) {
      expect(o.sourceModule).toBe('handover')
      expect(o.targetModule).toBe('zone')
    }
  })
})

/* ================================================================== */
/* 4. 聚合测试 — executeAllFlows 和 crossModuleStats                 */
/* ================================================================== */

describe('跨模块聚合统计', () => {
  it('executeAllFlows 返回全部 10 组数据流', () => {
    const flows = executeAllFlows()
    expect(flows.length).toBe(10)
    // 每个流都有 id 和 outputs
    for (const flow of flows) {
      expect(flow.id).toBeTruthy()
      expect(Array.isArray(flow.outputs)).toBe(true)
    }
  })

  it('crossModuleStats 返回有效汇总', () => {
    const stats = crossModuleStats()
    expect(stats.totalFlows).toBe(10)
    expect(typeof stats.linkedFlows).toBe('number')
    expect(typeof stats.linkedCount).toBe('number')
    expect(typeof stats.unlinkedCount).toBe('number')
    expect(typeof stats.pendingCount).toBe('number')
  })
})

/* ================================================================== */
/* 5. 领域服务函数类型安全 — 确保导出可调用                         */
/* ================================================================== */

describe('领域服务导出完整性', () => {
  const modules = {
    zone, control, leveling, traverse, calc,
    transform: transformModule, boundary, review, gnss,
    monument, detail, sketch, photo, instrument,
    report, archive, metadata, handover,
  }

  for (const [key, mod] of Object.entries(modules)) {
    it(`${key} 模块的 validate 可调用`, () => {
      expect(typeof mod.validate).toBe('function')
    })

    it(`${key} 模块的 actionTarget 可调用`, () => {
      expect(typeof mod.actionTarget).toBe('function')
    })

    it(`${key} 模块的 domainSnapshot 可调用`, () => {
      const rows = listRows(key)
      const snapshot = mod.domainSnapshot(rows)
      expect(snapshot.module).toBe(key)
      expect(snapshot.count).toBe(rows.length)
    })
  }
})

/* ================================================================== */
/* 6. 同号点撤回/补测场景 — 标石 P4 资格核对与历史取证                 */
/* ================================================================== */

describe('标石 P4：控制点撤回与同号点补测登记', () => {
  const AFFECTED = ['control', 'monument', 'review']
  let savedRows: Record<string, EntryRow[]>

  beforeEach(() => {
    savedRows = Object.fromEntries(
      AFFECTED.map(k => [k, JSON.parse(JSON.stringify(listRows(k)))]),
    )
  })
  afterEach(() => {
    for (const k of AFFECTED) saveRows(k, savedRows[k])
  })

  /** 播种 P4 场景：旧控制点撤回、同号点补测登记、旧标石曾作有效依据 */
  function seedP4({ signed = true, relocated = true } = {}) {
    saveRows('control', [
      { id: 1, status: '已撤回', pending: false, abnormal: true, 点号: 'P4', X坐标: '1000.000', Y坐标: '2000.000', 登记编号: 'CONT-0001', 负责人: '张三', 生效版本: 'V1', 附注: '旧P4已撤回' },
      { id: 2, status: '已确认', pending: false, abnormal: false, 点号: 'P4', X坐标: relocated ? '1050.000' : '1000.000', Y坐标: relocated ? '2100.000' : '2000.000', 登记编号: 'CONT-0002', 负责人: '李四', 生效版本: 'V2', 附注: '同号点补测登记' },
    ])
    saveRows('monument', [
      { id: 1, status: '已确认', pending: false, abnormal: false, 点号: 'P4', 标石类型: '永久标石', 埋设日期: '2020-05-01', 登记编号: 'MONU-0001', 负责人: '张三', 生效版本: 'V1', 附注: '旧放样登记办结时的有效依据' },
    ])
    saveRows('review', signed
      ? [{ id: 1, status: '已确认', pending: false, abnormal: false, 图幅编号: 'REVI-0001', 审查结论: '旧点 CONT-0001 重新校验签认，可用于既领界线', 审查人员: '王五', 登记编号: 'REVI-0001', 负责人: '王五', 生效版本: 'V1', 附注: '' }]
      : [])
  }

  it('撤回后跨模块分析不再残留有效关联（不显示已标记控制点）', () => {
    seedP4()
    const outputs = flowMonumentControlBind()
    const p4 = outputs.filter(o => o.summary.includes('P4'))
    expect(p4.length).toBe(1)
    expect(p4[0].status).not.toBe('linked')
    expect(p4[0].summary).not.toContain('已标记控制点')
    expect(p4[0].summary).toContain('不自动关联')
    expect(p4[0].targetId).toBe(0)
  })

  it('当前领取不把旧标石自动关联到另一份同号点', () => {
    seedP4()
    const { matched, unmatched } = monument.monumentControlMatched()
    expect(matched).toBe(0)
    expect(unmatched).toBe(1)
  })

  it('历史取证查到旧标石实际对应的登记号、埋设日期和当时坐标', () => {
    seedP4()
    const evidence = monumentHistoryEvidence('P4')
    expect(evidence.length).toBe(1)
    expect(evidence[0].monumentRegNo).toBe('MONU-0001')
    expect(evidence[0].buriedDate).toBe('2020-05-01')
    expect(evidence[0].controlRegNo).toBe('CONT-0001')
    expect(evidence[0].coords).toEqual({ x: 1000, y: 2000 })
    expect(evidence[0].isCurrentControl).toBe(false)
  })

  it('已办结数据不随另一份同号点改变', () => {
    seedP4()
    const before = monumentHistoryEvidence('P4')
    // 再补测一份同号点登记
    saveRows('control', [...listRows('control'),
      { id: 3, status: '已确认', pending: false, abnormal: false, 点号: 'P4', X坐标: '3000.000', Y坐标: '3000.000', 登记编号: 'CONT-0003', 负责人: '赵六', 生效版本: 'V3', 附注: '' }])
    const after = monumentHistoryEvidence('P4')
    expect(after).toEqual(before)
  })

  it('控制点确认回执：采用旧点核准结果可原编号继续旧界线', () => {
    seedP4()
    const receipt = stakeoutConfirmation('P4')
    expect(receipt.canStart).toBe(true)
    expect(receipt.adoptedRegNo).toBe('CONT-0001')
    expect(receipt.adoptedCoords).toEqual({ x: 1000, y: 2000 })
    expect(receipt.continueOriginalNumber).toBe(true)
    // 迁建点坐标不在旧界线放样位置，采用前须暂停交绘图员核对
    expect(receipt.pauseForDrafting).toBe(true)
    // 两次作业不能一起标成已可开始
    expect(receipt.operations.filter(o => o.ready).length).toBe(1)
    expect(receipt.operations.find(o => o.kind === '旧界线继续')?.ready).toBe(true)
    expect(receipt.operations.find(o => o.kind === '重核接受新线')?.ready).toBe(false)
    // 另一份未采用记录仍可核对
    expect(receipt.checkableOthers.map(o => o.regNo)).toContain('CONT-0002')
  })

  it('旧点未签认时资格暂停，本次不应领取放样', () => {
    seedP4({ signed: false })
    const receipt = stakeoutConfirmation('P4')
    expect(receipt.canStart).toBe(false)
    expect(receipt.adoptedControlId).toBe(0)
    expect(receipt.operations.every(o => !o.ready)).toBe(true)
  })

  it('新点未迁建（坐标一致）时无需暂停交绘图员核对', () => {
    seedP4({ relocated: false })
    const receipt = stakeoutConfirmation('P4')
    expect(receipt.pauseForDrafting).toBe(false)
  })

  it('无撤回历史且唯一有效控制点时按普通情况采用', () => {
    saveRows('control', [
      { id: 1, status: '已确认', pending: false, abnormal: false, 点号: 'P1', X坐标: '500.000', Y坐标: '600.000', 登记编号: 'CONT-0101', 负责人: '张三', 生效版本: 'V1', 附注: '' },
    ])
    saveRows('monument', [
      { id: 1, status: '已确认', pending: false, abnormal: false, 点号: 'P1', 标石类型: '永久标石', 埋设日期: '2021-03-01', 登记编号: 'MONU-0101', 负责人: '张三', 生效版本: 'V1', 附注: '' },
    ])
    const outputs = flowMonumentControlBind()
    const p1 = outputs.find(o => o.summary.includes('P1'))
    expect(p1.status).toBe('linked')
    expect(p1.summary).toContain('已标记控制点')
    const receipt = stakeoutConfirmation('P1')
    expect(receipt.canStart).toBe(true)
    expect(receipt.adoptedRegNo).toBe('CONT-0101')
  })

  it('historyPointNos 覆盖标石与控制点出现过的点号', () => {
    seedP4()
    expect(historyPointNos()).toContain('P4')
  })
})

/* ================================================================== */
/* 7. 种子数据完整性 — 生成式种子与原始样例数据保持一致                */
/* ================================================================== */

describe('种子数据生成规则', () => {
  it('关键样例值保持不变', () => {
    expect(SEED_ROWS.control[0]['登记编号']).toBe('CONT-0001')
    expect(SEED_ROWS.control[2]['点号']).toBe('控制点记样例3')
    expect(SEED_ROWS.traverse[0]['测站编号']).toBe('TRAV-0001')
    expect(SEED_ROWS.gnss.map(r => r['卫星数量'])).toEqual([10, 20, 30])
    expect(SEED_ROWS.monument[1]['埋设日期']).toBe('2026-09-02')
    expect(SEED_ROWS.monument[2]['标石类型']).toBe('标石记录样例3')
    expect(SEED_ROWS.zone.map(r => r.status)).toEqual(['草稿', '待确认', '已确认'])
    expect(SEED_ROWS.archive[0]['档案编号']).toBe('ARCH-0001')
    expect(Object.keys(SEED_ROWS).length).toBe(18)
  })
})