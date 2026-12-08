import {isMaterialSale} from '../../../src/shared/course-search.ts'
import type {ResearchSource} from '../../../src/shared/research'

export function reviewRequest(course: string, teacher: string) {
    const subject = '《' + course + '》' + (teacher ? '（' + teacher + '老师）' : '')
    return '请查' + subject + '的课评和课程标签下教师简称的树洞反馈，排除资料交易。综合均分、考核、签到、作业、给分各用一句话，附校内来源。'
}
type ThreadPage = {name?: string; rawResponse?: {offset?: number; rawCount?: number; thread?: {id?: number}; results?: {id: string}[]}}

export function recordThreadRoot(roots: Map<number, string>, details: unknown, sources: ResearchSource[]) {
    const event = details as ThreadPage | null
    const page = event?.rawResponse
    if (event?.name !== 'read_campus_thread' || page?.offset !== 0 || !Array.isArray(page.results) ||
        page.rawCount !== page.results.length) return
    const first = sources.find(item => item.id === page.results?.[0]?.id)
    if (first?.source === 'campus' && first.threadRead && first.holeId && first.holeId === page.thread?.id) {
        roots.set(first.holeId, first.snippet)
    }
}


export function citedSummary(reply: string, sources: ResearchSource[], roots: Map<number, string>) {
    return reply.split('\n').flatMap(line => {
        const ids = [...line.matchAll(/\[([WCD]\d+)\]/gi)].map(match => match[1].toUpperCase())
        if (!ids.length) return []
        const valid = ids.every(id => {
            const source = sources.find(item => item.id === id)
            if (!source || isMaterialSale(source.snippet)) return false
            if (source.source === 'danke') return true
            const root = source.holeId && roots.get(source.holeId)
            return source.source === 'campus' && source.threadRead && !!root && !isMaterialSale(root)
        })
        return valid ? [line.trim().replace(/^[-*]\s+/, '').replaceAll('**', '')] : []
    })
}
