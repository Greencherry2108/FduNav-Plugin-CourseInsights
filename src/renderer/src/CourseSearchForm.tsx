import {useState} from 'react'
import type {CourseQuery} from '../../shared/course-search'

export function CourseSearchForm({onSearch, busy = false, disabled = false}: {
    onSearch: (query: CourseQuery) => void
    busy?: boolean
    disabled?: boolean
}) {
    const [course, setCourse] = useState('')
    const [teacher, setTeacher] = useState('')
    const canSearch = !busy && !disabled && !!course.trim()
    const search = () => {
        if (canSearch) onSearch({course: course.trim(), teacher: teacher.trim()})
    }

    // The plugin iframe blocks native form submission. Both input methods invoke the same action.
    return <div role="search" aria-label="查询课程评价" className="course-search-form course-panel" onKeyDown={event => {
        if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement) ||
            event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.repeat) return
        event.preventDefault()
        search()
    }}>
        <label>课程<input required maxLength={200} disabled={busy} value={course} onChange={event => setCourse(event.target.value)}
            aria-label="课程名称或代码" autoComplete="off" placeholder="名称或代码"/></label>
        <label>教师（选填）<input maxLength={100} disabled={busy} value={teacher} onChange={event => setTeacher(event.target.value)}
            aria-label="授课教师（选填）" autoComplete="off" placeholder="教师姓名"/></label>
        <button type="button" className="primary-button" disabled={!canSearch} onClick={search}>{busy ? '正在整理…' : '整理评价'}</button>
    </div>
}
