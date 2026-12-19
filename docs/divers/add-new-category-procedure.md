# Correct Procedure for Adding a New Category

Follow these steps to add a new category to the project going forward.

---

### 1. Database Migration

Create a new migration file in `supabase/migrations/`. Put only the enum update in this file:

```sql
ALTER TYPE public.report_category ADD VALUE 'category_N';
```

> **Note:** Postgres requires the new enum value to be committed before it can be used elsewhere in subsequent scripts (per the comment in `20260917004504_klash_category_enum_values.sql`).

### 2. Local Database Reset

Apply migrations and seed locally:

```bash
npx supabase db reset
```

### 3. Generate Types

Regenerate `src/types/database.ts` (this command automatically runs Prettier):

```bash
npm run gen:types
```

### 4. Update Application Types & UI Order

Manually edit `src/types/report.ts`:

- Add the new value to `CATEGORY_DISPLAY_ORDER`, wherever you want it to appear in the UI.
- **Important:** Always keep `category_7` last, as it is the special _"Autre"_ option.
- You cannot forget this step: `npm run typecheck` fails (`CategoriesAllListed`) and so does
  `src/types/report.test.ts` while the list and the generated enum disagree.

### 5. Add Translations

Manually edit `src/i18n/fr.ts`:

- Add the corresponding French label under `category`.

### 6. Test & Verify

Run linters, type checks, and test suites:

```bash
npm run lint && npm run typecheck && npm test
```

### 7. Commit & Preview

Commit your changes, push to a feature branch, and review the preview deployment:

```bash
git commit -m "db: add category_8 (manque de stationnement)"
```

### 8. Production Deployment

Nothing to run by hand: once the PR is merged into `main`, the CI's
`deploy-production` job applies the migration to production before deploying the
front end (see `README` § _Promotion STAGING → production_). Never run a bare
`npx supabase db push`: since CLI v3 it targets the local database.
