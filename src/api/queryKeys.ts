import type { Bbox } from '../utils/bbox'
import { bboxKey } from '../utils/bbox'

export const reportKeys = {
  all: ['reports'] as const,
  bboxes: () => [...reportKeys.all, 'bbox'] as const,
  bbox: (bbox: Bbox) => [...reportKeys.bboxes(), bboxKey(bbox)] as const,
  detail: (id: string) => [...reportKeys.all, 'detail', id] as const,
  // The report a /s<number> URL names (see useReportByNumber).
  byNumber: (number: number) => [...reportKeys.all, 'byNumber', number] as const,
  // Under `all`, so creating, editing or deleting a report refreshes it too.
  totalCount: () => [...reportKeys.all, 'totalCount'] as const,
  byAuthor: (authorId: string) => [...reportKeys.all, 'byAuthor', authorId] as const,
  nearby: (lat: number, lng: number, radiusM: number) =>
    [...reportKeys.all, 'nearby', lat, lng, radiusM] as const,
  photos: (reportId: string) => [...reportKeys.all, 'photos', reportId] as const,
}

export const confirmationKeys = {
  all: ['confirmations'] as const,
  mine: (reportId: string, userId: string) =>
    [...confirmationKeys.all, 'mine', reportId, userId] as const,
}

export const profileKeys = {
  all: ['profiles'] as const,
  detail: (userId: string) => [...profileKeys.all, 'detail', userId] as const,
}

export const commentKeys = {
  all: ['comments'] as const,
  byReport: (reportId: string) => [...commentKeys.all, 'byReport', reportId] as const,
}

export const statusChangeKeys = {
  all: ['statusChanges'] as const,
  byReport: (reportId: string) => [...statusChangeKeys.all, 'byReport', reportId] as const,
}

export const transmissionKeys = {
  all: ['transmissions'] as const,
  // A report's reminders, for its public timeline.
  reminders: (reportId: string) => [...transmissionKeys.all, 'reminders', reportId] as const,
  recipients: (inseeCode: string) => [...transmissionKeys.all, 'recipients', inseeCode] as const,
  // What a transmission dialog would send, for its source and scope.
  plan: (sourceKey: string) => [...transmissionKeys.all, 'plan', sourceKey] as const,
}

export const adminReportKeys = {
  all: ['adminReports'] as const,
  list: (filtersKey: string, sortKey: string, page: number) =>
    [...adminReportKeys.all, 'list', filtersKey, sortKey, page] as const,
  triage: () => [...adminReportKeys.all, 'triage'] as const,
  triageCount: () => [...adminReportKeys.all, 'triageCount'] as const,
  communes: () => [...adminReportKeys.all, 'communes'] as const,
}

export const settingsKeys = {
  all: ['settings'] as const,
  serviceAreaBbox: () => [...settingsKeys.all, 'serviceAreaBbox'] as const,
}

export const campaignKeys = {
  all: ['campaigns'] as const,
  stats: (touch: string) => [...campaignKeys.all, 'stats', touch] as const,
  sources: () => [...campaignKeys.all, 'sources'] as const,
}
