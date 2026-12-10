import { createRouter, createWebHistory } from 'vue-router'

import WorkbenchView from '@/views/WorkbenchView.vue'

// 运营概览按需加载：直接进入模块工作台时不传输概览脚本
const Overview = () => import('@/views/Overview.vue')

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
