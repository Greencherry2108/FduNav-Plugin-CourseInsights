import type {CourseInsightReport} from '../../shared/course-search'
import {courseSummaryRows} from '../../shared/course-summary'

export function CourseSummary({report}: {report: CourseInsightReport}) {
    const sources = new Map(report.sources.map(source => [source.id, source]))
    return <section className="course-insights" aria-label="课程评价汇总">
        {!report.cards.length && <p>已读取的材料中暂无可展示的评价依据。</p>}
        {report.cards.map(card => {
            const ids = new Set(card.findings.flatMap(item => item.evidenceIds))
            return <article className="course-panel course-insight-card" key={card.course + '/' + card.teacher}>
                <h3>{card.course}{card.teacher ? ' · ' + card.teacher : '（教师未确认）'}</h3>
                <dl className="course-insight-facts">{courseSummaryRows(card).map(row => <div key={row.label}>
                    <dt>{row.label}</dt><dd>{row.text}</dd></div>)}</dl>
                {!!ids.size && <details><summary>查看评价依据</summary>{report.evidence.filter(item => ids.has(item.id)).map(item =>
                    <blockquote key={item.id}>{item.quote}<footer>{sources.get(item.sourceId)?.title} · {item.kind === 'hearsay' ? '转述' : '亲历'}</footer></blockquote>)}</details>}
            </article>
        })}
        <details><summary>检索范围{report.warnings.length ? '（覆盖有限）' : ''}</summary>
            <p>已分析 {report.coverage.analyzedSources} 条材料，检索了 {report.coverage.threads} 个帖子。</p>
            {report.warnings.map(text => <p key={text}>{text}</p>)}
        </details>
    </section>
}
