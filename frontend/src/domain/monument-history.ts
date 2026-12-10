/**
 * 标石历史取证 — 同号点撤回 / 补测场景下的时点资料与放样资格确认
 *
 * 背景：某点号（如 P4）的标石曾在旧放样登记办结时作为有效依据；之后控制点撤回，
 * 又有同号点补测登记。本模块回答两类问题：
 *
 * 1. 历史取证：历史已办放样仍要查到这份旧标石实际对应的登记号、埋设日期和当时坐标。
 *    已办结的数据不随另一份同号点改变 —— 每次标石登记只对应它当时的控制点登记。
 * 2. 当前领取：不能把旧标石自动关联到另一份同号点。控制点确认回执只记录真正采用的
 *    有资格点位，并显示成实际可以开展的那一次合格作业。
 */

import { listRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'

/* ------------------------------------------------------------------ */
/* 类型定义                                                           */
/* ------------------------------------------------------------------ */

/** 一次标石登记在办结时点对应的控制点资料 */
export interface MonumentEvidence {
  /** 标石记录 id */
  monumentId: number
  /** 点号 */
  pointNo: string
  /** 标石登记编号 */
  monumentRegNo: string
  /** 标石类型 */
  monumentType: string
  /** 埋设日期 */
  buriedDate: string
  /** 标石记录当前状态 */
  monumentStatus: string
  /** 当时对应的控制点记录 id（0 表示当时无控制点登记） */
  controlId: number
  /** 当时对应的控制点登记编号 */
  controlRegNo: string
  /** 当时坐标（该次控制点登记的坐标资料） */
  coords: { x: number; y: number } | null
  /** 该控制点记录当前状态（已办结的历史记录状态不再回写） */
  controlStatus: string
  /** 该控制点记录是否仍是当前有效（已确认）版本 */
  isCurrentControl: boolean
}

/** 放样确认中的一次可开展作业 */
export interface StakeoutOperation {
  /** 作业种类：旧界线继续办理 | 重核接受新线 */
  kind: '旧界线继续' | '重核接受新线'
  /** 是否已可开始（同一申请下两次作业不能一起标成已可开始） */
  ready: boolean
  /** 该作业采用的控制点记录 id */
  controlId: number
  /** 该作业采用的控制点登记编号 */
  regNo: string
  /** 说明 */
  note: string
}

/** 控制点确认回执 — 经办据此确认本次是否应领取放样 */
export interface StakeoutReceipt {
  /** 点号 */
  pointNo: string
  /** 旧界线现在能否开工 */
  canStart: boolean
  /** 真正采用的有资格点位记录 id（0 表示本次没有可采用点位） */
  adoptedControlId: number
  /** 采用点位的登记编号 */
  adoptedRegNo: string
  /** 采用点位的坐标资料 */
  adoptedCoords: { x: number; y: number } | null
  /** 现场组本次可否按原编号继续旧界线 */
  continueOriginalNumber: boolean
  /** 采用迁建点需先暂停原作业并交绘图员核对后再发 */
  pauseForDrafting: boolean
  /** 同一申请下的各次作业（至多一次标为已可开始） */
  operations: StakeoutOperation[]
  /** 未采用但仍可核对的控制点记录 */
  checkableOthers: { controlId: number; regNo: string; note: string }[]
  /** 回执说明 */
  messages: string[]
}

/* ------------------------------------------------------------------ */
/* 内部工具                                                           */
/* ------------------------------------------------------------------ */

function byId(a: EntryRow, b: EntryRow): number {
  return Number(a.id) - Number(b.id)
}

function parseCoords(row: EntryRow | undefined): { x: number; y: number } | null {
  if (!row) return null
  const x = parseFloat(String(row['X坐标']))
  const y = parseFloat(String(row['Y坐标']))
  if (isNaN(x) || isNaN(y)) return null
  return { x, y }
}

/**
 * 找到某次标石登记在办结时点实际对应的控制点登记。
 *
 * 配对规则（已办结数据不随另一份同号点改变）：
 * 1. 生效版本一致且唯一的控制点登记优先 —— 版本资料直接对应；
 * 2. 否则按登记顺序配对：第 n 次标石登记对应第 n 次同号控制点登记，
 *    同号点补测登记依次对应，旧标石不会因新登记而改挂。
 */
function contemporaryControl(
  monument: EntryRow,
  sameNoMonuments: EntryRow[],
  sameNoControls: EntryRow[],
): EntryRow | undefined {
  const version = String(monument['生效版本'] ?? '').trim()
  if (version) {
    const byVersion = sameNoControls.filter(c => String(c['生效版本'] ?? '').trim() === version)
    if (byVersion.length === 1) return byVersion[0]
  }
  if (sameNoControls.length === 0) return undefined
  const index = sameNoMonuments.findIndex(m => Number(m.id) === Number(monument.id))
  const clamped = Math.min(Math.max(index, 0), sameNoControls.length - 1)
  return sameNoControls[clamped]
}

/** 内业签认：已确认的内业审查结论/图幅引用了该控制点登记编号或点号 */
function hasOfficeSignOff(control: EntryRow, reviews: EntryRow[]): boolean {
  const regNo = String(control['登记编号'] ?? '')
  const pointNo = String(control['点号'] ?? '')
  return reviews.some((r) => {
    const conclusion = String(r['审查结论'] ?? '')
    const sheet = String(r['图幅编号'] ?? '')
    return (regNo !== '' && (conclusion.includes(regNo) || sheet.includes(regNo)))
      || (pointNo !== '' && conclusion.includes(pointNo))
  })
}

/* ------------------------------------------------------------------ */
/* 历史取证                                                           */
/* ------------------------------------------------------------------ */

/**
 * 某点号的标石历史取证：每次标石登记对应的登记号、埋设日期和当时坐标。
 * 后补测的同号点不会改变已办结登记对应的资料。
 */
export function monumentHistoryEvidence(pointNo: string): MonumentEvidence[] {
  const monuments = listRows('monument')
    .filter(m => String(m['点号']) === pointNo)
    .sort(byId)
  const controls = listRows('control')
    .filter(c => String(c['点号']) === pointNo)
    .sort(byId)

  return monuments.map((mon) => {
    const control = contemporaryControl(mon, monuments, controls)
    return {
      monumentId: Number(mon.id),
      pointNo,
      monumentRegNo: String(mon['登记编号'] ?? ''),
      monumentType: String(mon['标石类型'] ?? ''),
      buriedDate: String(mon['埋设日期'] ?? ''),
      monumentStatus: String(mon.status),
      controlId: control ? Number(control.id) : 0,
      controlRegNo: control ? String(control['登记编号'] ?? '') : '',
      coords: parseCoords(control),
      controlStatus: control ? String(control.status) : '',
      isCurrentControl: control?.status === '已确认',
    }
  })
}

/** 全部有点号历史可取证的点号列表（标石或控制点出现过的点号） */
export function historyPointNos(): string[] {
  const seen = new Set<string>()
  for (const row of listRows('monument')) seen.add(String(row['点号']))
  for (const row of listRows('control')) seen.add(String(row['点号']))
  return [...seen].sort()
}

/* ------------------------------------------------------------------ */
/* 当前领取资格 — 控制点确认回执                                       */
/* ------------------------------------------------------------------ */

/**
 * 控制点确认回执：经办提交同一次尚未开工的放样确认（未选定点位版本）时，
 * 系统按资格核对结果给出本次实际可以开展的那一次合格作业。
 *
 * 规则要点：
 * - 控制点撤回后，旧登记的普通放样资格已暂停；经内业签认重新校验后，
 *   恢复的资格仅限既领的那条旧界线。
 * - 同号新点补测登记不能自动接过旧标石的资格；新点独立签认允许开启核对，
 *   但新坐标对应另一条需要复核的线位。
 * - 仍采用旧点核准结果时，现场组本次可以原编号继续旧界线；
 *   若采用有效迁建点，新坐标已不在旧界线的放样位置，原作业要先暂停
 *   并交绘图员核对后再发。
 * - 旧界线继续办理与重核接受新线都需要相应受理记录，不能把两次作业
 *   一起标成已可开始；回执只记录真正采用的有资格点位。
 */
export function stakeoutConfirmation(pointNo: string): StakeoutReceipt {
  const controls = listRows('control')
    .filter(c => String(c['点号']) === pointNo)
    .sort(byId)
  const active = controls.filter(c => c.status === '已确认')
  const withdrawn = controls.filter(c => c.status === '已撤回')
  const reviews = listRows('review').filter(r => r.status === '已确认')
  const evidence = monumentHistoryEvidence(pointNo)

  const messages: string[] = []
  const operations: StakeoutOperation[] = []
  const checkableOthers: StakeoutReceipt['checkableOthers'] = []

  // 旧点：历史已办放样实际依据的控制点（旧标石当时对应的登记），否则取最早的撤回登记
  const historicalControlId = evidence.length > 0 ? evidence[0].controlId : 0
  const oldControl = controls.find(c => Number(c.id) === historicalControlId)
    ?? withdrawn[0]
  // 新点：旧点之外当前有效的同号补测登记
  const newControl = active.find(c => !oldControl || Number(c.id) !== Number(oldControl.id))

  const oldSigned = oldControl ? hasOfficeSignOff(oldControl, reviews) : false
  const newSigned = newControl ? hasOfficeSignOff(newControl, reviews) : false

  let adoptedControlId = 0
  let adoptedRegNo = ''
  let adoptedCoords: { x: number; y: number } | null = null
  let canStart = false
  let continueOriginalNumber = false
  let pauseForDrafting = false

  if (controls.length === 0) {
    messages.push(`点号 ${pointNo} 没有控制点登记，本次不应领取放样`)
  } else if (withdrawn.length === 0 && active.length === 1) {
    // 无撤回历史且唯一有效：普通情况，直接采用有效点
    adoptedControlId = Number(active[0].id)
    adoptedRegNo = String(active[0]['登记编号'] ?? '')
    adoptedCoords = parseCoords(active[0])
    canStart = true
    continueOriginalNumber = true
    messages.push(`控制点 ${pointNo}（${adoptedRegNo}）资格有效，本次可领取放样`)
    operations.push({
      kind: '旧界线继续',
      ready: true,
      controlId: adoptedControlId,
      regNo: adoptedRegNo,
      note: '资格有效，可按原编号开展作业',
    })
  } else {
    // 存在撤回历史：旧登记普通放样资格已暂停，不能自动关联另一份同号点
    if (oldControl) {
      const oldRegNo = String(oldControl['登记编号'] ?? '')
      if (oldControl.status === '已确认') {
        messages.push(`旧控制点 ${oldRegNo} 仍为有效登记`)
      } else if (oldSigned) {
        messages.push(`旧控制点 ${oldRegNo} 经内业签认重新校验，恢复的资格仅限既领的旧界线`)
      } else {
        messages.push(`旧控制点 ${oldRegNo} 已撤回，普通放样资格暂停，需内业签认重新校验`)
      }
    }
    if (newControl) {
      const newRegNo = String(newControl['登记编号'] ?? '')
      messages.push(newSigned
        ? `同号新点 ${newRegNo} 独立校验已签认，允许开启核对；其坐标对应另一条需要复核的线位`
        : `同号新点 ${newRegNo} 已补测登记，旧标石资格不自动关联到该点`)
    }

    // 采用判定：经办未提交选定点位版本时，只能采用资格覆盖旧界线的点位
    const oldUsable = !!oldControl
      && (oldControl.status === '已确认' || oldSigned)
    if (oldUsable && oldControl) {
      adoptedControlId = Number(oldControl.id)
      adoptedRegNo = String(oldControl['登记编号'] ?? '')
      adoptedCoords = parseCoords(oldControl)
      canStart = true
      continueOriginalNumber = true
      messages.push(`仍采用旧 ${pointNo} 核准结果，现场组本次可以原编号继续旧界线`)
    } else {
      messages.push(`旧 ${pointNo} 资格未恢复，本次不应领取放样`)
    }

    // 迁建判定：新点坐标已不在旧界线的放样位置时，采用新点须先暂停并交绘图员核对
    const oldCoords = oldControl ? parseCoords(oldControl) : null
    const newCoords = newControl ? parseCoords(newControl) : null
    const relocated = !!newControl && !!oldCoords && !!newCoords
      && (oldCoords.x !== newCoords.x || oldCoords.y !== newCoords.y)
    if (relocated) {
      pauseForDrafting = true
      messages.push(`迁建 ${pointNo} 新坐标已不在旧界线的放样位置，若核验采用须先暂停原作业并交绘图员核对后再发`)
    }

    // 受理记录：两次作业不能一起标成已可开始，只有实际采用的那次合格作业标为可开始
    operations.push({
      kind: '旧界线继续',
      ready: canStart,
      controlId: adoptedControlId,
      regNo: adoptedRegNo,
      note: canStart ? '采用旧点核准结果，本次可开工' : '旧点资格未恢复，不可开工',
    })
    if (newControl) {
      operations.push({
        kind: '重核接受新线',
        ready: false,
        controlId: Number(newControl.id),
        regNo: String(newControl['登记编号'] ?? ''),
        note: relocated
          ? '新坐标对应另一条需要复核的线位，须交绘图员核对后另行受理'
          : '需单独受理记录，本次不随旧界线一起开始',
      })
    }
  }

  // 未采用但仍可核对的记录
  for (const control of controls) {
    if (Number(control.id) === adoptedControlId) continue
    checkableOthers.push({
      controlId: Number(control.id),
      regNo: String(control['登记编号'] ?? ''),
      note: control.status === '已撤回'
        ? '已撤回登记，留作历史核对'
        : '本次未采用，仍可核对',
    })
  }

  return {
    pointNo,
    canStart,
    adoptedControlId,
    adoptedRegNo,
    adoptedCoords,
    continueOriginalNumber,
    pauseForDrafting,
    operations,
    checkableOthers,
    messages,
  }
}
