import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  adminParamsFromSearchParams,
  adminParamsToSearchParams,
  defaultAdminTableParams,
  nextSortOnHeaderClick,
  sinceForPeriod,
  type AdminSortKey,
  type AdminTableParams,
  type Period,
} from './adminFilterParams'
import { ADMIN_PAGE_SIZE, type AdminReportFilters } from '../../api/admin'
import { Badge } from '../../components/Badge'
import { ErrorMessage } from '../../components/ErrorMessage'
import { Spinner } from '../../components/Spinner'
import { fr } from '../../i18n/fr'
import { formatReportRef, reportPath } from '../../lib/reportRef'
import { statusTone } from '../../lib/reportPresentation'
import type { ReportCategory, ReportStatus } from '../../types/report'
import { reportCategoryLabel, reportCategorySchema, reportStatusSchema } from '../../types/report'
import { formatDate } from '../../utils/formatDate'
import { AdminReportCardList } from './AdminReportCardList'
import { ProposedSolutionIcon } from './ProposedSolutionIcon'
import { useAdminReports, useReportCommunes } from './useAdminReports'

/** A column header that sorts the table (spec §6.6). A real `<button>` inside
 * the `<th>`, so it is reachable and activable from the keyboard; the sort
 * state is announced through `aria-sort` on the `<th>`, and the icons are
 * decorative. */
function SortableHeader({
  label,
  sortKey,
  params,
  onSort,
}: {
  label: string
  sortKey: AdminSortKey
  params: AdminTableParams
  onSort: (key: AdminSortKey) => void
}) {
  const active = params.sort === sortKey
  const Icon = !active ? ArrowUpDown : params.direction === 'asc' ? ArrowUp : ArrowDown
  return (
    <th
      className="py-2 pr-3 font-medium"
      aria-sort={active ? (params.direction === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`-ml-1 inline-flex items-center gap-1 rounded px-1 py-1 font-medium hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:outline-none ${active ? 'text-neutral-900' : ''}`}
      >
        {label}
        <Icon aria-hidden="true" size={14} className={active ? '' : 'opacity-50'} />
      </button>
    </th>
  )
}

// Debounces the search text written to the URL/query key, so a moderator
// typing doesn't fire a router navigation (and a Supabase query) on every
// keystroke — see the search `<input>` below.
const SEARCH_DEBOUNCE_MS = 300

/** Paginated, filtered, searchable report table (spec §6.6). The one table
 * component in the app — /me's MyReportList is a card list, not a table,
 * because it never needed pagination or filters; this does.
 *
 * Filters, period, search and page are all reflected in the URL (spec
 * §6.1's requirement that filters be reflected in the URL and shareable,
 * extended here to /admin), the same way the map does it in
 * `filterParams.ts` — see `adminFilterParams.ts` for the parse/serialise
 * pair and why `since` itself is never one of the written params.
 *
 * `params` is derived from the URL on every render, not mirrored into its
 * own `useState`: a `useState` initializer only reads the URL once on
 * mount, so a later URL change (browser back/forward, or a future in-app
 * link to `/admin?...`) would otherwise be silently ignored and the two
 * could drift apart. */
export function AdminReportTable() {
  const [searchParams, setSearchParams] = useSearchParams()
  const params = useMemo(() => adminParamsFromSearchParams(searchParams), [searchParams])

  // Recomputed only when `period` changes, not on every render: it reads
  // Date.now(), so inlining the call directly would change the admin
  // query's cache key on every render and loop the fetch forever (see the
  // docblock on sinceForPeriod).
  const since = useMemo(() => sinceForPeriod(params.period), [params.period])
  const filters: AdminReportFilters = useMemo(
    () => ({
      status: params.status,
      category: params.category,
      inseeCode: params.inseeCode,
      since,
      searchText: params.searchText,
    }),
    [params.status, params.category, params.inseeCode, since, params.searchText],
  )

  const communes = useReportCommunes()
  const { data, isLoading, isError, isPlaceholderData, refetch } = useAdminReports(
    filters,
    { sort: params.sort, direction: params.direction },
    params.page,
  )
  const pageCount = data ? Math.max(1, Math.ceil(data.totalCount / ADMIN_PAGE_SIZE)) : 1
  // The page actually served can differ from the URL's page when the
  // requested one was out of range (see fetchAdminReports's PGRST103
  // recovery) — used for the indicator/buttons below so the UI doesn't
  // flash the stale, invalid page number while the reconciling effect
  // hasn't run yet. Placeholder data is the previous query's: its page is
  // not the one being loaded, so the URL's is used until the response lands.
  const displayedPage = data && !isPlaceholderData ? data.page : params.page

  // Only write path for the URL — `params` above is derived from it, so
  // there's nothing else to keep in sync. `replace: true` avoids stacking
  // a browser history entry per select change — only /admin's own
  // navigations elsewhere should be back-button stops (same rule as the
  // map's `updateFilters`).
  function updateParams(next: Partial<AdminTableParams>, options?: { resetPage?: boolean }) {
    const merged: AdminTableParams = {
      ...params,
      ...next,
      page: options?.resetPage === false ? (next.page ?? params.page) : 0,
    }
    setSearchParams((current) => adminParamsToSearchParams(current, merged), { replace: true })
  }

  // Reconciles the URL once the server reports it served a different page
  // than requested (an out-of-range `?page=`, recovered server-side to
  // page 0 — see fetchAdminReports). Unlike the tab-visibility logic in
  // AdminPage, this can't be derived at render time: it depends on an
  // async response we don't have until the query settles.
  useEffect(() => {
    // Placeholder data belongs to the previous query: its page says nothing
    // about the URL's current one.
    if (data && !isPlaceholderData && data.page !== params.page) {
      updateParams({ page: data.page }, { resetPage: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, isPlaceholderData])

  // A local, undebounced mirror of the search text so typing feels
  // instant, while the URL/query — and the Supabase request it triggers —
  // only update SEARCH_DEBOUNCE_MS after the user stops typing.
  const [searchInput, setSearchInput] = useState(params.searchText)
  useEffect(() => {
    setSearchInput(params.searchText)
  }, [params.searchText])
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    },
    [],
  )

  // The debounced write runs after later renders. Calling the latest
  // `updateParams` through a ref makes it merge onto the filters as they are
  // when the timer fires: the one captured at keypress would write back a
  // status/category/period the user changed in the meantime.
  const updateParamsRef = useRef(updateParams)
  useEffect(() => {
    updateParamsRef.current = updateParams
  })

  function handleSearchInputChange(value: string) {
    setSearchInput(value)
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    searchDebounceRef.current = setTimeout(
      () => updateParamsRef.current({ searchText: value }),
      SEARCH_DEBOUNCE_MS,
    )
  }

  function handlePeriodChange(next: Period) {
    updateParams({ period: next })
  }

  function handleSortHeaderClick(key: AdminSortKey) {
    updateParams(nextSortOnHeaderClick(params, key))
  }

  function handleSortSelectChange(value: string) {
    const [sort, direction] = value.split(':') as [AdminSortKey, AdminTableParams['direction']]
    updateParams({ sort, direction })
  }

  function handleReset() {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    updateParams(defaultAdminTableParams)
  }

  function goToPage(page: number) {
    updateParams({ page }, { resetPage: false })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 rounded-md border border-neutral-200 p-3 md:flex md:flex-wrap md:items-end">
        <label className="col-span-2 flex flex-col gap-1 text-sm text-neutral-700">
          {fr.admin.table.searchLabel}
          <input
            type="text"
            value={searchInput}
            onChange={(event) => handleSearchInputChange(event.target.value)}
            placeholder={fr.admin.table.searchPlaceholder}
            className="w-full min-w-0 rounded-md border border-neutral-300 px-3 py-2 text-sm md:w-auto focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm text-neutral-700">
          {fr.admin.table.statusLabel}
          <select
            value={params.status ?? ''}
            onChange={(event) =>
              updateParams({
                status: event.target.value ? (event.target.value as ReportStatus) : null,
              })
            }
            className="w-full min-w-0 rounded-md border border-neutral-300 px-3 py-2 text-sm md:w-auto focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          >
            <option value="">{fr.admin.table.statusAny}</option>
            {reportStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {fr.status[status]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-neutral-700">
          {fr.admin.table.categoryLabel}
          <select
            value={params.category ?? ''}
            onChange={(event) =>
              updateParams({
                category: event.target.value ? (event.target.value as ReportCategory) : null,
              })
            }
            className="w-full min-w-0 rounded-md border border-neutral-300 px-3 py-2 text-sm md:w-auto focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          >
            <option value="">{fr.admin.table.categoryAny}</option>
            {reportCategorySchema.options.map((category) => (
              <option key={category} value={category}>
                {fr.category[category]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-neutral-700">
          {fr.admin.table.communeLabel}
          <select
            value={params.inseeCode ?? ''}
            onChange={(event) => updateParams({ inseeCode: event.target.value || null })}
            className="w-full min-w-0 rounded-md border border-neutral-300 px-3 py-2 text-sm md:w-auto md:max-w-56 focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          >
            <option value="">{fr.admin.table.communeAny}</option>
            {/* A commune from a shared link that no longer has reports (or
                while the list loads) stays selectable, so the select never
                shows "any commune" over a filtered table. */}
            {params.inseeCode &&
              !communes.data?.some((commune) => commune.inseeCode === params.inseeCode) && (
                <option value={params.inseeCode}>{params.inseeCode}</option>
              )}
            {communes.data?.map((commune) => (
              <option key={commune.inseeCode} value={commune.inseeCode}>
                {fr.admin.table.communeOption(commune.name, commune.reportsCount)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-neutral-700">
          {fr.admin.table.periodLabel}
          <select
            value={params.period}
            onChange={(event) => handlePeriodChange(event.target.value as Period)}
            className="w-full min-w-0 rounded-md border border-neutral-300 px-3 py-2 text-sm md:w-auto focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          >
            <option value="any">{fr.admin.table.periodAny}</option>
            <option value="7">{fr.admin.table.periodLast7Days}</option>
            <option value="30">{fr.admin.table.periodLast30Days}</option>
            <option value="90">{fr.admin.table.periodLast90Days}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-neutral-700 md:hidden">
          {fr.admin.table.sortLabel}
          <select
            value={`${params.sort}:${params.direction}`}
            onChange={(event) => handleSortSelectChange(event.target.value)}
            className="w-full min-w-0 rounded-md border border-neutral-300 px-3 py-2 text-sm focus:border-teal-700 focus:ring-1 focus:ring-teal-700 focus:outline-none"
          >
            {Object.entries(fr.admin.table.sortOptions).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={handleReset}
          className="self-end rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
        >
          {fr.admin.table.resetFilters}
        </button>
      </div>

      {isLoading && <Spinner />}
      {isError && <ErrorMessage message={fr.admin.table.loadError} onRetry={() => refetch()} />}

      {data && data.reports.length === 0 && (
        <p className="text-sm text-neutral-500">{fr.admin.table.empty}</p>
      )}

      {data && data.reports.length > 0 && (
        <div
          aria-busy={isPlaceholderData}
          className={`flex flex-col gap-3 ${isPlaceholderData ? 'opacity-60' : ''}`}
        >
          <AdminReportCardList reports={data.reports} />
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                  <th className="py-2 pr-3 font-medium">{fr.admin.table.columnRef}</th>
                  <th className="py-2 pr-3 font-medium">{fr.admin.table.columnTitle}</th>
                  <th className="py-2 pr-3 font-medium">{fr.admin.table.columnStatus}</th>
                  <th className="py-2 pr-3 font-medium">{fr.admin.table.columnCategory}</th>
                  <SortableHeader
                    label={fr.admin.table.columnCreatedAt}
                    sortKey="created"
                    params={params}
                    onSort={handleSortHeaderClick}
                  />
                  <SortableHeader
                    label={fr.admin.table.columnConfirmations}
                    sortKey="confirmations"
                    params={params}
                    onSort={handleSortHeaderClick}
                  />
                  <SortableHeader
                    label={fr.admin.table.columnComments}
                    sortKey="comments"
                    params={params}
                    onSort={handleSortHeaderClick}
                  />
                </tr>
              </thead>
              <tbody>
                {data.reports.map((report) => (
                  <tr key={report.id} className="border-b border-neutral-100">
                    <td className="py-2 pr-3 whitespace-nowrap text-neutral-500">
                      {formatReportRef(report.number)}
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2">
                        <Link
                          to={reportPath(report.number)}
                          className="inline-block font-medium text-teal-700 hover:underline pointer-coarse:py-3"
                        >
                          {report.title}
                        </Link>
                        {report.proposedSolution && <ProposedSolutionIcon />}
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      <Badge label={fr.status[report.status]} tone={statusTone(report.status)} />
                    </td>
                    <td className="py-2 pr-3 text-neutral-700">{reportCategoryLabel(report)}</td>
                    <td className="py-2 pr-3 text-neutral-500">{formatDate(report.createdAt)}</td>
                    <td className="py-2 pr-3 text-neutral-700">{report.confirmationsCount}</td>
                    <td className="py-2 pr-3 text-neutral-700">{report.commentsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {data && data.reports.length > 0 && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <button
            type="button"
            disabled={displayedPage === 0}
            onClick={() => goToPage(displayedPage - 1)}
            className="rounded-md border border-neutral-300 px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60"
          >
            {fr.admin.table.previousPage}
          </button>
          <span className="text-center text-neutral-500">
            {fr.admin.table.pageIndicator(displayedPage + 1, pageCount)}
          </span>
          <button
            type="button"
            disabled={displayedPage + 1 >= pageCount}
            onClick={() => goToPage(displayedPage + 1)}
            className="rounded-md border border-neutral-300 px-3 py-2 font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60"
          >
            {fr.admin.table.nextPage}
          </button>
        </div>
      )}
    </div>
  )
}
