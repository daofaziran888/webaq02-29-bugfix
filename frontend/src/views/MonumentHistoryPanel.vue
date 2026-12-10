<template>
  <div class="history-panel" data-testid="history-panel">
    <div class="history-head">
      <h3>标石历史取证</h3>
      <label class="history-picker">
        <span>点号</span>
        <select v-model="selectedPoint" data-testid="history-point">
          <option v-for="point in pointNos" :key="point" :value="point">{{ point }}</option>
        </select>
      </label>
    </div>

    <table class="data-table" data-testid="history-evidence">
      <thead>
        <tr>
          <th>标石登记编号</th>
          <th>标石类型</th>
          <th>埋设日期</th>
          <th>当时控制点登记编号</th>
          <th>当时坐标</th>
          <th>该控制点当前状态</th>
          <th>是否当前有效版本</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in evidence" :key="item.monumentId" :data-testid="`evidence-${item.monumentId}`">
          <td>{{ item.monumentRegNo || '—' }}</td>
          <td>{{ item.monumentType || '—' }}</td>
          <td>{{ item.buriedDate || '—' }}</td>
          <td>{{ item.controlRegNo || '—' }}</td>
          <td>{{ item.coords ? `${item.coords.x}, ${item.coords.y}` : '—' }}</td>
          <td>{{ item.controlStatus || '—' }}</td>
          <td>{{ item.controlId === 0 ? '—' : item.isCurrentControl ? '是' : '否' }}</td>
        </tr>
        <tr v-if="!evidence.length">
          <td colspan="7" class="empty-state">该点号暂无标石登记，无历史可取证据</td>
        </tr>
      </tbody>
    </table>

    <section class="receipt" data-testid="stakeout-receipt">
      <h4>控制点确认回执</h4>
      <p class="receipt-verdict" :data-can-start="receipt.canStart ? 'yes' : 'no'">
        本次{{ receipt.canStart ? '应领取放样，旧界线可以开工' : '不应领取放样，旧界线暂不能开工' }}
      </p>
      <p v-if="receipt.adoptedControlId">
        采用点位：{{ receipt.adoptedRegNo }}
        <template v-if="receipt.adoptedCoords">（{{ receipt.adoptedCoords.x }}, {{ receipt.adoptedCoords.y }}）</template>
        <template v-if="receipt.continueOriginalNumber">，可按原编号继续旧界线</template>
      </p>
      <p v-if="receipt.pauseForDrafting" class="receipt-warning">
        迁建点坐标不在旧界线放样位置，采用前须暂停原作业并交绘图员核对
      </p>
      <ul class="receipt-messages">
        <li v-for="(message, i) in receipt.messages" :key="i">{{ message }}</li>
      </ul>
      <table class="data-table" data-testid="stakeout-operations">
        <thead>
          <tr><th>作业</th><th>采用登记编号</th><th>是否已可开始</th><th>说明</th></tr>
        </thead>
        <tbody>
          <tr v-for="op in receipt.operations" :key="op.kind" :data-ready="op.ready ? 'yes' : 'no'">
            <td>{{ op.kind }}</td>
            <td>{{ op.regNo || '—' }}</td>
            <td>{{ op.ready ? '已可开始' : '未可开始' }}</td>
            <td>{{ op.note }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="receipt.checkableOthers.length" class="receipt-others">
        未采用仍可核对：
        <span v-for="other in receipt.checkableOthers" :key="other.controlId" class="other-item">
          {{ other.regNo }}（{{ other.note }}）
        </span>
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import {
  historyPointNos,
  monumentHistoryEvidence,
  stakeoutConfirmation,
} from '@/domain/monument-history'

const pointNos = historyPointNos()
const selectedPoint = ref(pointNos[0] ?? '')

const evidence = computed(() =>
  selectedPoint.value ? monumentHistoryEvidence(selectedPoint.value) : [],
)
const receipt = computed(() => stakeoutConfirmation(selectedPoint.value))
</script>
