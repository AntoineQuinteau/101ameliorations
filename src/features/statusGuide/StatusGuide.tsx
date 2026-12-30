import { ArrowDown, ArrowRight, Check } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Badge } from '../../components/Badge'
import { fr } from '../../i18n/fr'
import { roleTone, statusTone } from '../../lib/reportPresentation'
import { AUTHORITY_ARROWS, MODERATOR_ARROWS } from '../../lib/reportTransitions'
import { userRoleSchema, type UserRole } from '../../types/profile'
import { reportStatusSchema, type ReportStatus } from '../../types/report'

type Audience = 'anonymous' | UserRole
type PermissionKey = keyof typeof fr.statusGuide.permissions.rows

const AUDIENCES: Audience[] = ['anonymous', ...userRoleSchema.options]

/** The usual path of a report, from creation to resolution (spec §3). */
const USUAL_PATH: ReportStatus[] = [
  'new',
  'transmitted',
  'acknowledged',
  'in_progress',
  'resolved',
  'validated',
]

/** Who may do what: a mirror of spec §2's permissions table (the RLS policies
 * are the authority; `reportPermissions.ts`/`reportTransitions.ts` mirror them
 * for the UI). `flag` is the separate `can_manage_campaigns` right, granted by
 * an admin to an account of any role. */
const PERMISSIONS: ReadonlyArray<{
  key: PermissionKey
  allowed: Partial<Record<Audience, true | 'flag'>>
}> = [
  {
    key: 'view',
    allowed: { anonymous: true, user: true, moderator: true, authority: true, admin: true },
  },
  { key: 'create', allowed: { user: true, moderator: true, authority: true, admin: true } },
  { key: 'confirm', allowed: { user: true, moderator: true, authority: true, admin: true } },
  { key: 'comment', allowed: { user: true, moderator: true, authority: true, admin: true } },
  { key: 'editOwn', allowed: { user: true, moderator: true, authority: true, admin: true } },
  { key: 'moderateAny', allowed: { moderator: true, admin: true } },
  { key: 'sortStatuses', allowed: { moderator: true, admin: true } },
  { key: 'processStatuses', allowed: { authority: true, admin: true } },
  { key: 'validateStatuses', allowed: { moderator: true, admin: true } },
  { key: 'authorEmail', allowed: { moderator: true, authority: true, admin: true } },
  {
    key: 'export',
    allowed: { anonymous: true, user: true, moderator: true, authority: true, admin: true },
  },
  { key: 'manageRoles', allowed: { admin: true } },
  {
    key: 'campaigns',
    allowed: { user: 'flag', moderator: 'flag', authority: 'flag', admin: true },
  },
]

function audienceLabel(audience: Audience): string {
  return audience === 'anonymous' ? fr.statusGuide.permissions.anonymous : fr.role[audience]
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
      {children}
    </section>
  )
}

function SubSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
      {children}
    </div>
  )
}

function ArrowGroup({
  title,
  arrows,
}: {
  title: string
  arrows: ReadonlyArray<readonly [ReportStatus, ReportStatus]>
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-neutral-200 p-3">
      <h4 className="text-sm font-medium text-neutral-900">{title}</h4>
      <ul className="flex flex-col gap-2">
        {arrows.map(([from, to]) => (
          <li key={`${from}-${to}`} className="flex flex-wrap items-center gap-2">
            <Badge label={fr.status[from]} tone={statusTone(from)} />
            <ArrowRight
              aria-label={fr.statusGuide.transitions.arrowLabel}
              size={16}
              className="text-neutral-500"
            />
            <Badge label={fr.status[to]} tone={statusTone(to)} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The one explanation of report statuses and roles (spec §3, §2), shown by
 * the public `/statuts` page and by `/admin`'s help tab, so the two can't say
 * different things. Ordered by how many readers need it: the path and the
 * statuses first, then who does what (roles, who may change a status, the
 * full permissions table) for those who want the whole picture.
 *
 * `forStaff` adds what only staff need: the triage queue on `/admin` and the
 * step-by-step transmission procedure (spec §6.6).
 * Static content; every label comes from `fr`, and the status graph is drawn
 * from the same arrows the status menu uses. */
export function StatusGuide({ forStaff = false }: { forStaff?: boolean }) {
  const guide = fr.statusGuide

  return (
    <div className="flex flex-col gap-8 text-sm text-neutral-700">
      <p className="text-neutral-600">{guide.intro}</p>

      <Section title={guide.pathTitle}>
        <ol className="flex flex-col items-start gap-1">
          {USUAL_PATH.map((status, index) => (
            <Fragment key={status}>
              {index > 0 && (
                <li aria-hidden="true" className="pl-4 text-neutral-400">
                  <ArrowDown size={16} />
                </li>
              )}
              <li>
                <Badge label={fr.status[status]} tone={statusTone(status)} />
              </li>
            </Fragment>
          ))}
        </ol>
        {guide.pathParagraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </Section>

      <Section title={guide.statusesTitle}>
        <dl className="flex flex-col gap-3">
          {reportStatusSchema.options.map((status) => (
            <div key={status} className="flex flex-col gap-1 md:flex-row md:gap-3">
              <dt className="shrink-0 md:w-48">
                <Badge label={fr.status[status]} tone={statusTone(status)} />
              </dt>
              <dd>{guide.descriptions[status]}</dd>
            </div>
          ))}
        </dl>
        {forStaff && <p className="text-neutral-500">{guide.triageNote}</p>}
      </Section>

      <p className="rounded-md bg-teal-50 p-3 text-teal-900">{guide.confirmTip}</p>

      {forStaff && (
        <Section title={guide.transmissionProcedure.title}>
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            {guide.transmissionProcedure.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {guide.transmissionProcedure.notes.map((note) => (
            <p key={note} className="text-neutral-500">
              {note}
            </p>
          ))}
        </Section>
      )}

      <Section title={guide.whoTitle}>
        <SubSection title={guide.roles.title}>
          <dl className="flex flex-col gap-3">
            {userRoleSchema.options.map((role) => (
              <div key={role} className="flex flex-col gap-1 md:flex-row md:gap-3">
                <dt className="shrink-0 md:w-36">
                  <Badge label={fr.role[role]} tone={roleTone(role)} />
                </dt>
                <dd>{guide.roles.descriptions[role]}</dd>
              </div>
            ))}
          </dl>
          <p className="text-neutral-500">{guide.roles.campaignsFlag}</p>
        </SubSection>

        <SubSection title={guide.transitions.title}>
          <div className="grid gap-3 md:grid-cols-2">
            <ArrowGroup title={guide.transitions.moderatorTitle} arrows={MODERATOR_ARROWS} />
            <ArrowGroup title={guide.transitions.authorityTitle} arrows={AUTHORITY_ARROWS} />
          </div>
          <p className="text-neutral-500">{guide.transitions.adminNote}</p>
        </SubSection>

        <SubSection title={guide.permissions.title}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                  <th className="py-2 pr-3 font-medium">{guide.permissions.actionColumn}</th>
                  {AUDIENCES.map((audience) => (
                    <th key={audience} className="px-2 py-2 text-center font-medium">
                      {audienceLabel(audience)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSIONS.map(({ key, allowed }) => (
                  <tr key={key} className="border-b border-neutral-100">
                    <th scope="row" className="py-2 pr-3 font-normal text-neutral-700">
                      {guide.permissions.rows[key]}
                    </th>
                    {AUDIENCES.map((audience) => {
                      const value = allowed[audience]
                      return (
                        <td key={audience} className="px-2 py-2 text-center">
                          {value === true && (
                            <Check
                              aria-label={guide.permissions.allowed}
                              size={16}
                              className="inline text-emerald-700"
                            />
                          )}
                          {value === 'flag' && (
                            <span className="text-xs whitespace-nowrap text-neutral-500">
                              {guide.permissions.withFlag}
                            </span>
                          )}
                          {value === undefined && (
                            <span className="sr-only">{guide.permissions.notAllowed}</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-neutral-500">{guide.permissions.flagNote}</p>
          <p className="text-neutral-500">{guide.permissions.rulesNote}</p>
        </SubSection>
      </Section>
    </div>
  )
}
