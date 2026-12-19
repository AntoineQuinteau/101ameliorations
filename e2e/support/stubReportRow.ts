/** One `reports_in_bbox` row, enough for `reportFromRow` to render a marker.
 * For specs that stub the RPC so the map holds known reports whatever the
 * seed data (or another spec running in parallel) put in the database. */
export function stubReportRow(lat: number, lng: number, overrides: Record<string, unknown> = {}) {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    number: 1,
    author_id: '00000000-0000-4000-8000-000000000002',
    lat,
    lng,
    category: 'category_1',
    category_other: null,
    importance: 'high',
    status: 'new',
    title: 'Signalement de test',
    description: null,
    proposed_solution: null,
    duplicate_of: null,
    duplicate_of_number: null,
    confirmations_count: 0,
    comments_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    resolved_at: null,
    insee_code: null,
    commune_name: null,
    epci_siren: null,
    epci_name: null,
    author_display_name: null,
    author_organization: null,
    author_role: 'user',
    ...overrides,
  }
}
