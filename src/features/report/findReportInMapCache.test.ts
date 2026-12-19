import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { reportKeys } from '../../api/queryKeys'
import type { Report } from '../../types/report'
import { findReportInMapCache } from './findReportInMapCache'

const bbox = (minLat: number) => ({ minLat, minLng: 0, maxLat: minLat + 1, maxLng: 1 })
const report = (id: string, title: string, number = 1) => ({ id, title, number }) as Report

describe('findReportInMapCache', () => {
  it('returns nothing when no viewport holds the report', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(reportKeys.bbox(bbox(1)), [report('a', 'A')])
    expect(findReportInMapCache(queryClient, { id: 'b' })).toBeUndefined()
  })

  it('returns the most recently fetched copy and its date', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(reportKeys.bbox(bbox(1)), [report('a', 'old')], { updatedAt: 1000 })
    queryClient.setQueryData(reportKeys.bbox(bbox(2)), [report('a', 'new')], { updatedAt: 2000 })
    expect(findReportInMapCache(queryClient, { id: 'a' })).toEqual({
      report: report('a', 'new'),
      updatedAt: 2000,
    })
  })

  it('finds a report by its short number', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(reportKeys.bbox(bbox(1)), [report('a', 'A', 7), report('b', 'B', 8)])
    expect(findReportInMapCache(queryClient, { number: 8 })?.report.id).toBe('b')
    expect(findReportInMapCache(queryClient, { number: 9 })).toBeUndefined()
  })

  it('ignores other report queries', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(reportKeys.detail('a'), report('a', 'A'))
    expect(findReportInMapCache(queryClient, { id: 'a' })).toBeUndefined()
  })
})
