import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recordThreadRoot, citedSummary, reviewRequest} from '../plugins/course-insights/src/market-review.ts'
import type {ResearchSource} from '../src/shared/research'
import {courseReviewQuestion} from '../src/shared/course-summary.ts'

test('market results retain actual teaching experience and reject sale threads, search-only hits, questions and invented quotes', () => {
    const post = (id: number, holeId: number, snippet: string): ResearchSource => ({
        id: 'C' + id, source: 'campus', title: '树洞', snippet, holeId, floorId: id,
        threadRead: true, publishedAt: null, truncated: false,
    })
    const sources = [post(1, 10, '数据结构这门课怎么样？'), post(2, 10, '老师发的笔记很清楚。'),
        post(3, 11, '期末救命包，一杯奶茶，想要小窗'), post(4, 11, '给分很松。'),
        post(5, 10, '给分很好吗？'), post(6, 12, '课堂例子很多。'), post(7, 10, '期末笔记5r'),
        {...post(8, 10, '讨论课很有趣。'), threadRead: false}]
    const roots = new Map<number, string>()
    for (const [offset, id, first] of [[0, 10, 'C1'], [0, 11, 'C3'], [30, 12, 'C6']]) {
        recordThreadRoot(roots, {name: 'read_campus_thread', rawResponse: {offset, rawCount: 1, thread: {id}, results: [{id: first}]}}, sources)
    }
    const lines = ['授课：笔记清楚 [C2]', '给分：给分很松 [C4]', '授课：例子很多 [C6]', '资料推介 [C7]', '其他 [C8]', '无来源的判断']
    assert.deepEqual(citedSummary(lines.join('\n'), sources, roots), [lines[0]])
    assert.match(reviewRequest('数据结构', '冷思阳'), /教师简称/)
    assert.equal(courseReviewQuestion({course: '改革开放史', teacher: ''}), '请整理《改革开放史》的综合评分、考核、签到、作业和给分情况。')
})

