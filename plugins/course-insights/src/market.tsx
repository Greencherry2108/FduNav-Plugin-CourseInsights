import {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {connectPlugin, type PluginClient} from '../../../src/plugin-sdk'
import type {Result} from '../../../src/shared/accounts'
import type {CourseQuery, CourseInsightReport} from '../../../src/shared/course-search'
import {courseReviewQuestion} from '../../../src/shared/course-summary'
import {CourseSummary} from '../../../src/renderer/src/CourseSummary'
import {CourseSearchForm} from '../../../src/renderer/src/CourseSearchForm'
import {citedSummary, recordThreadRoot, reviewRequest} from './market-review'
import '../../../src/renderer/src/styles/base.css'
import '../../../src/renderer/src/styles/course-search.css'
import './plugin.css'

function value<T>(result: Result<T>): T {
    if (!result.ok) throw new Error(result.error)
    return result.data
}

function MarketPage({client}: {client: PluginClient}) {
    const [busy, setBusy] = useState(false)
    const [status, setStatus] = useState('')
    const [error, setError] = useState('')
    const [report, setReport] = useState<CourseInsightReport | null>(null)
    const [legacy, setLegacy] = useState<{lines: string[]; warnings: string[]} | null>(null)
    const active = useRef<AbortController | null>(null)
    useEffect(() => () => active.current?.abort(), [])

    async function search({course, teacher}: CourseQuery) {
        if (active.current) return
        const controller = new AbortController()
        active.current = controller
        setBusy(true); setError(''); setReport(null); setLegacy(null); setStatus('正在准备校内检索…')
        try {
            const previous = value(await client.call('chat.get'))
            if (!previous.research.campus.loggedIn) throw new Error('请先在旦挞设置中登录，再整理课程评价。')
            controller.signal.throwIfAborted()
            const session = value(await client.call('chat.createSession'))
            if (session.username !== previous.username || session.turns.length) throw new Error('当前会话已切换，请重新查询。')
            controller.signal.throwIfAborted()
            const query = {course, teacher}
            const structured = session.courseReportVersion === 1
            const prompt = structured ? courseReviewQuestion(query) : reviewRequest(course, teacher)
            let state = value(await client.call('chat.send', prompt, {sourceMode: 'all', ...(structured ? {courseQuery: query} : {})}))
            let turnId = state.turns.find(turn => turn.user === prompt)?.id
            let retried = false
            while (true) {
                controller.signal.throwIfAborted()
                if (state.sessionId !== session.sessionId || state.username !== session.username) {
                    throw new Error('会话或账号已切换。原查询可在对应账号的 AI 对话中查看。')
                }
                if (!turnId) throw new Error('宿主未返回本次查询。')
                const turn = state.turns.find(item => item.id === turnId)
                if (!turn) throw new Error('本次查询已移除。')
                if (turn.error && structured && !retried && turn.error.includes('帖子筛选不完整')) {
                    // Older hosts can discard a whole report when the model omits a screening ID.
                    // Retry the same failed turn through the public campus research interface.
                    retried = true
                    setStatus('部分帖子筛选不完整，正在重新核对校内来源…')
                    const question = reviewRequest(course, teacher)
                    state = value(await client.call('chat.retry', turnId, question))
                    turnId = state.turns.find(item => item.user === question)?.id
                    continue
                }
                if (turn.error) throw new Error(turn.error)
                if (!state.busy || turn.finishedAt) {
                    if (turn.courseReport) {
                        setReport(turn.courseReport)
                        break
                    }
                    const roots = new Map<number, string>()
                    const warnings = [...(turn.warnings ?? [])]
                    // Inspect only the thread-read events for this query, avoiding unrelated chat traces.
                    const events = turn.trace?.filter(item => item.kind === 'tool' && item.label === '读取帖子上下文' && item.status === 'completed') ?? []
                    for (const event of events) {
                        controller.signal.throwIfAborted()
                        const result = await client.call('chat.traceEvent', turnId, event.id)
                        if (result.ok) recordThreadRoot(roots, result.data.details, state.sources)
                    }
                    const lines = citedSummary(turn.reply, state.sources, roots)
                    if (turn.truncated || turn.endReason === 'budget') warnings.push('本次检索达到宿主限制，仅展示已核对的材料。')
                    controller.signal.throwIfAborted()
                    setLegacy({lines, warnings})
                    break
                }
                setStatus(state.status || '正在阅读课评和树洞上下文…')
                await new Promise(resolve => setTimeout(resolve, 1200))
                controller.signal.throwIfAborted()
                state = value(await client.call('chat.get'))
            }
        } catch (reason) {
            if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : '查询失败，请重新整理。')
        } finally {
            active.current = null
            if (!controller.signal.aborted) setBusy(false)
        }
    }

    return <section className="course-search-page" aria-label="课程评价">
        <header className="course-search-header"><h1>课程评价</h1></header>
        <CourseSearchForm busy={busy} onSearch={search}/>
        <p className="course-fine-print">每次查询会新建一条 AI 对话，使用已登录的旦挞和已配置的模型。查询记录可在 AI 对话中查看。</p>
        {busy && <p role="status">{status}</p>}
        {error && <div role="alert" className="course-error"><p>{error}</p><button type="button" onClick={() => void client.navigate('settings.research')}>旦挞设置</button> <button type="button" onClick={() => void client.navigate('settings.llm')}>模型设置</button></div>}
        {report && <CourseSummary report={report}/>}
        {legacy && <section className="course-panel"><h2>课程评价汇总</h2>
            {legacy.lines.map((line, index) => <p key={index}>{line}</p>)}
            {!legacy.lines.length && <p>已读取的材料中暂无可展示的评价依据。</p>}
            {!!legacy.warnings.length && <details><summary>检索说明</summary>{legacy.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</details>}
        </section>}
    </section>
}

void connectPlugin().then(client => {
    const theme = () => {document.documentElement.dataset.theme = client.state.theme ?? 'auto'}
    theme()
    client.onState(theme)
    createRoot(document.getElementById('root')!).render(<MarketPage client={client}/>)
    client.ready()
})
