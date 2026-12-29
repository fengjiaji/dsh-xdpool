/**
 * 模型行与 dsh-workbuddy-account 对齐（用户反馈「把 XD Pool 复刻成一样的效果」）。
 *
 * 参考实现把两件事分开：
 *   名字  = `名称 · xN.NN`（零价也写 `x0.00`，绝不写「免费」）
 *   促销  = 宿主 `badge: { text, tone }`，由 composer 自己画胶囊
 *
 * 旧实现把促销文案塞进名字里，于是 `multiplier: 0` + `badge:限时免费` 的
 * `hy4.1-flash` 渲染成「免费 · 限时免费」，和同名的付费孪生行「· x0.03」放在
 * 一起就出现了「同名两条、一条倍率重影」的观感。
 */

import { describe, expect, it } from 'vitest'
import { createWorkBuddyAdapter } from '../src/adapter.ts'
import { WorkBuddyCatalog } from '../src/catalog.ts'

const fakeShim = {
  baseUrl: () => 'http://127.0.0.1:9',
  token: () => 'loopback-secret',
}

const ROWS = [
  {
    id: 'hy4.1-flash',
    name: 'Hy4.1 flash',
    contextWindow: 128_000,
    maxOutputTokens: 8_192,
    multiplier: 0,
    supportsImages: true,
    tags: ['badge:限时免费:#FF0000'],
  },
  {
    id: 'hy4.1-flash-paid',
    name: 'Hy4.1 flash',
    contextWindow: 128_000,
    maxOutputTokens: 8_192,
    multiplier: 0.03,
    supportsImages: true,
  },
  {
    id: 'glm-5.2',
    name: 'GLM-5.2',
    contextWindow: 128_000,
    maxOutputTokens: 8_192,
    multiplier: 0.79,
    supportsImages: false,
    tags: ['badge:夜间折扣:#33FF33'],
  },
  {
    id: 'hy4flash',
    name: 'Hy4 flash',
    contextWindow: 128_000,
    maxOutputTokens: 8_192,
    multiplier: 0.03,
    supportsImages: false,
    tags: ['badge:new:#FF00FF'],
  },
  {
    id: 'no-rate',
    name: 'No Rate',
    contextWindow: 8_192,
    maxOutputTokens: 1_024,
    supportsImages: false,
  },
]

function rowsById(): Map<string, { name: string; badge?: { text: string; tone: string } }> {
  const catalog = new WorkBuddyCatalog()
  catalog.update(ROWS as never)
  const adapter = createWorkBuddyAdapter({ shim: fakeShim, catalog } as never)
  const out = new Map<string, { name: string; badge?: { text: string; tone: string } }>()
  for (const model of adapter.buildModels() as unknown as {
    id: string
    name: string
    badge?: { text: string; tone: string }
  }[]) {
    out.set(model.id, { name: model.name, badge: model.badge })
  }
  return out
}

describe('模型行 = 名称 · xN.NN + 宿主 badge', () => {
  it('零价行写 x0.00，促销文案只在 badge 里出现一次', () => {
    const row = rowsById().get('hy4.1-flash')
    expect(row?.name).toBe('Hy4.1 flash · x0.00')
    expect(row?.badge).toEqual({ text: '限时免费', tone: 'warning' })
  })

  it('同名付费孪生行只有倍率、没有促销胶囊', () => {
    const row = rowsById().get('hy4.1-flash-paid')
    expect(row?.name).toBe('Hy4.1 flash · x0.03')
    expect(row?.badge).toBeUndefined()
  })

  it('夜间折扣是 info 胶囊，名字里不重复', () => {
    const row = rowsById().get('glm-5.2')
    expect(row?.name).toBe('GLM-5.2 · x0.79')
    expect(row?.badge).toEqual({ text: '夜间折扣', tone: 'info' })
  })

  it('未知促销标签原样显示为 info 胶囊', () => {
    const row = rowsById().get('hy4flash')
    expect(row?.name).toBe('Hy4 flash · x0.03')
    expect(row?.badge).toEqual({ text: 'new', tone: 'info' })
  })

  it('目录没有报倍率时名字保持原样、也不造胶囊', () => {
    const row = rowsById().get('no-rate')
    expect(row?.name).toBe('No Rate')
    expect(row?.badge).toBeUndefined()
  })
})
