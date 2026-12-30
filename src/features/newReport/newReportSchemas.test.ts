import { describe, expect, it } from 'vitest'
import {
  emptyReportFormDraft,
  reportFormDraftFromReport,
  reportFormInputFromDraft,
  messageForReportFormIssue,
  newReportFormSchema,
} from './newReportSchemas'
import { fr } from '../../i18n/fr'
import type { Report } from '../../types/report'

const baseReport: Report = {
  id: 'report-1',
  number: 1,
  authorId: 'author-1',
  lat: 43.49,
  lng: -1.47,
  category: 'category_2',
  categoryOther: null,
  importance: 'medium',
  status: 'new',
  title: 'Nid de poule dangereux',
  description: null,
  proposedSolution: null,
  duplicateOf: null,
  duplicateOfNumber: null,
  confirmationsCount: 0,
  commentsCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  resolvedAt: null,
  inseeCode: null,
  communeName: null,
  authorDisplayName: "Quelqu'un",
  authorOrganization: null,
  authorRole: 'user',
}

describe('reportFormDraftFromReport', () => {
  it('maps a report with no optional fields to empty strings, not null', () => {
    expect(reportFormDraftFromReport(baseReport)).toEqual({
      category: 'category_2',
      categoryOther: '',
      importance: 'medium',
      title: 'Nid de poule dangereux',
      description: '',
      proposedSolution: '',
    })
  })

  it("keeps a category_7 report's categoryOther precision", () => {
    const report: Report = {
      ...baseReport,
      category: 'category_7',
      categoryOther: 'Trottoir bloqué par des poubelles',
    }
    expect(reportFormDraftFromReport(report).categoryOther).toBe(
      'Trottoir bloqué par des poubelles',
    )
  })

  it('carries description and proposedSolution through when present', () => {
    const report: Report = {
      ...baseReport,
      description: 'Un grand trou au milieu de la piste.',
      proposedSolution: "Reboucher avant l'hiver.",
    }
    const draft = reportFormDraftFromReport(report)
    expect(draft.description).toBe('Un grand trou au milieu de la piste.')
    expect(draft.proposedSolution).toBe("Reboucher avant l'hiver.")
  })

  it('round-trips through newReportFormSchema for a realistic report', () => {
    // Proves the edit form can never open on a report it would then refuse
    // to save: every field the database already accepted must still pass
    // validation once mapped back through the draft and normalised.
    const result = newReportFormSchema.safeParse(
      reportFormInputFromDraft(reportFormDraftFromReport(baseReport)),
    )
    expect(result.success).toBe(true)
  })

  it('round-trips a category_7 report, categoryOther included', () => {
    const report: Report = { ...baseReport, category: 'category_7', categoryOther: 'Autre chose' }
    const result = newReportFormSchema.safeParse(
      reportFormInputFromDraft(reportFormDraftFromReport(report)),
    )
    expect(result.success).toBe(true)
  })
})

describe('reportFormInputFromDraft', () => {
  // Backs the submit handlers and ReportFormStep's live "Continuer" gating —
  // both must agree on what counts as a valid draft.
  it('rejects the empty draft', () => {
    expect(
      newReportFormSchema.safeParse(reportFormInputFromDraft(emptyReportFormDraft)).success,
    ).toBe(false)
  })

  it('accepts a category plus a 5-character title', () => {
    const draft = { ...emptyReportFormDraft, category: 'category_2' as const, title: 'Trou!' }
    expect(newReportFormSchema.safeParse(reportFormInputFromDraft(draft)).success).toBe(true)
  })

  it('rejects category_7 ("Autre") with no precision typed', () => {
    const draft = {
      ...emptyReportFormDraft,
      category: 'category_7' as const,
      title: 'Trou dans le sol',
    }
    expect(newReportFormSchema.safeParse(reportFormInputFromDraft(draft)).success).toBe(false)
  })

  it('accepts category_7 once a precision is typed', () => {
    const draft = {
      ...emptyReportFormDraft,
      category: 'category_7' as const,
      categoryOther: 'Poteau mal placé',
      title: 'Trou dans le sol',
    }
    expect(newReportFormSchema.safeParse(reportFormInputFromDraft(draft)).success).toBe(true)
  })

  it("doesn't count leading/trailing whitespace toward the title's minimum length", () => {
    const draft = { ...emptyReportFormDraft, category: 'category_2' as const, title: '  Ab  ' }
    expect(newReportFormSchema.safeParse(reportFormInputFromDraft(draft)).success).toBe(false)
  })
})

describe('emptyReportFormDraft', () => {
  it('has no category preselected', () => {
    expect(emptyReportFormDraft.category).toBe('')
  })
})

describe('messageForReportFormIssue', () => {
  it('maps each known field to its own French message', () => {
    expect(messageForReportFormIssue('category')).toBe(fr.newReport.form.invalidCategory)
    expect(messageForReportFormIssue('categoryOther')).toBe(fr.newReport.form.invalidCategoryOther)
    expect(messageForReportFormIssue('description')).toBe(fr.newReport.form.invalidDescription)
    expect(messageForReportFormIssue('proposedSolution')).toBe(
      fr.newReport.form.invalidProposedSolution,
    )
  })

  it('falls back to the title message for title or an unknown field', () => {
    expect(messageForReportFormIssue('title')).toBe(fr.newReport.form.invalidTitle)
    expect(messageForReportFormIssue(undefined)).toBe(fr.newReport.form.invalidTitle)
  })
})
