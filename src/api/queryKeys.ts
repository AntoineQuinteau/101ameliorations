import type { Bbox } from '../utils/bbox'
import { bboxKey } from '../utils/bbox'

export const klashKeys = {
  all: ['klashes'] as const,
  bboxes: () => [...klashKeys.all, 'bbox'] as const,
  bbox: (bbox: Bbox) => [...klashKeys.bboxes(), bboxKey(bbox)] as const,
  detail: (id: string) => [...klashKeys.all, 'detail', id] as const,
  // Under `all`, so creating, editing or deleting a report refreshes it too.
  totalCount: () => [...klashKeys.all, 'totalCount'] as const,
  byAuthor: (authorId: string) => [...klashKeys.all, 'byAuthor', authorId] as const,
  nearby: (lat: number, lng: number, radiusM: number) =>
    [...klashKeys.all, 'nearby', lat, lng, radiusM] as const,
  photos: (klashId: string) => [...klashKeys.all, 'photos', klashId] as const,
}

export const confirmationKeys = {
  all: ['confirmations'] as const,
  mine: (klashId: string, userId: string) =>
    [...confirmationKeys.all, 'mine', klashId, userId] as const,
}

export const profileKeys = {
  all: ['profiles'] as const,
  detail: (userId: string) => [...profileKeys.all, 'detail', userId] as const,
}

export const commentKeys = {
  all: ['comments'] as const,
  byKlash: (klashId: string) => [...commentKeys.all, 'byKlash', klashId] as const,
}

export const statusChangeKeys = {
  all: ['statusChanges'] as const,
  byKlash: (klashId: string) => [...statusChangeKeys.all, 'byKlash', klashId] as const,
}

export const adminKlashKeys = {
  all: ['adminKlashes'] as const,
  list: (filtersKey: string, sortKey: string, page: number) =>
    [...adminKlashKeys.all, 'list', filtersKey, sortKey, page] as const,
  triage: () => [...adminKlashKeys.all, 'triage'] as const,
  triageCount: () => [...adminKlashKeys.all, 'triageCount'] as const,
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
