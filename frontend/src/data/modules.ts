import type { ModuleMeta } from './types'

// 工作台从此处读取各模块的字段、状态和可执行操作。
// name 与 entity 一致、actions 与 actionTargets 键序一致，统一由下方派生，避免重复登记。
// 各模块共用同一组状态流转，集中声明避免重复传输
const COMMON_STATUSES = ["草稿", "待确认", "已确认", "已撤回"]
// 各模块字段的后四项相同：登记编号、负责人、生效版本、附注
const COMMON_TAIL_FIELDS = ["登记编号", "负责人", "生效版本", "附注"]

const RAW_MODULES: (Omit<ModuleMeta, 'name' | 'actions' | 'hold' | 'statuses'> & { hold?: ModuleMeta['hold'] })[] = [
  {
    key: "zone",
    entity: "测区登记",
    desc: "测量员核对测区名称与坐标范围后登记。",
    fields: ["测区名称", "坐标范围", "作业日期"],
    actionTargets: {"登记测区": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["测区总数", "待确认测区", "已确认测区"],
  },
  {
    key: "control",
    entity: "控制点记",
    desc: "测量员记录点号与坐标值。",
    fields: ["点号", "X坐标", "Y坐标"],
    actionTargets: {"记录点号": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["控制点数", "待确认点数", "已确认点数"],
  },
  {
    key: "leveling",
    entity: "水准观测",
    desc: "观测员记录起点号与高差值。",
    fields: ["起点号", "终点号", "高差值"],
    actionTargets: {"记录观测": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["观测记录数", "待确认观测", "已确认观测"],
  },
  {
    key: "traverse",
    entity: "导线记录",
    desc: "观测员记录测站编号与前视点。",
    fields: ["测站编号", "前视点", "水平角"],
    actionTargets: {"记录导线": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["导线记录数", "待确认导线", "已确认导线"],
  },
  {
    key: "detail",
    entity: "碎部点记",
    desc: "绘图员记录点号与地物名称。",
    fields: ["点号", "地物名称", "连接关系"],
    actionTargets: {"记录碎部": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["碎部点数", "待确认碎部", "已确认碎部"],
  },
  {
    key: "sketch",
    entity: "外业草图",
    desc: "绘图员填写图幅编号与草图名称。",
    fields: ["图幅编号", "草图名称", "绘制人员"],
    actionTargets: {"绘制草图": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["草图总数", "待确认草图", "已确认草图"],
  },
  {
    key: "gnss",
    entity: "卫星定位",
    desc: "接收员记录点号与卫星数量。",
    fields: ["点号", "卫星数量", "定位精度"],
    actionTargets: {"记录定位": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["定位记录数", "待确认定位", "已确认定位"],
  },
  {
    key: "photo",
    entity: "实地拍照",
    desc: "拍照员记录照片编号与拍摄对象。",
    fields: ["照片编号", "拍摄对象", "拍摄方位"],
    actionTargets: {"记录照片": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["照片总数", "待确认照片", "已确认照片"],
  },
  {
    key: "instrument",
    entity: "仪器台账",
    desc: "管理员记录仪器编号与检定日期。",
    fields: ["仪器编号", "检定日期", "精度等级"],
    actionTargets: {"登记仪器": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["仪器总数", "待确认仪器", "已确认仪器"],
  },
  {
    key: "monument",
    entity: "标石记录",
    desc: "测量员记录点号与标石类型。",
    fields: ["点号", "标石类型", "埋设日期"],
    actionTargets: {"记录标石": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["标石记录数", "待确认标石", "已确认标石"],
  },
  {
    key: "transform",
    entity: "坐标转换",
    desc: "内业员记录源坐标系与转换参数。",
    fields: ["源坐标系", "目标系", "转换参数"],
    actionTargets: {"执行转换": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["转换记录数", "待确认转换", "已确认转换"],
  },
  {
    key: "boundary",
    entity: "界址记录",
    desc: "测绘员记录界址点号与边长距离。",
    fields: ["界址点号", "相邻宗地", "边长距离"],
    actionTargets: {"记录界址": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["界址点数", "待确认界址", "已确认界址"],
  },
  {
    key: "review",
    entity: "内业审查",
    desc: "审查员核对图幅编号与审查结论。",
    fields: ["图幅编号", "审查结论", "审查人员"],
    actionTargets: {"提交审查": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["审查总数", "待审查", "已审查"],
  },
  {
    key: "report",
    entity: "测绘报告",
    desc: "项目负责人填写项目名称与提交单位。",
    fields: ["项目名称", "完成日期", "提交单位"],
    actionTargets: {"提交报告": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["报告总数", "待确认报告", "已确认报告"],
  },
  {
    key: "archive",
    entity: "成果归档",
    desc: "档案员记录档案编号与保管期限。",
    fields: ["档案编号", "归档日期", "保管期限"],
    actionTargets: {"登记归档": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["归档总数", "待归档", "已归档"],
  },
  {
    key: "calc",
    entity: "平差计算",
    desc: "内业员选择平差方法并记录闭合精度。",
    fields: ["项目编号", "平差方法", "闭合精度"],
    actionTargets: {"执行计算": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["计算总数", "待确认计算", "已确认计算"],
  },
  {
    key: "metadata",
    entity: "元数据录",
    desc: "数据员记录采用基准与比例尺。",
    fields: ["项目编号", "采用基准", "比例尺"],
    actionTargets: {"登记元数据": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["元数据总数", "待确认数据", "已确认数据"],
  },
  {
    key: "handover",
    entity: "外业交接",
    desc: "交接双方确认接手人员后办结。",
    fields: ["交出人员", "接手人员", "交接区域"],
    actionTargets: {"确认交接": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"},
    metrics: ["交接总数", "待交接", "已交接"],
  },
]

export const MODULES: ModuleMeta[] = RAW_MODULES.map((meta) => ({
  ...meta,
  name: meta.entity,
  actions: Object.keys(meta.actionTargets),
  statuses: COMMON_STATUSES,
  fields: [...meta.fields, ...COMMON_TAIL_FIELDS],
}))

export const MODULE_BY_KEY: Map<string, ModuleMeta> = new Map(
  MODULES.map((item) => [item.key, item]),
)

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) throw new Error(`没有登记名为 ${key} 的业务模块`)
  return meta
}
