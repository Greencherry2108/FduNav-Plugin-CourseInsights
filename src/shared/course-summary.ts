import {courseInsightDimensions, type CourseInsightCard, type CourseInsightDimension, type CourseInsightReport, type CourseQuery} from './course-search.ts'

export function courseReviewQuestion({course, teacher}: CourseQuery) {
    return `请整理《${course}》${teacher ? '（' + teacher + '老师）' : ''}的综合评分、考核、签到、作业和给分情况。`
}

const dimensions: [CourseInsightDimension, string][] = [
    ['assessment', '考核'], ['attendance', '签到'], ['workload', '作业'], ['grading', '给分'],
    ['teaching', '授课'], ['difficulty', '难度'], ['advice', '选课建议'],
]
const scales = {assessment: '越高越宽松', workload: '越高作业越轻', difficulty: '越高越容易'}
const scoreText = (score: {average: number; count: number}) => `${score.average.toFixed(1)}/5（${score.count} 条课评）`

export function courseSummaryRows(card: CourseInsightCard) {
    const rows = [{label: '综合评分', text: card.rating ? scoreText(card.rating) : '暂无原始评分'}]
    const missing: string[] = []
    for (const [dimension, label] of dimensions) {
        const finding = card.findings.find(item => item.dimension === dimension)
        const scale = dimension === 'assessment' || dimension === 'workload' || dimension === 'difficulty' ? dimension : undefined
        const score = scale && card.dimensionRatings?.[scale]
        const parts = []
        if (score && scale) parts.push(scoreText(score) + '，' + scales[scale])
        if (finding) parts.push((finding.disputed ? '反馈有分歧：' : '') + finding.text)
        if (parts.length) rows.push({label, text: parts.join('。')})
        else if (['assessment', 'attendance', 'workload', 'grading'].includes(dimension)) missing.push(label)
    }
    if (missing.length) rows.push({label: '暂无依据', text: missing.join('、')})
    return rows
}

export function courseSummaryText(report: CourseInsightReport) {
    return report.cards.map(card => [card.course + (card.teacher ? ' · ' + card.teacher : '（教师未确认）'),
        ...courseSummaryRows(card).map(row => row.label + '：' + row.text)].join('\n')).join('\n\n') || '已读取的材料中暂无可展示的评价依据。'
}
