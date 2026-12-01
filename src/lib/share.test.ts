import { describe, expect, it } from 'vitest'
import { formatShare } from './share'

describe('formatShare', () => {
  it('builds a Chinese snippet with theme, title, task, and twist', () => {
    const text = formatShare('亲子', {
      id: 'qz-01',
      theme: 'qinzi',
      tag: '脑洞剧场',
      title: '枕头山探险',
      task: '把枕头堆成小山。',
      twist: '用手电筒投出今晚的星座。',
    })

    expect(text).toBe(
      ['【时间盲盒 · 亲子】', '枕头山探险', '把枕头堆成小山。', '彩蛋：用手电筒投出今晚的星座。', '——让生活跳出原有的轨迹'].join(
        '\n',
      ),
    )
  })
})
