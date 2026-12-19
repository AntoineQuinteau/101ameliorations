import { ArrowRight, Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '../../components/Badge'
import { fr } from '../../i18n/fr'
import { roleTone, statusTone } from '../../lib/reportPresentation'
import { AUTHORITY_ARROWS, MODERATOR_ARROWS } from '../../lib/reportTransitions'
import { userRoleSchema, type UserRole } from '../../types/profile'
import { reportStatusSchema, type ReportStatus } from '../../types/report'

type Audience = 'anonymous' | UserRole
type PermissionKey = keyof typeof fr.admin.help.permissions.rows

const AUDIENCES: Audience[] = ['anonymous', ...userRoleSchema.options]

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
  return audience === 'anonymous' ? fr.admin.help.permissions.anonymous : fr.role[audience]
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
      {children}
    </section>
  )
}

function StatusArrow({ from, to }: { from: ReportStatus; to: ReportStatus }) {
  return (
    <li className="flex flex-wrap items-center gap-2">
      <Badge label={fr.status[from]} tone={statusTone(from)} />
      <ArrowRight
        aria-label={fr.admin.help.flow.arrowLabel}
        size={16}
        className="text-neutral-500"
      />
      <Badge label={fr.status[to]} tone={statusTone(to)} />
    </li>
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
      <h3 className="text-sm font-medium text-neutral-900">{title}</h3>
      <ul className="flex flex-col gap-2">
        {arrows.map(([from, to]) => (
          <StatusArrow key={`${from}-${to}`} from={from} to={to} />
        ))}
      </ul>
    </div>
  )
}

/** `/admin`'s help tab: what each role and report status means, how a report
 * moves from one status to the next and who may move it, and the full
 * permissions table. Static content; every label comes from `fr`, and the
 * status graph is drawn from the same arrows the status menu uses. */
export function AdminHelp() {
  const help = fr.admin.help

  return (
    <div className="flex flex-col gap-8 text-sm text-neutral-700">
      <p>{help.intro}</p>

      <Section title={help.roles.title}>
        <dl className="flex flex-col gap-3">
          {userRoleSchema.options.map((role) => (
            <div key={role} className="flex flex-col gap-1 md:flex-row md:gap-3">
              <dt className="shrink-0 md:w-36">
                <Badge label={fr.role[role]} tone={roleTone(role)} />
              </dt>
              <dd>{help.roles.descriptions[role]}</dd>
            </div>
          ))}
        </dl>
        <p className="text-neutral-500">{help.roles.campaignsFlag}</p>
      </Section>

      <Section title={help.statuses.title}>
        <dl className="flex flex-col gap-3">
          {reportStatusSchema.options.map((status) => (
            <div key={status} className="flex flex-col gap-1 md:flex-row md:gap-3">
              <dt className="shrink-0 md:w-48">
                <Badge label={fr.status[status]} tone={statusTone(status)} />
              </dt>
              <dd>{help.statuses.descriptions[status]}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title={help.flow.title}>
        <p>{help.flow.usualPath}</p>
        <div className="grid gap-3 md:grid-cols-2">
          <ArrowGroup title={help.flow.moderatorTitle} arrows={MODERATOR_ARROWS} />
          <ArrowGroup title={help.flow.authorityTitle} arrows={AUTHORITY_ARROWS} />
        </div>
        <p className="text-neutral-500">{help.flow.adminNote}</p>
        <p className="text-neutral-500">{help.flow.historyNote}</p>
      </Section>

      <Section title={help.permissions.title}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                <th className="py-2 pr-3 font-medium">{help.permissions.actionColumn}</th>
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
                    {help.permissions.rows[key]}
                  </th>
                  {AUDIENCES.map((audience) => {
                    const value = allowed[audience]
                    return (
                      <td key={audience} className="px-2 py-2 text-center">
                        {value === true && (
                          <Check
                            aria-label={help.permissions.allowed}
                            size={16}
                            className="inline text-emerald-700"
                          />
                        )}
                        {value === 'flag' && (
                          <span className="text-xs text-neutral-500">
                            {help.permissions.withFlag}
                          </span>
                        )}
                        {value === undefined && (
                          <span className="sr-only">{help.permissions.notAllowed}</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-neutral-500">{help.permissions.flagNote}</p>
        <p className="text-neutral-500">{help.permissions.rulesNote}</p>
      </Section>
    </div>
  )
}
