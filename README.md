# 101améliorations

PWA de signalement de problèmes sur les voies cyclables du Pays basque et du sud des
Landes (CAPB + sud Landes). Spécification complète : [`docs/spec.md`](docs/spec.md).

## Stack

React 19 + Vite + TypeScript (strict) + Tailwind v4, react-router, TanStack Query, zod.
Backend : Supabase (Postgres + PostGIS, Auth email OTP, Storage, RLS). Hébergement :
Cloudflare Worker + assets statiques.

## Prérequis

- Node 24 (LTS) — `nvm use` lit `.nvmrc`
- [Supabase CLI](https://supabase.com/docs/guides/cli) via `npx supabase` — version
  figée par la devDependency `supabase` (`package.json` + `package-lock.json`), celle
  que la CI installe avec `npm ci` ; pour la monter :
  `npm install -D -E supabase@<version>`
- Docker (pour `npx supabase start`)

## Démarrage

```bash
npm install
cp .env.example .env.local   # puis renseigner les valeurs (voir ci-dessous)
npx supabase start           # base locale + Auth + Storage
npx supabase db reset        # applique les migrations + seed
npm run gen:types            # régénère src/types/database.ts
npm run dev
```

### Variables d'environnement (`.env.local`, non versionné)

| Variable                        | Rôle                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | URL de l'API Supabase (local : `http://127.0.0.1:54321`)                                           |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clé publishable Supabase (`sb_publishable_…`)                                                      |
| `VITE_MAPTILER_KEY`             | Clé API MapTiler — **optionnelle** si `VITE_TILE_BASE_URL` ci-dessous pointe ailleurs que MapTiler |
| `VITE_TURNSTILE_SITE_KEY`       | Clé de site Cloudflare Turnstile — optionnelle en local, **obligatoire** pour un build de prod     |
| `VITE_SENTRY_DSN`               | DSN Sentry — **optionnelle**, l'app démarre sans                                                   |
| `VITE_TILE_BASE_URL`            | **Optionnelle**, vide en prod. Recommandée en local : `/__tiles`, voir ci-dessous                  |
| `MAPTILER_KEY`                  | Clé MapTiler du proxy de dev ci-dessous — **sans préfixe `VITE_`**, jamais dans le bundle          |
| `SUPABASE_SECRET_KEY`           | Usage scripts/CLI uniquement — jamais lue par le front                                             |

`VITE_TURNSTILE_SITE_KEY` : sans elle, l'app démarre normalement et se
connecte sans vérification Turnstile (voir `src/env.ts` et
`src/features/auth/useTurnstile.ts`) — utile avant la création du widget
Cloudflare. En local et en CI, utiliser une des clés de test Cloudflare :
`1x00000000000000000000BB` (invisible, toujours acceptée) ou
`2x00000000000000000000BB` (invisible, toujours refusée, pour tester le
message d'erreur). La protection captcha côté Supabase est un interrupteur
global au niveau du projet (Auth → Attack Protection) : ne l'activer en
production qu'une fois un build portant une vraie
`VITE_TURNSTILE_SITE_KEY` déployé, sinon toute connexion échoue.

`VITE_TILE_BASE_URL` / `MAPTILER_KEY` : en local, `npm run dev` n'a pas de
service worker (voir la section PWA plus bas), donc rien ne met les tuiles
MapTiler en cache — chaque zoom/pan pendant une session de debug repart du
réseau. `vite-plugins/tileProxy.ts` sert les tuiles depuis `/__tiles` (mettre
`VITE_TILE_BASE_URL=/__tiles` dans `.env.local`) avec un cache disque dans
`.cache/maptiler/` qui survit aux rechargements et aux redémarrages du
serveur ; sans `MAPTILER_KEY` (sans préfixe `VITE_`, donc jamais dans le
bundle) il sert des tuiles de remplacement sans jamais appeler MapTiler — le
réglage utilisé par la CI (`.github/workflows/ci.yml`, job `e2e`), qui ne
consomme donc plus aucun quota MapTiler. Laisser les deux vides pour
continuer comme avant (tuiles MapTiler directes, nécessite
`VITE_MAPTILER_KEY`).

## Scripts

| Commande               | Effet                                                                          |
| ---------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`          | Serveur de développement Vite                                                  |
| `npm run build`        | `tsc -b` puis build de production dans `dist/`                                 |
| `npm run lint`         | ESLint                                                                         |
| `npm run typecheck`    | `tsc -b --noEmit`                                                              |
| `npm test`             | Vitest (une fois)                                                              |
| `npm run e2e`          | Playwright (`e2e/`) — nécessite `npx supabase start` + `db reset` au préalable |
| `npm run gen:types`    | Régénère `src/types/database.ts` depuis la base locale                         |
| `npm run gen:icons`    | Régénère les icônes PWA depuis `public/icon-source.svg`                        |
| `npm run gen:og-image` | Régénère `public/og-image.png` depuis l'icône 512×512                          |

## Tests de bout en bout (Playwright)

`e2e/` (spec §8) : parcours réels contre une base Supabase locale — auth OTP
(codes lus depuis l'API Mailpit, `http://127.0.0.1:54324`), création d'un
signalement en 4 étapes, transitions de cycle de vie (`moderator`/`authority`),
`/admin`, suppression de compte. Deux projets Playwright : desktop Chromium et
un profil tactile `devices['iPhone 13']` — voir `docs/handoff.md`, le profil
tactile a déjà trouvé des bugs invisibles en desktop.

```bash
npx supabase start
npx supabase db reset   # + comptes staff e2e-<rôle>-<0..3>@ (supabase/seed-e2e.sql), un jeu par worker
npm run e2e
```

En local, `playwright.config.ts` utilise le Chromium système
(`/usr/bin/chromium-browser`) plutôt que `npx playwright install` (pas
d'accès réseau sortant nécessaire). En CI, le job `e2e` installe son propre
Chromium géré par Playwright (`npx playwright install --with-deps chromium`).

## Base de données

Migrations versionnées dans `supabase/migrations/`. Ne jamais éditer une migration
appliquée : chaque changement de schéma est un nouveau fichier. Après une nouvelle
migration : `npx supabase db reset` puis `npm run gen:types`.

**Ancien nom « klash ».** L'application appelait autrefois un signalement un
« klash ». La migration `20261219090000_rename_klash_to_report.sql` a tout renommé
en `report`, avec une couche de compatibilité retirée par
`20261219100000_drop_klash_compat.sql`. Gardent volontairement l'ancien nom : le
bucket Storage `klash-photos` (un identifiant de bucket ne se renomme pas) et les
clés de brouillon côté navigateur `klash-draft` / `klash-drafts` (les renommer
perdrait les brouillons en cours).

## Auth (OTP par email)

Connexion sans mot de passe : email → code à 6 chiffres → session persistante
(localStorage). En local, `supabase/config.toml` (`[auth.email.template.*]`) et
`supabase/templates/*.html` suffisent — les codes arrivent dans Mailpit
(http://127.0.0.1:54324). Ce fichier n'est **pas** appliqué au projet distant par
`db push` : les actions suivantes sont à faire à la main dans le dashboard Supabase
avant de tester le parcours sur un téléphone réel.

1. **Authentication → Emails → SMTP** : activer un SMTP applicatif (Resend,
   Postmark…), nom d'expéditeur « 101améliorations », adresse sur un domaine
   maîtrisé. ⚠️ Sans cela le SMTP intégré plafonne à ~2 emails/heure et n'envoie
   qu'aux adresses des membres du projet — un code envoyé à une adresse
   personnelle n'arrive jamais, silencieusement.
2. **DNS** : SPF + DKIM (et DMARC) sur le domaine d'envoi.
3. **Authentication → Emails → Templates → Magic Link** (et _Confirm signup_) :
   coller le contenu de `supabase/templates/magic_link.html`, sujet FR. Vérifier
   la présence de `{{ .Token }}` — sans elle Supabase envoie un lien au lieu d'un
   code.
4. **Authentication → URL Configuration** : Site URL = origine de prod, Redirect
   URLs = origines de preview.
5. **Authentication → Providers → Email** : « Confirm email » désactivé (aligné
   sur le local), OTP length 6, OTP expiry 3600.
6. **Authentication → Rate Limits** : relever la limite d'envoi d'emails au-delà
   de 2/h une fois le SMTP applicatif en place (2/h est global au projet).

## PWA

`vite-plugin-pwa` en mode `generateSW` / `registerType: 'autoUpdate'` (voir
`vite.config.ts`) : manifest, service worker, mise en cache des tuiles MapTiler
(`CacheFirst`, 2000 entrées, 30 jours — une tuile raster ne change quasiment
jamais) et des photos de signalement (`CacheFirst`, 7 jours), et de la lecture
`reports_public` (`NetworkFirst`, 5 min — la seule lecture Supabase dont la
réponse est identique pour `anon` et `authenticated`, le service worker ne
pouvant pas lire la session dans `localStorage`). Ce service worker n'est actif
qu'en build de production (pas de `devOptions` dans `VitePWA`) — voir la note
`VITE_TILE_BASE_URL` / `MAPTILER_KEY` plus haut pour son équivalent en local.
Bandeau d'installation (`src/features/pwa/`) : flux natif
`beforeinstallprompt` sur Android/desktop, instructions manuelles sur iOS (qui ne
déclenche jamais cet évènement).

Icônes et image Open Graph générées depuis `public/icon-source.svg` — voir le
tableau des scripts ci-dessus. Ne jamais éditer les PNG générés à la main.

## Liens de campagne et attribution

Liens courts `/r/:slug` (Worker `workers/app/`), QR codes, attribution first/last touch et mesure des visites (Umami, variable optionnelle `VITE_UMAMI_WEBSITE_ID`) : voir [`docs/campaign-tracking.md`](docs/campaign-tracking.md). Pour le déploiement : `wrangler.jsonc` envoie les URL de signalement (`/s<numéro>`, `/S<numéro>`, `/k/*`), `/r/*` et `/ios-manifest.webmanifest` au Worker ; la variable de dépôt `VITE_UMAMI_WEBSITE_ID` n'est lue que par le job de production.

## Export des données

`/export` (spec §6.7) : CSV et GeoJSON de tous les signalements publics, sans donnée
personnelle, paginés côté client sur `reports_public` (`src/api/export.ts`) — pas
de RPC dédiée, la vue est déjà lisible publiquement et PostgREST impose de toute
façon la pagination (`max_rows = 1000`).

## Open Graph (aperçus de lien)

Un lien `/s45783` partagé affiche le titre, la description et la photo du signalement
dans son aperçu (WhatsApp, Slack, etc.). Une SPA ne peut pas produire ça seule
(les robots n'exécutent pas son JS) : `workers/app/src/index.ts` s'exécute avant
le service d'assets sur les URL de signalement (`wrangler.jsonc` →
`assets.run_worker_first`, qui énumère `/s0*` à `/s9*` pour ne jamais capter
`/sw.js`), lit le signalement via PostgREST (clé anon) et réécrit les balises
`<title>`/`og:*` avec `HTMLRewriter`. Toute erreur (signalement introuvable, Supabase
injoignable, timeout) renvoie la coquille par défaut telle quelle — jamais un point de
panne pour la page elle-même. Le même Worker redirige en 301 vers `/s<numéro>` les
graphies `/S45783` et les anciens liens `/k/<uuid>` (`workers/app/src/reportPath.ts`) ;
un ancien lien qu'il ne sait pas résoudre est servi tel quel, et l'app le redirige
elle-même. Toutes les autres routes ne passent pas par ce Worker.

Référence courte : chaque signalement a un numéro (`reports.number`, attribué par la
base) affiché, exporté et partagé sous la forme `S45783` (spec §4) ; l'UUID reste la
clé de toutes les relations. Helpers côté app : `src/lib/reportRef.ts`.

## Monitoring (Sentry)

`src/lib/sentry.ts` : optionnel, activé uniquement si `VITE_SENTRY_DSN` est
définie. Sans elle, l'app démarre normalement (voir le tableau des variables
ci-dessus). Erreurs de rendu (`src/components/AppErrorPage.tsx`, l'`errorElement`
racine du routeur) et toute requête/mutation TanStack Query en échec
(`src/lib/queryClient.ts`) sont remontées. Pas de tracing ni de session replay
(offre gratuite), et `sendDefaultPii: false` — les emails ne doivent jamais
sortir de l'app (spec §2).

## Sauvegardes et restauration

Le plan gratuit Supabase ne fait aucune sauvegarde : `.github/workflows/backup.yml`
s'en charge chaque nuit (01:23 UTC), avec les scripts de `scripts/backup/`. Décisions et
mise en place des comptes : [`docs/plans/database-backups.md`](docs/plans/database-backups.md).

**Ce qui est sauvegardé**, dans le bucket R2 `101ameliorations-backups` (juridiction UE) :

| Préfixe             | Contenu                                                            | Conservé  |
| ------------------- | ------------------------------------------------------------------ | --------- |
| `db/daily/`         | Dump de la base, chiffré avec `age`                                | 7 jours   |
| `db/weekly/`        | Le dump du dimanche                                                | 28 jours  |
| `db/monthly/`       | Le dump du 1ᵉʳ du mois                                             | 185 jours |
| `db/pre-migration/` | Dump pris par `deploy-production` avant d'appliquer des migrations | 30 jours  |
| `photos/`           | Miroir du bucket Storage `klash-photos`                            | —         |
| `photos-deleted/`   | Photos disparues de Storage, par date de disparition               | 30 jours  |

La durée de conservation est appliquée par les règles d'expiration du bucket, pas par
le code. Un dump contient les rôles, le schéma, l'historique des migrations, les données
(y compris `auth.users` et `storage.objects`) et les politiques/triggers que nos
migrations posent sur `auth` et `storage`, que `supabase db dump` ignore.

**Vérification automatique** : après chaque sauvegarde, le job restaure le dump dans une
stack Supabase vide sur le runner et compare le nombre de lignes de chaque table et une
empreinte du schéma (`scripts/backup/fingerprint.sql`). Le même aller-retour tourne en
local sur les PR qui touchent aux scripts, aux migrations ou à la CLI (job `round-trip`).

**Surveillance** : healthchecks.io envoie un email si la sauvegarde échoue ou ne tourne
plus (GitHub désactive les workflows planifiés d'un dépôt public après 60 jours sans
activité). Si la copie des photos refuse de tourner parce que trop de photos ont
disparu d'un coup (plus de 100), vérifier que c'est voulu, puis relancer le workflow à
la main (**Actions → Backup → Run workflow**) avec un seuil plus élevé.

Supabase met à jour Auth et Storage en prod avant que la CLI n'embarque les mêmes
versions : le dump enregistre donc celles de la prod (`versions/`, aussi dans
`manifest.txt`), et le contrôle de restauration démarre sa stack avec elles plutôt
qu'avec les images de la CLI. Une version illisible (avertissement `could not read
the project's … version` au dump) ou une stack qui ne démarre pas avec elles
(avertissement `retrying with the CLI's images`) font retomber le contrôle sur les
images de la CLI. S'il échoue alors sur des colonnes d'`auth` ou de `storage`, mettre à
jour la CLI épinglée (`npm install -D -E supabase@<version>`). Le dump, lui, a déjà été
envoyé.

### Restaurer

Il faut `age`, `rclone` (`sudo dnf install age rclone`), Docker, `psql` et la clé
privée `age` (gestionnaire de mots de passe). Toutes les commandes se lancent depuis la
racine du dépôt, après `npm ci`, avec `node_modules/.bin` dans le `PATH`.

1. **Récupérer une archive** : dashboard Cloudflare → R2 → `101ameliorations-backups`
   → choisir un fichier dans `db/…` → _Download_.
2. **Déchiffrer** (le fichier de clé est à supprimer ensuite) :

   ```bash
   mkdir dump
   age -d -i ~/101ameliorations-backup.key 101ameliorations-db-….tar.gz.age | tar -xz -C dump
   cat dump/manifest.txt   # date, dernière migration, version de Postgres
   ```

3. **Restaurer en local d'abord**, pour vérifier l'archive et explorer les données (base
   sur le port 55322, la stack de dev n'est pas touchée) :

   ```bash
   cd ~/dev/101ameliorations                # la racine du dépôt
   export PATH="$PWD/node_modules/.bin:$PATH"
   KEEP_STACK=1 scripts/backup/restore-check.sh ~/chemin/vers/dump
   # → « Restore verified: … » ; arrêter ensuite la stack avec la commande affichée
   ```

   Puis supprimer le dossier `dump`, qui contient les données en clair.

   C'est aussi l'**exercice de restauration** à refaire de temps en temps, et après tout
   changement de clé.

4. **Pour réparer quelques données** (une migration ou une requête qui en a abîmé),
   inutile de tout restaurer : extraire les lignes voulues de la base locale de l'étape
   3 (`psql postgresql://postgres:postgres@127.0.0.1:55322/postgres`) et les réinjecter
   en prod à la main.
5. **Pour tout restaurer** sur un nouveau projet Supabase (région UE, même version
   majeure de Postgres que dans `manifest.txt`), avec sa chaîne _Session pooler_ :

   ```bash
   scripts/backup/restore.sh dump "$NEW_DB_URL"
   scripts/backup/verify.sh dump "$NEW_DB_URL"
   ```

   `restore.sh` exige un projet vide et fait tout dans une seule transaction : en cas
   d'erreur, le projet reste vide.

6. **Remettre les photos** : activer l'accès S3 du nouveau projet (Storage → Settings),
   puis, avec un jeton R2 en lecture sur le bucket :

   ```bash
   BACKUP_R2_BUCKET=101ameliorations-backups R2_ACCOUNT_ID=… R2_ACCESS_KEY_ID=… \
   R2_SECRET_ACCESS_KEY=… SUPABASE_S3_ENDPOINT=… SUPABASE_S3_REGION=… \
   SUPABASE_S3_ACCESS_KEY_ID=… SUPABASE_S3_SECRET_ACCESS_KEY=… \
     scripts/backup/restore-photos.sh
   ```

7. **Refaire à la main** ce qu'aucune sauvegarde ne contient : la configuration Auth du
   dashboard (checklist de la section Auth), puis repointer la CI et le Worker sur le
   nouveau projet (`SUPABASE_DB_URL`, `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_S3_*`, voir « Secrets et variables
   requis »).

## Déploiement (Cloudflare Worker + assets)

Les variables `VITE_*` sont injectées dans le bundle **au build**, pas lues au
runtime par le Worker : `.env.local` pointe volontairement vers la base locale
(développement), donc un build destiné au déploiement doit utiliser les valeurs de
prod. Créer `.env.production.local` (non versionné, lu automatiquement par Vite en
mode production, prioritaire sur `.env.local`) :

```bash
# .env.production.local
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…   # npx supabase projects api-keys --remote=<ref>
VITE_MAPTILER_KEY=…                              # même clé qu'en local
VITE_TURNSTILE_SITE_KEY=0x4…                     # obligatoire, le build échoue sans
VITE_SENTRY_DSN=…                                # facultative
```

```bash
nvm use                       # Node 24, cf. .nvmrc
npm run build
# --var : variables d'exécution du Worker (workers/app/src/index.ts, l'Open
# Graph par report) — distinctes des VITE_* ci-dessus, inlinées dans le bundle
# au build et donc invisibles pour le Worker.
npx wrangler versions upload \
  --var "SUPABASE_URL:https://<project-ref>.supabase.co" \
  --var "SUPABASE_PUBLISHABLE_KEY:sb_publishable_…"
# déploiement preview, ne touche pas le trafic prod
# npx wrangler versions deploy   # bascule une version preview en prod (validation humaine)
```

Config : [`wrangler.jsonc`](wrangler.jsonc) (dossier d'assets `./dist`, fallback SPA,
Worker `workers/app/src/index.ts` sur les URL de signalement, `/r/*` et le manifeste iOS seulement).

Les migrations partent sur STAGING puis en prod **par la CI** (voir « Promotion STAGING
→ production » plus bas) — plus de `npx supabase db push` manuel en prod. Rejouer `seed.sql` en
prod (données de test) : `npx supabase db query --remote=<ref-prod> -f supabase/seed.sql` — le
script est idempotent (voir son en-tête). Avant l'ouverture au public, supprimer ces
données de test : `npx supabase db query --remote=<ref-prod> -f scripts/cleanup-seed-data.sql`.

## CI (GitHub Actions)

Le déploiement passe uniquement par `.github/workflows/ci.yml` et `wrangler`, pas par
l'intégration Git native **Cloudflare Workers Builds** — le Worker n'y est pas connecté
(Worker → Settings → Builds). Ce choix vient d'un bug d'UI constaté sur cette
intégration : les _Build variables and secrets_ saisies dans Settings → Build ne
s'appliquaient qu'au déclencheur de production, pas à celui de preview, et l'UI
n'offrait aucun emplacement pour en saisir sur ce scope. Résultat vérifié sur une
preview de branche à l'époque : le bundle ne contenait aucune des trois `VITE_*`
inlinées, `src/env.ts` levait « Invalid environment variables » et la page était
blanche — alors que les builds de `main` contenaient bien les valeurs.

`.github/workflows/ci.yml` construit donc les previews et la prod lui-même : les
valeurs viennent des secrets/variables GitHub, dont le scope n'a pas cette limitation.
Cloudflare a depuis ajouté des onglets Production / Preview séparés dans Settings, ce
qui pourrait lever la limitation d'origine — mais rester sur la CI garde des avantages
que l'intégration native n'offre pas : le déploiement en prod n'a lieu que si `quality`
et `database` passent (tests, lint, migrations, RLS), les previews et la prod utilisent
chacune leur propre projet Supabase (STAGING vs. production) jusque dans les variables
d'exécution du Worker (`--var`), et le commentaire de PR fournit un alias stable et un
QR code pour tester sur téléphone. Si le repo est reconnecté un jour à Cloudflare
Workers Builds, désactiver ses deux déclencheurs (Production et Preview) pour éviter un
déploiement concurrent qui court-circuiterait ces garanties.

**Jobs (`.github/workflows/ci.yml`)** :

| Job                 | Déclencheur                           | Fait                                                                                                                                                                                                                                                            |
| ------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quality`           | PR + push `main`                      | `lint`, `format:check`, `typecheck`, `test`, puis un build avec des `VITE_*` factices (prouve juste que ça compile)                                                                                                                                             |
| `database`          | PR + push `main`                      | `supabase start`, `db reset --no-seed`, `supabase test db`, vérifie que `src/types/database.ts` est à jour                                                                                                                                                      |
| `migrate-staging`   | PR (pas depuis un fork) + push `main` | Après `database` : `supabase db push` sur STAGING (environnement GitHub `staging`)                                                                                                                                                                              |
| `preview`           | PR (pas depuis un fork)               | Après `migrate-staging` : build avec les vrais `VITE_*`, `wrangler versions upload --preview-alias pr-<N> --var …` (vars du Worker), commentaire de PR (URL + QR)                                                                                               |
| `deploy-production` | push `main`                           | Après `e2e` et `migrate-staging` : si des migrations sont en attente, dump de la prod vers `db/pre-migration/` (bloquant), puis `supabase db push` en prod (environnement GitHub `production`), puis build avec les vrais `VITE_*` et `wrangler deploy --var …` |

**Jobs (`.github/workflows/backup.yml`)**, voir « Sauvegardes et restauration » :

| Job          | Déclencheur                                                            | Fait                                                                                                       |
| ------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `round-trip` | PR touchant `scripts/backup/`, les migrations, `config.toml` ou la CLI | Dump de la base locale seedée, restauration dans une stack vide, vérification                              |
| `backup`     | Chaque nuit (01:23 UTC) + lancement manuel                             | Dump de la prod chiffré vers R2, miroir des photos, vérification de la restauration, pings healthchecks.io |

Le job `preview` est sauté sur les PR venant d'un fork (les secrets ne leur sont pas
exposés) — dans ce cas, tester avec le workflow habituel (`wrangler versions upload` en
local, cf. section Déploiement).

### Secrets et variables requis

À saisir une fois, dans **Settings → Secrets and variables → Actions** du repo (ou via
`gh`). Seuls les deux jetons Cloudflare sont de vrais secrets ; les trois `VITE_*` sont
des **variables**, pas des secrets — elles sont conçues pour être publiques (clé
« publishable » Supabase et URL d'API, RLS fait la vraie sécurité ; clé MapTiler
restreinte par domaine) et se retrouvent de toute façon en clair dans le bundle JS livré
au navigateur. Les mettre en `secret` les masquerait sans les protéger, et donnerait une
fausse impression de confidentialité :

```bash
gh variable set VITE_SUPABASE_URL               # https://<project-ref>.supabase.co
gh variable set VITE_SUPABASE_PUBLISHABLE_KEY   # sb_publishable_…
gh variable set VITE_MAPTILER_KEY
gh variable set VITE_TURNSTILE_SITE_KEY         # obligatoire — le build de prod échoue sans
gh variable set VITE_SENTRY_DSN                 # facultative — voir la section Monitoring
gh secret set CLOUDFLARE_API_TOKEN              # scope minimal : Workers Scripts:Edit
gh secret set CLOUDFLARE_ACCOUNT_ID
gh variable set QR_WORKER_URL                   # URL du worker QR, voir ci-dessous
gh variable set VITE_STAGING_SUPABASE_URL
gh variable set VITE_STAGING_SUPABASE_PUBLISHABLE_KEY
gh variable set VITE_STAGING_TURNSTILE_SITE_KEY # facultative — widget Turnstile de STAGING
```

Plus un secret **par environnement GitHub** (pas au niveau du dépôt), pour les
migrations — voir « Promotion STAGING → production » ci-dessous.

Les `VITE_*` sont celles de `.env.production.local` (voir section Déploiement).
`VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` sont aussi réutilisées, sans
variable de dépôt supplémentaire, comme variables d'exécution du Worker (voir
Open Graph ci-dessus) — passées via `wrangler --var` par la CI, jamais lues au
build.

### QR code de preview

`workers/qr/` est un petit Worker Cloudflare séparé : il reçoit `?u=<url>`, valide que
l'URL est en `https://` sur un hôte `*.workers.dev` (garde-fou anti-abus — sans ça,
n'importe qui pourrait s'en servir comme générateur de QR ouvert), et renvoie un QR en
SVG (`uqr`), caché indéfiniment côté client (l'alias de preview est stable pour toute la
durée de vie de la PR).

Déploiement (à refaire seulement si `workers/qr/src/index.ts` change) :

```bash
npx wrangler deploy --config workers/qr/wrangler.jsonc
```

Puis mettre à jour la variable de dépôt `QR_WORKER_URL` avec l'URL affichée.

### Previews et base de données

Les previews CI pointent vers un projet Supabase STAGING dédié (variables de dépôt
`VITE_STAGING_SUPABASE_URL` / `VITE_STAGING_SUPABASE_PUBLISHABLE_KEY`), distinct du
projet de production utilisé par `deploy-production`. Tester une preview depuis un
téléphone crée un signalement — et potentiellement un compte — sur STAGING, jamais en
production.

STAGING suit les mêmes migrations et le même `seed.sql` que la production (voir
`supabase/migrations/`). Toute commande ciblée sur cet environnement nomme son projet
explicitement (`--remote=<ref-staging>`, jamais `--remote` seul, qui vise le projet lié
quel qu'il soit) : un oubli de `link` ne peut alors pas envoyer une commande destructive
sur la production.

Après un test manuel de création sur STAGING (compte de test, ex.
`test-<quelquechose>@<domaine que tu contrôles>`), nettoyer avec :

```bash
psql "<chaîne Session pooler de STAGING>" \
  -v email=<email-utilise-pour-le-test> \
  -f scripts/cleanup-test-report.sql
```

Supprime les signalements, confirmations et le compte de cet email uniquement. Distinct de
`scripts/cleanup-seed-data.sql`, qui cible seulement les 12 utilisateurs de seed.

### Promotion STAGING → production

Une migration suit toujours le même chemin, sans `db push` manuel :

1. **PR** : `database` rejoue toutes les migrations sur une base jetable et passe les
   tests RLS ; `migrate-staging` les pousse sur STAGING ; `preview` déploie le bundle
   de la PR contre ce schéma. On teste la preview (URL + QR dans la PR).
2. **Merge sur `main`** (la validation humaine) : `migrate-staging` repasse (no-op si
   la PR a déjà tout poussé), puis `deploy-production` pousse les migrations en prod
   et **ensuite seulement** déploie le bundle. Si le `db push` de prod échoue, rien
   n'est déployé et la version précédente continue de servir.

**Mise en place (une fois)** — **Settings → Environments** du dépôt :

| Environnement | Secret            | Deployment branches                           |
| ------------- | ----------------- | --------------------------------------------- |
| `staging`     | `SUPABASE_DB_URL` | aucune restriction (les PR doivent y accéder) |
| `production`  | `SUPABASE_DB_URL` | **Selected branches → `main` uniquement**     |

L'environnement `production` porte aussi les accès des sauvegardes (mise en place :
`docs/plans/database-backups.md`, partie A) — secrets `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY`,
`BACKUP_HEALTHCHECK_URL` ; variables `BACKUP_R2_BUCKET`, `BACKUP_AGE_RECIPIENT` (une ou
plusieurs clés publiques `age` séparées par des espaces), `SUPABASE_S3_ENDPOINT`,
`SUPABASE_S3_REGION`. Le compte R2 est celui de `CLOUDFLARE_ACCOUNT_ID`.

La restriction à `main` est ce qui empêche une branche de PR (qui peut modifier
`ci.yml`) de lire l'accès à la base de prod : c'est pour ça que ces secrets vivent dans
des environnements et pas au niveau du dépôt. Facultatif : ajouter un _required
reviewer_ sur `production` pour une validation explicite en plus du merge.

`SUPABASE_DB_URL` = chaîne de connexion **Session pooler** du projet (dashboard →
**Connect** → Session pooler), mot de passe inclus et encodé en pourcent s'il contient
des caractères spéciaux :
`postgresql://postgres.<ref>:<mot-de-passe>@aws-<n>-<région>.pooler.supabase.com:5432/postgres`
(copier l'hôte tel quel, sans les crochets de `[YOUR-PASSWORD]`).
Pas la connexion directe `db.<ref>.supabase.co` : elle est en IPv6 seulement et les
runners GitHub n'ont pas d'IPv6.

**Règles qui en découlent** :

- **Migrations rétrocompatibles.** Le schéma change avant le bundle : pendant quelques
  secondes, l'ancien bundle tourne sur le nouveau schéma. Ajouter d'abord (colonne,
  fonction), retirer dans une release ultérieure.
- **Une migration poussée sur STAGING est « appliquée ».** La modifier ensuite dans la
  PR ne la rejoue pas (`db push` ne regarde que les versions) : STAGING divergerait
  en silence. Créer une nouvelle migration à la place.
- **STAGING est partagé par toutes les PR.** Si une autre PR a poussé une migration que
  ta branche n'a pas, `migrate-staging` échoue (« Remote migration versions not found
  in local migrations directory ») : rebaser sur `main` une fois l'autre PR mergée.
  Si cette autre PR est abandonnée, nettoyer STAGING à la main : défaire son effet en
  SQL puis `npx supabase migration repair --status reverted <version> --remote=<ref-staging>`,
  ou repartir de zéro avec `npx supabase db reset --remote=<ref-staging>`.
- **La config Auth n'est pas dans les migrations.** SMTP, templates, longueur d'OTP,
  captcha, URLs : réglés à la main dans chaque dashboard (checklist de la section Auth).
  Tout changement fait en prod doit être reporté sur STAGING, sinon la preview ne
  teste plus la même chose.
