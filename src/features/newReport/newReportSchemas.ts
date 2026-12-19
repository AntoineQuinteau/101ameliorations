import { z } from 'zod'
import {
  CATEGORY_OTHER,
  reportCategorySchema,
  reportImportanceSchema,
  type Report,
  type ReportCategory,
  type ReportImportance,
} from '../../types/report'
import { fr } from '../../i18n/fr'

// Mirrors the DB CHECK constraints on reports.title/description/proposed_solution.
export const reportTitleSchema = z.string().trim().min(5).max(120)
export const reportDescriptionSchema = z.string().trim().max(2000)
export const reportProposedSolutionSchema = z.string().trim().max(2000)
// Mirrors reports_category_other_required_check: non-empty when category is
// CATEGORY_OTHER ("Autre (préciser)"), absent otherwise.
export const reportCategoryOtherSchema = z.string().trim().min(1).max(120)

export const newReportFormSchema = z
  .object({
    category: reportCategorySchema,
    categoryOther: reportCategoryOtherSchema.nullable(),
    importance: reportImportanceSchema,
    title: reportTitleSchema,
    description: reportDescriptionSchema.nullable(),
    proposedSolution: reportProposedSolutionSchema.nullable(),
  })
  .refine((value) => (value.category === CATEGORY_OTHER) === (value.categoryOther !== null), {
    message: 'categoryOther is required for CATEGORY_OTHER and forbidden otherwise',
    path: ['categoryOther'],
  })
export type NewReportForm = z.infer<typeof newReportFormSchema>

// The raw, not-yet-validated form fields as the user types them. Lives in
// NewReportPage (not ReportFormStep's own state) so it survives the step being
// unmounted when a photo's EXIF GPS position sends the flow back through the
// duplicates step (spec §6.2 step 3) — see NewReportPage's docblock.
//
// `category` is `ReportCategory | ''`, not defaulted to a real category: the
// picker is a required select with no pre-selected option (spec decision),
// and '' is what lets the <select> render with nothing chosen.
export interface ReportFormDraft {
  category: ReportCategory | ''
  categoryOther: string
  importance: ReportImportance
  title: string
  description: string
  proposedSolution: string
}

export const emptyReportFormDraft: ReportFormDraft = {
  category: '',
  categoryOther: '',
  importance: 'medium',
  title: '',
  description: '',
  proposedSolution: '',
}

/** The edit form's starting draft: an existing report's editable fields,
 * mapped back to the raw string shape the form's inputs work with
 * (`null` → `''`, mirroring how `handleSubmit` normalises the other way). */
export function reportFormDraftFromReport(report: Report): ReportFormDraft {
  return {
    category: report.category,
    categoryOther: report.categoryOther ?? '',
    importance: report.importance,
    title: report.title,
    description: report.description ?? '',
    proposedSolution: report.proposedSolution ?? '',
  }
}

/** Normalises a raw draft into `newReportFormSchema`'s input shape: an
 * unchosen category becomes `undefined` and blank optional text fields become
 * `null`. Shared by the submit handlers and ReportFormStep's live validity
 * check, so "can submit" and "does submit" can't disagree. */
export function reportFormInputFromDraft(draft: ReportFormDraft) {
  return {
    category: draft.category === '' ? undefined : draft.category,
    categoryOther: draft.categoryOther.trim() === '' ? null : draft.categoryOther,
    importance: draft.importance,
    title: draft.title,
    description: draft.description.trim() === '' ? null : draft.description,
    proposedSolution: draft.proposedSolution.trim() === '' ? null : draft.proposedSolution,
  }
}

/** Maps a failed `newReportFormSchema` validation to the French message for
 * its first issue's field — shared by ReportFormStep (creation) and
 * EditReportForm (edit) so the two forms report the same errors the same
 * way. */
export function messageForReportFormIssue(field: PropertyKey | undefined): string {
  switch (field) {
    case 'category':
      return fr.newReport.form.invalidCategory
    case 'categoryOther':
      return fr.newReport.form.invalidCategoryOther
    case 'description':
      return fr.newReport.form.invalidDescription
    case 'proposedSolution':
      return fr.newReport.form.invalidProposedSolution
    default:
      return fr.newReport.form.invalidTitle
  }
}
