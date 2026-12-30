# 101améliorations — Spécification v1

Application web (PWA) de signalement de problèmes sur les voies cyclables du Pays basque et du sud des Landes (CAPB + sud Landes). Les usagers créent des signalements géolocalisés ; une association les modère ; l'agglomération les traite.

Convention : toute la spec est en français, **tout le code, le schéma, les identifiants et les commentaires sont en anglais**.

---

## 1. Objectifs et principes

- Faire un signalement en moins de 60 secondes depuis un téléphone, sans mot de passe.
- Données publiques en lecture, fiables en écriture (email vérifié).
- Éviter les doublons plutôt que les subir : proposer la confirmation d'un signalement existant.
- Cycle de vie explicite (nouveau → traité), avec traçabilité de qui a changé quoi.
- Zéro serveur applicatif : Supabase (Postgres/PostGIS, Auth, Storage, RLS) + front statique sur Cloudflare Workers.
- Export des données pour le plaidoyer auprès des collectivités.

## 2. Rôles et permissions

Un utilisateur = un email vérifié. Pas de mot de passe (OTP par email). Les rôles sont stockés dans `profiles.role` et attribués par un admin. Pas de compte partagé : chaque membre de l'asso a son propre compte, un admin lui donne le rôle `moderator`. C'est plus simple qu'un compte partagé (rien à partager puisqu'il n'y a pas de mot de passe) et traçable.

| Action                                                                                      | anonyme    | `user`     | `moderator` (asso) | `authority` (agglo) | `admin` |
| ------------------------------------------------------------------------------------------- | ---------- | ---------- | ------------------ | ------------------- | ------- |
| Voir carte, signalements, photos, commentaires                                              | ✓          | ✓          | ✓                  | ✓                   | ✓       |
| Créer un signalement, ajouter des photos                                                    |            | ✓          | ✓                  | ✓                   | ✓       |
| Confirmer (+1) un signalement                                                               |            | ✓          | ✓                  | ✓                   | ✓       |
| Commenter                                                                                   |            | ✓          | ✓                  | ✓                   | ✓       |
| Modifier / supprimer **son** signalement, ses photos, ses commentaires                      |            | ✓          | ✓                  | ✓                   | ✓       |
| Modifier / supprimer / masquer **n'importe quel** signalement, photo, commentaire           |            |            | ✓                  |                     | ✓       |
| Statuts de tri : `rejected`, `duplicate`, `transmitted`, retour à `new`                     |            |            | ✓                  |                     | ✓       |
| Statuts de traitement : `acknowledged`, `in_progress`, `resolved`                           |            |            |                    | ✓                   | ✓       |
| Validation : `validated`, renvoi de `resolved` / `validated` à `in_progress`                |            |            | ✓                  |                     | ✓       |
| Changer le statut d'une sélection (par lot, dans la limite de ses transitions, §3)          |            |            | ✓                  | ✓                   | ✓       |
| Transmettre une sélection à une collectivité, relancer (§6.6)                               |            |            | ✓                  |                     | ✓       |
| Voir l'email de l'auteur d'un signalement (pour le recontacter)                             |            |            | ✓                  | ✓                   | ✓       |
| Export CSV / GeoJSON                                                                        | ✓ (public) | ✓          | ✓                  | ✓                   | ✓       |
| Gérer les rôles                                                                             |            |            |                    |                     | ✓       |
| Créer un émetteur, créer / désactiver des liens de campagne, voir leurs statistiques (§6.8) |            | (drapeau)¹ | (drapeau)¹         | (drapeau)¹          | ✓       |

¹ Droit séparé `profiles.can_manage_campaigns`, attribué par un `admin` et cumulable avec n'importe quel rôle.

Règles :

- Un `user` ne peut plus modifier catégorie/position/description de son signalement une fois qu'il n'est plus en statut `new` (la collectivité a commencé à traiter). Il peut toujours commenter.
- Les emails ne sont jamais exposés publiquement. On affiche `display_name` (pseudo choisi, sinon « Usager »). Pour `authority`, on affiche `organization` (ex. « CAPB »). Les rôles `moderator`, `authority` et `admin` peuvent consulter l'email de l'auteur d'un signalement depuis la page détail (RPC `get_report_author_contact(report_id)`, security definer, journalisée). Cette consultation est mentionnée dans la politique de confidentialité.
- Tout changement de statut est historisé avec l'auteur et une note optionnelle.

## 3. Cycle de vie d'un signalement

```
new ──(moderator)──> rejected | duplicate
new ──(moderator)──> transmitted ──(authority)──> acknowledged
new ──(authority)──> acknowledged ──> in_progress ──> resolved
resolved ──(authority)──> in_progress   (réouverture)
resolved ──(moderator)──> validated   (l'asso confirme le travail de la collectivité)
resolved | validated ──(moderator)──> in_progress   (contestation, ou problème revenu)
validated ──(moderator)──> resolved   (erreur de validation)
rejected | duplicate | transmitted ──(moderator)──> new   (erreur de tri)
```

`validated` est le dernier état : seule l'association (moderator/admin) valide une résolution, la collectivité ne peut ni valider ni toucher un signalement validé. Un signalement `validated` garde son `resolved_at` et se comporte comme `resolved` sur la carte (atténué, masqué après 90 jours).

On n'arrive à `transmitted` que par une transmission (§6.6, `transmit_reports()`), qui l'inscrit au journal des transmissions : jamais par un changement de statut manuel, ni sur la fiche ni par lot. Ainsi tout signalement `transmitted` a une date de transmission. Si le besoin d'une transmission individuelle se fait sentir, un passage manuel à `transmitted` pourra être rétabli, à condition de l'inscrire lui aussi au journal.

Une **relance** n'est pas un changement de statut : un signalement `transmitted` transmis de nouveau reste `transmitted`, et l'envoi est inscrit au journal des transmissions (§4, §6.6). Une relance n'est possible que 30 jours au moins après la dernière transmission du signalement.

Un signalement `duplicate` référence l'original (`duplicate_of`) ; l'app affiche « voir le signalement original ».

## 4. Modèle de données (Supabase / Postgres + PostGIS)

Migrations versionnées dans `supabase/migrations/`. Dans le code et le schéma, un signalement est un `report` (l'ancien nom « klash » ne survit que dans l'identifiant du bucket Storage `klash-photos`, et dans les clés de brouillon du navigateur ; voir le README, section « Base de données »). Schéma cible :

```sql
create extension if not exists postgis;

create type user_role as enum ('user', 'moderator', 'authority', 'admin');

-- Labels live in the i18n messages file (fr.category), keyed by these enum
-- values. 'category_7' ("Autre (préciser)") pairs with reports.category_other,
-- a required free-text precision (forbidden for every other category).
create type report_category as enum (
  'category_1', 'category_2', 'category_3', 'category_4', 'category_5',
  'category_6', 'category_7'
);

create type report_importance as enum ('low', 'medium', 'high');

create type report_status as enum (
  'new', 'transmitted', 'acknowledged', 'in_progress', 'resolved', 'validated', 'rejected', 'duplicate'
);

-- One row per auth user, created by trigger on auth.users insert.
create table profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text check (char_length(display_name) between 2 and 40),
  role          user_role not null default 'user',
  organization  text,                      -- shown publicly for 'authority' accounts
  created_at    timestamptz not null default now()
);

create table reports (
  id                  uuid primary key default gen_random_uuid(),
  -- Public short number, shown as "S45783" (see the reference rule below).
  -- Attributed by the database, never written by a client.
  number              bigint generated always as identity unique,
  author_id           uuid not null references profiles (id),
  location            geography(point, 4326) not null,
  category            report_category not null,
  category_other      text check (char_length(category_other) <= 120),
  importance          report_importance not null default 'medium',
  status              report_status not null default 'new',
  title               text not null check (char_length(title) between 5 and 120),
  description         text check (char_length(description) <= 2000),
  proposed_solution   text check (char_length(proposed_solution) <= 2000),
  duplicate_of        uuid references reports (id),
  confirmations_count integer not null default 0,
  comments_count      integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  resolved_at         timestamptz,
  -- Administrative area, derived from `location` by trigger (never written by
  -- a client); null outside the communes table (e.g. the Spanish side of the
  -- service area).
  insee_code          char(5),
  commune_name        text,
  epci_siren          char(9),            -- intercommunalité (EPCI)
  epci_name           text,
  -- House number and street (BAN reverse geocoding, §6.6). null: not
  -- resolved yet; '': no French address near the point. Set by create_report
  -- and fill_report_addresses only, cleared when `location` changes.
  address             text check (char_length(address) <= 200)
);
create index reports_location_idx on reports using gist (location);
create index reports_created_at_idx on reports (created_at desc);
create index reports_status_idx on reports (status);

-- Reference table of French communes (INSEE code, name, EPCI, boundary) used to
-- fill the reports' administrative area. Read-only for clients; rewritten only
-- by a migration, once per COG year (see scripts/build-communes-migration.ts).
create table communes (
  insee_code  char(5) primary key,
  name        text not null,
  epci_siren  char(9),
  epci_name   text,
  cog_year    smallint not null,
  geom        geometry(MultiPolygon, 4326) not null
);
create index communes_geom_idx on communes using gist (geom);

create table report_photos (
  id            uuid primary key default gen_random_uuid(),
  report_id      uuid not null references reports (id) on delete cascade,
  author_id     uuid not null references profiles (id),
  storage_path  text not null,             -- 'klash-photos/{report_id}/{uuid}.jpg'
  width         integer,
  height        integer,
  created_at    timestamptz not null default now()
);

create table comments (
  id          uuid primary key default gen_random_uuid(),
  report_id    uuid not null references reports (id) on delete cascade,
  author_id   uuid not null references profiles (id),
  body        text not null check (char_length(body) between 1 and 1000),
  hidden      boolean not null default false,   -- soft-moderation by moderator/admin
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table confirmations (
  report_id    uuid not null references reports (id) on delete cascade,
  user_id     uuid not null references profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (report_id, user_id)
);

create table status_changes (
  id          uuid primary key default gen_random_uuid(),
  report_id    uuid not null references reports (id) on delete cascade,
  changed_by  uuid not null references profiles (id),
  from_status report_status not null,
  to_status   report_status not null,
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

-- One forwarding of a set of reports to an authority (spec §6.6). The
-- recipient is free text typed by the moderator and is never public.
create table transmission_batches (
  id           uuid primary key default gen_random_uuid(),
  created_by   uuid not null references profiles (id),
  recipient    text not null check (char_length(recipient) between 2 and 200),
  note         text check (char_length(note) <= 500),
  channel      text not null default 'manual_csv' check (channel in ('manual_csv')),
  created_at   timestamptz not null default now()
);

-- Forwarding log, one row per report per batch: the first forwarding and
-- every reminder. Public (dates only); the recipient stays on the batch.
create table report_transmissions (
  id             uuid primary key default gen_random_uuid(),
  report_id      uuid not null references reports (id) on delete cascade,
  batch_id       uuid references transmission_batches (id),  -- null: backfilled history
  is_reminder    boolean not null,
  transmitted_at timestamptz not null default now(),
  unique (report_id, batch_id)
);
```

**Journal des transmissions.** Chaque transmission d'une sélection crée un envoi (`transmission_batches` : destinataire, auteur, note, canal) et une ligne `report_transmissions` par signalement : `is_reminder = false` pour un signalement qui passe de `new` à `transmitted`, `true` pour une relance. La date de dernière transmission d'un signalement est le `max(transmitted_at)` de ses lignes. La migration qui crée ces tables reprend l'historique : une ligne sans envoi (`batch_id` null, `is_reminder = false`) par changement de statut vers `transmitted` déjà présent dans `status_changes`. Le canal `email` (§10) s'ajoutera à la contrainte de `channel` le jour où l'envoi depuis l'app sera construit.

**Référence courte d'un signalement.** Chaque signalement a un numéro court, `reports.number`, attribué dans l'ordre de création par une séquence (les signalements antérieurs à la migration `20261219140000_report_number.sql` sont numérotés dans l'ordre de `created_at`). La séquence peut laisser des trous (création échouée, signalement supprimé) ; un numéro n'est jamais réattribué. Il est toujours affiché, exporté et partagé avec le préfixe « S » : la **référence** `S45783`. La lettre garantit qu'aucun tableur ne la lit comme un nombre. L'UUID reste la clé primaire et la clé de toutes les relations ; la référence ne sert qu'aux humains : URL (§6.3), export (§6.7), recherche admin (§6.6), affichage.

Suivi des campagnes (§6.8), migration `20261009090000_campaign_links.sql` : `profiles.can_manage_campaigns` (booléen, modifiable par un `admin` seulement, comme `role`), tables `campaign_sources`, `campaign_links` (slug, source, medium, campaign, content, destination, is_active ; seuls `destination` et `is_active` sont modifiables, jamais de suppression) et `campaign_link_scans` (slug + horodatage, aucune donnée personnelle, aucun accès client). Les valeurs source/campaign/content respectent la convention `^[a-z0-9]+(-[a-z0-9]+)*$` (≤ 64), vérifiée en base par `is_campaign_token()`. Création par la RPC `create_campaign_link()` ; résolution publique par `resolve_campaign_link(slug, count)`. Migration `20261013090000_campaign_source_creation.sql` : `campaign_sources.label` (libellé saisi, null pour les émetteurs historiques dont le libellé reste dans `fr.ts`), clés réservées `direct` et `referral` (refusées par contrainte : ce sont les sources synthétiques de l'attribution) et RPC `create_campaign_source(label)`, seul chemin d'écriture, qui normalise la clé à partir du libellé et renvoie l'émetteur existant si la clé est déjà prise (libellé inchangé). La clé d'un émetteur utilisé par un lien est définitive (`guard_campaign_links`) ; seul le libellé peut être corrigé, par migration. Migration `20261020090000_campaign_medium_unspecified.sql` : valeur `unspecified` (« Non précisé ») ajoutée en tête de la liste fermée des supports, valeur par défaut du formulaire ; un lien porte donc toujours un `utm_medium`.

Triggers et fonctions :

- `handle_new_user()` : crée la ligne `profiles` à l'inscription.
- `set_updated_at()` sur `reports` et `comments`.
- Compteurs `confirmations_count` / `comments_count` maintenus par trigger (les commentaires `hidden` ne comptent pas).
- `enforce_service_area()` : rejette un signalement hors zone (bbox lat 42.70–45.00, lon -2.30 à 0.50, stockée en table `settings` pour être ajustable sans migration). Le front lit aussi cette ligne au runtime (`useServiceArea()`), avec la constante compilée `SERVICE_AREA_BBOX` comme repli pour la première frame — éditer la ligne dans Supabase change donc le comportement de l'app sans redéploiement.
- `enforce_status_transition()` : vérifie que la transition est autorisée pour le rôle courant, insère la ligne dans `status_changes`, renseigne `resolved_at` (posé à l'arrivée en `resolved`, conservé entre `resolved` et `validated`, effacé à la réouverture).
- `enforce_rate_limit()` : max 250 signalements / 24 h et 50 commentaires / 24 h par utilisateur.
- `enforce_photo_limit()` : max 12 photos par signalement.
- `set_report_admin_area()` : à chaque création ou changement de position, renseigne `insee_code`, `commune_name`, `epci_siren` et `epci_name` d'après la table `communes` (commune qui contient le point, sinon la plus proche à moins de ~100 m, pour absorber la simplification des contours et le trait de côte ; sinon `null`). Sur toute autre modification, ces colonnes sont restaurées : aucune valeur envoyée par un client n'est conservée. Elles sont figées au moment du signalement (une fusion de communes ultérieure ne réécrit pas l'historique) ; `refresh_report_admin_areas()` les recalcule à la demande (appelée par la migration qui charge un nouveau millésime de `communes`).
- `maintain_report_address()` : un changement de position remet `address` à `null` (à recalculer) ; toute autre écriture de `address` par une mise à jour directe est refusée. Seules `create_report` (adresse calculée par le client) et `fill_report_addresses` (`moderator`, `admin`, uniquement pour un signalement sans adresse et toujours à la position géocodée) l'écrivent (§6.6).
- Vue publique `reports_public` exposant `author_display_name` sans jamais joindre l'email, ainsi que `number` et `duplicate_of_number` (numéro de l'original d'un doublon, `null` s'il n'est pas lisible).
- RPC `reports_nearby(lat, lng, radius_m)` : signalements actifs (hors `rejected`/`duplicate`/`resolved` ou `validated` depuis > 30 j) dans un rayon, pour la détection de doublons.
- RPC `reports_in_bbox(min_lat, min_lng, max_lat, max_lng, filters)` pour la carte.
- RPC `change_reports_status(report_ids, to_status, note)` (security invoker) : changement de statut par lot (§6.6), en une transaction, tout ou rien. Chaque ligne passe par `enforce_status_transition()` et produit sa ligne `status_changes`, comme un changement unitaire. Au plus 1 000 signalements par appel.
- RPC `transmit_reports(report_ids, recipient, note)` (security definer, `moderator`/`admin` seulement) : transmission d'une sélection (§6.6), en une transaction, tout ou rien, et seul chemin vers `transmitted` (§3) : `change_report_status()`, et donc `change_reports_status()`, refusent ce statut. Crée l'envoi, passe les `new` à `transmitted` (via `enforce_status_transition()`, donc historisé), inscrit une ligne `report_transmissions` par signalement (relance pour ceux déjà `transmitted`). Refuse l'appel entier si un signalement n'est ni `new` ni `transmitted`, ou s'il est `transmitted` depuis moins de 30 jours (dernière transmission). Au plus 1 000 signalements par appel. Le destinataire n'est pas recopié dans la note publique de `status_changes`.

## 5. Sécurité (RLS)

RLS activé sur toutes les tables. Fonction helper `current_user_role()` (security definer, stable) qui lit `profiles.role` de `auth.uid()`.

Résumé des policies :

- `profiles` : select public limité (id, display_name, role, organization via la vue) ; update de sa propre ligne sauf `role` ; `role` modifiable par `admin` uniquement.
- `reports` : select public ; insert si `auth.uid() = author_id` ; update par auteur si `status = 'new'`, par `moderator`/`admin` sans restriction, par `authority` uniquement sur `status` (contrôlé par trigger) ; delete par auteur ou `moderator`/`admin`.
- `report_photos` : select public ; insert par auteur du signalement ; delete par auteur, `moderator`, `admin`.
- `comments` : select public où `hidden = false` (ou rôle ≥ moderator) ; insert authentifié ; update/delete par auteur, `moderator`, `admin`.
- `confirmations` : select public ; insert/delete par `user_id = auth.uid()`. Un auteur ne peut pas confirmer son propre signalement.
- `status_changes` : select public ; insert uniquement via trigger.
- `transmission_batches` : select par `moderator`, `authority`, `admin` (le destinataire n'est jamais public) ; insert uniquement via `transmit_reports()` ; ni update ni delete.
- `report_transmissions` : select public (dates de transmission et de relance, sans destinataire) ; insert uniquement via `transmit_reports()` ; ni update ni delete.
- Storage bucket `klash-photos` : lecture publique, upload authentifié limité à `image/jpeg|png|webp` et 2 Mo, chemin préfixé par un `report_id` dont l'utilisateur est l'auteur.

Anti-abus :

- Cloudflare Turnstile sur la demande d'OTP (vérification côté Supabase Edge Function ou via hook Auth).
- Rate limits en base (voir triggers) + rate limit Supabase Auth sur les envois d'OTP.
- Détection de doublons côté UX (voir §6.3), pas de blocage dur.

## 6. Parcours et écrans

Une seule application responsive. Routes :

| Route        | Contenu                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| `/`          | Carte plein écran + liste (panneau latéral sur desktop, feuille glissante sur mobile)                           |
| `/s:numéro`  | Détail d'un signalement, ex. `/s45783` (page ; modale par-dessus la carte depuis la carte sur ordinateur, §6.3) |
| `/new`       | Création (feuille/modale par-dessus la carte)                                                                   |
| `/login`     | Saisie email → saisie du code OTP                                                                               |
| `/me`        | Mes signalements, mon pseudo                                                                                    |
| `/admin`     | Modération et traitement (rôles ≥ moderator)                                                                    |
| `/campaigns` | Liens de campagne et leurs résultats (droit `can_manage_campaigns`, §6.8)                                       |

Les pages secondaires (détail, connexion, `/me`, `/admin`, `/campaigns`, export, mentions légales, confidentialité, 404) portent un lien « Retour » : il revient à la page précédente de l'app quand il y en a une, sinon (première page de l'onglet, ex. lien direct, y compris quand il a été redirigé vers `/login`) à la carte. Le détail ouvert en modale (§6.3) porte à la place un bouton de fermeture.

### 6.1 Carte (`/`)

- Leaflet (react-leaflet), tuiles MapTiler (style « Streets » ou « Outdoor », clé restreinte aux domaines de l'app). Vue initiale : centre Bayonne (43.49, -1.47), zoom 10 (12 sur ordinateur, appareil à pointeur fin), zoom minimum 8 (pour que la zone de service élargie tienne dans un viewport), zoom maximum 20 en plan et 22 en vue satellite (zoom natif de chaque tuileset), contrainte aux bounds de la zone de service.
- Couche satellite en alternative au plan (tuiles MapTiler `satellite-v2`), bascule directe via un bouton flottant icône (pas de modale de choix — un tap suffit pour deux couches), dernier choix mémorisé en local sur l'appareil.
- Marqueurs colorés par importance, icône par catégorie, style atténué pour `resolved` et `validated`. Clustering (`leaflet.markercluster`) resserré (rayon 40 px, désactivé à partir du zoom 16) : les marqueurs ne se regroupent que s'ils se chevaucheraient.
- Chargement des signalements par bbox à chaque déplacement (debounce 300 ms), via `reports_in_bbox`.
- Filtres (panneau latéral desktop / feuille mobile) : catégorie (multi), importance (multi), statut (multi, parmi les statuts que la carte affiche : `new`, `transmitted`, `acknowledged`, `in_progress`, `resolved`, `validated`), période (7, 30 ou 90 derniers jours, fenêtre glissante). Dans chaque groupe, aucune sélection = tout afficher (c'est le défaut) ; sélectionner une ou plusieurs valeurs restreint la carte à celles-ci. Les signalements `rejected`/`duplicate` ne sont jamais sur la carte et les `resolved`/`validated` en disparaissent 90 jours après la résolution — tous restent présents dans l'export. Les filtres s'appliquent en direct, avec le nombre de signalements de la zone visible ; « Réinitialiser » n'est actif que si un filtre l'est (sur mobile, en pied de feuille à côté du bouton principal « Voir les N signalements »). Quand les filtres masquent tous les signalements de la zone visible, la carte l'indique avec un bouton « Réinitialiser ». Tri : plus récent, plus confirmé. Case « uniquement la zone visible ». Filtres reflétés dans l'URL (partageables).
- **Modale de première visite**, affichée uniquement sur la carte (`/`, jamais sur `/s:numéro` — y compris quand le détail est ouvert en modale par-dessus la carte —, `/login`, `/new` ni les pages légales) à un visiteur non connecté qui ne l'a pas encore vue. Contenu court : à quoi sert le site ; comment signaler (« Signaler là où je suis », appui long sur mobile ou clic sur ordinateur puis « Signaler ici ») ; pour envoyer un signalement il faut un compte, créé avec une adresse email et un code reçu par email, sans mot de passe ; pourquoi, en une ligne (crédibilité et responsabilité des signalements, possibilité d'être recontacté pour un complément d'information — l'email n'est jamais affiché publiquement, cf. §2). Deux actions : « Voir la carte » (principale) et un lien vers `/login`. Pas de case à cocher : toute fermeture (bouton, lien, Échap, clic sur le fond) mémorise « vu » en `localStorage` (accès protégé, la page fonctionne sans). Un utilisateur déjà connecté ne la voit pas. Elle ne s'empile pas avec le bandeau d'installation (§7), retenu tant qu'elle est ouverte ou attendue. Rouvrable depuis la feuille « À propos » (« Comment ça marche ? »).
- Mobile : bouton flottant **« Signaler ici »** (utilise la géoloc) + tap long sur la carte pour signaler à un point précis. Desktop : clic sur la carte → pin → « Signaler ici ».
- Contrôles flottants façon maps.me, communs à la carte et à la création (§6.2) : bouton de type de carte (icône calques) en haut à gauche, filtres (icône entonnoir, avec pastille si des filtres sont actifs) juste en dessous, « À propos » (icône ⓘ) juste en dessous du bouton de filtres, profil (icône silhouette) en haut à droite, compteur total des signalements en haut au centre (pastille non cliquable, le nombre mis en avant en gros sur une pastille de couleur, suivi de « signalements ! » ; au-delà de 1 000, nombre abrégé « 1,7k » ; tous statuts sauf `rejected` et `duplicate`, résolus compris quelle que soit leur ancienneté, indépendant de la vue et des filtres), zoom (+/−) et « Ma position » (icône cible, géoloc — sur tous les appareils, pas seulement mobile) en colonne à droite. Le bouton « À propos » ouvre une feuille qui regroupe la réouverture de la modale de première visite (« Comment ça marche ? ») et les liens secondaires : « Statuts et rôles » (page publique `/statuts` : parcours habituel d'un signalement, ce que veut dire chaque statut, puis « Qui fait quoi » — rôles, qui peut changer le statut, tableau des permissions du §2 —, cf. §3), export des données (§6.7), mentions légales et politique de confidentialité — ils ne sont plus affichés en permanence au bas de la carte. Pour les rôles `moderator`, `authority` et `admin`, un bouton « Administration » (icône bouclier) s'ajoute sous le bouton profil, avec en pastille le nombre de signalements « à trier » (§6.6) ; affiché sur tous les appareils, sauf quand la fenêtre fait moins de 400 px de haut (téléphone en paysage), où la colonne zoom/position le recouvrirait — le lien de `/me` reste alors disponible.

### 6.2 Création (`/new`)

Étapes dans une feuille glissante, la carte reste visible derrière. Tant que la position n'est pas validée (étapes position et doublons), le pin reste déplaçable et la carte porte les mêmes contrôles flottants que la carte principale (§6.1) — bascule de couche, zoom, « Ma position » — avec une différence : le bouton « Ma position » y recentre la vue **et** déplace le pin (le pin reste ensuite déplaçable normalement). L'écran de reprise de brouillon ne les propose pas, pin compris : « Reprendre ma déclaration » remplace la position par celle du brouillon, ce qui effacerait tout ajustement fait sur cet écran, et « Commencer ici » mène à l'étape position, où ils sont disponibles. Une fois l'étape formulaire atteinte, la position est figée : le pin n'est plus déplaçable et ces contrôles disparaissent (ils n'ont plus d'objet, et resteraient sinon à flotter inutilement par-dessus la feuille) ; une localisation encore en cours à ce moment-là est abandonnée :

1. **Position** : pin déplaçable, adresse approximative affichée (reverse geocoding Nominatim, facultatif, avec cache). Précision GPS affichée si < 50 m sinon avertissement « affinez la position » — uniquement quand le pin est sur une position GPS (géoloc à l'ouverture, « Signaler ici », « Ma position »), pas après un placement à la main (tap long, déplacement du pin, position d'un brouillon ou d'une photo).
2. **Doublons** : appel `reports_nearby(50 m)`. S'il y a des résultats : liste avec « C'est le même problème → je confirme » (crée une `confirmation` et termine) ou « Non, c'est un autre problème → continuer ».
3. **Formulaire** : catégorie (liste déroulante obligatoire, sans valeur par défaut ; « Autre (préciser) » ouvre un champ libre requis), importance (3 boutons), titre, description, proposition de solution (facultative), photos (jusqu'à 12 : caméra ou fichier ; compression côté client à 1600 px max / qualité 0.8 avec `browser-image-compression`, avec un maximum de 4 compressions/uploads en parallèle ; EXIF supprimé sauf lecture préalable du GPS pour proposer « utiliser la position de la photo ? », uniquement si elle est dans la zone de service ; la carte se recentre alors sur le pin).
4. **Envoi** : si non connecté, étape login inline (email → code ; le texte d'introduction explique qu'un code arrive par email, sans mot de passe, et pourquoi : signalements crédibles, possibilité d'être recontacté), le brouillon est conservé en mémoire pendant l'auth. Insert du signalement puis upload des photos puis insert `report_photos`. Écran de confirmation avec lien de partage.

Hors zone de service : message clair et blocage avant le formulaire. Un pin qui sort de la zone après l'étape position (déplacé à l'étape doublons) ramène à l'étape position.

**Brouillon persisté localement** (amélioration post-v1, `docs/plans/ameliorations-3-brouillon.md`) : position, champs du formulaire et photos déjà compressées sont sauvegardés sur l'appareil (localStorage + IndexedDB, un seul brouillon, non lié au compte) et restaurés à la réouverture de `/new` — via une puce « Déclaration en cours » sur la carte ou automatiquement à l'ouverture de l'écran. Purgé à l'envoi, sur suppression explicite (confirmation à l'« Annuler »), ou après 7 jours.

Hors v1 : file d'attente hors-ligne des signalements (Background Sync) — voir §7 et §10 ; le brouillon local ci-dessus ne couvre que la perte accidentelle de saisie, pas l'envoi sans réseau.

### 6.3 Détail (`/s:numéro`)

- **URL** : `/s` suivi du numéro, ex. `/s45783` : c'est la référence (§4) en minuscule. `/S45783` redirige vers `/s45783`, et l'ancienne URL `/k/:id` (UUID, liens partagés avant l'introduction des références) redirige vers `/s:numéro` — redirections 301 par le Worker, et côté app pour une navigation interne. Un numéro inconnu (ou non visible) affiche « Signalement introuvable ». Aucune autre route ne commence par `s` suivi d'un chiffre.
- La référence (`S45783`) est affichée sur le détail, avec un bouton pour la copier.

- Carte réduite, commune du signalement sous la carte (si le point est dans une commune connue, cf. `commune_name` §4), photos (galerie), catégorie, importance, statut avec date, auteur (pseudo), compteur de confirmations, bouton « Je confirme » (toggle, désactivé pour l'auteur), proposition de solution si renseignée.
- Historique des statuts en frise verticale : la création du signalement, puis une étape par changement (nouveau statut, date, acteur, note éventuelle — ex. « CAPB — intervention programmée semaine 38 »), plus une étape « Relancé » datée par relance (§6.6) — le destinataire n'est jamais affiché ; sur écran large, les commentaires et leur formulaire passent dans une colonne à droite.
- Commentaires chronologiques, formulaire pour les connectés. Édition/suppression de ses propres commentaires.
- Actions contextuelles selon rôle : Modifier / Supprimer (auteur si `new`, moderator, admin) ; Changer le statut (authority, moderator selon §3, sans « Transmis » qui passe par la transmission, §6.6) avec note ; Masquer un commentaire (moderator, admin).
- Bouton de partage (Web Share API, fallback copie de lien). Balises Open Graph pour l'aperçu.
- **Ouverture en modale (ordinateur)** : sur un appareil à pointeur fin, un clic sur un marqueur de la carte ouvre le détail dans une modale par-dessus la carte, qui reste montée (position, zoom et filtres conservés). L'URL est `/s:numéro`, identique à celle de la page : elle reste partageable et atteignable directement. La modale se ferme par une croix, Échap, un clic sur le fond ou le bouton Précédent du navigateur, et revient à `/`. Échap ne ferme qu'une couche à la fois (visionneuse photo, puis modale). Dans tous les autres cas (lien direct ou partagé, nouvel onglet, mobile, accès depuis `/me`, `/admin` ou `/new`), c'est la page complète. Un rechargement avec la modale ouverte la rouvre, sur la carte en vue initiale.

### 6.4 Connexion (`/login`)

- Email → Turnstile invisible → `signInWithOtp` → saisie du code à 6 chiffres (autofill SMS/mail géré par `autocomplete="one-time-code"`).
- Première connexion : choix d'un pseudo (facultatif, sinon « Usager »).
- L'email saisi est conservé en `sessionStorage` (jamais dans l'URL) et effacé une fois connecté, pour qu'un aller-retour vers la politique de confidentialité (lien sous le formulaire) ne le perde pas. Le paramètre `?next=` est préservé : « Retour » ramène à l'URL exacte de `/login`.
- Session persistante (localStorage). Déconnexion dans `/me`.

### 6.5 Mon espace (`/me`)

Liste de mes signalements avec statut, mes confirmations, modification du pseudo, suppression de compte (RGPD : anonymise les signalements — `author_id` vers un profil « compte supprimé » — plutôt que les supprimer, pour préserver la donnée collective ; l'utilisateur en est informé).

### 6.6 Administration (`/admin`, rôles ≥ moderator)

Points d'entrée (rôles ≥ moderator uniquement, jamais affichés aux autres) : un lien « Accéder à l'administration » dans `/me`, et le bouton bouclier de la carte (§6.1), sur tous les appareils. Masquer un lien n'est que cosmétique : la garde de route et la RLS font foi. Mise en page : sous 768 px, la table des signalements devient une liste de cartes et les filtres passent sur deux colonnes ; à partir de 768 px, table et filtres en ligne.

- Table paginée de tous les signalements avec filtres (statut, catégorie, commune, période), tri, recherche texte. Le filtre commune est une liste déroulante des seules communes qui ont au moins un signalement (nom et nombre de signalements, RPC `report_communes()`), filtrée par code INSEE (`?commune=`). Chaque ligne affiche la référence (§4). Une recherche de la forme `S45783`, `s45783` ou `45783` trouve aussi le signalement de ce numéro (en plus des titres qui contiennent le texte). Le tri porte sur la date de création, les confirmations ou les commentaires (par défaut : plus récents d'abord), s'applique côté serveur avec un départage stable pour que la pagination reste cohérente, et se reflète dans l'URL comme les filtres ; « Réinitialiser » le remet au défaut. Les en-têtes de colonnes sont des boutons (`aria-sort`) ; sous 768 px, une liste déroulante « Trier par » les remplace. Icône ampoule sur les signalements qui ont une solution proposée, avec « Solution proposée » en infobulle au survol (dans la liste de cartes, sans survol possible, le libellé est affiché à côté de l'icône).
- **Sélection** : une case à cocher par ligne (et par carte sous 768 px), et « Tout sélectionner » qui propose, une fois la page cochée, d'étendre la sélection à **tous les résultats du filtre** (au plus 1 000), pas seulement à la page affichée. La sélection est effacée quand un filtre ou le tri change. Une barre d'actions apparaît dès qu'un signalement est sélectionné, avec le nombre sélectionné :
  - **Changer le statut** : le menu ne propose que les statuts accessibles au rôle courant depuis le statut d'au moins un signalement sélectionné (§3), jamais « Transmis » (réservé à « Transmettre »), avec une note facultative commune. La confirmation donne le nombre de signalements qui changeront de statut et liste à part ceux pour lesquels la transition est interdite : ils sont retirés de la sélection avant l'envoi, jamais ignorés en silence. L'envoi est tout ou rien (`change_reports_status()`, §4).
  - **Exporter la sélection** : le CSV de transmission décrit ci-dessous, sans changer aucun statut.
  - **Transmettre** (`moderator`, `admin`) : voir ci-dessous.
  - Plus tard : marquer doublon (sélection de l'original), supprimer.
- **Transmettre à une collectivité** : une boîte de dialogue en trois temps, ouverte depuis la barre d'actions ou depuis un bouton « Transmettre » de l'onglet « Signalements » (qui préremplit la sélection) :
  1. **Périmètre** : commune (le filtre commune de la table) et choix entre « Nouveaux seulement » (`new`) et « Nouveaux et relances » (`new` + `transmitted` dont la dernière transmission date de 30 jours ou plus). Ouverte depuis une sélection manuelle, la boîte garde cette sélection, en retire ce qui n'est ni transmissible ni relançable et l'indique. Le décompte distingue les nouveaux et les relances. Champ « Destinataire » obligatoire, en texte libre (ex. « Mairie d'Anglet — service voirie ») ; la boîte propose les destinataires déjà saisis pour la même commune. Note facultative.
  2. **Télécharger le CSV**. C'est ce téléchargement qui fige la liste : l'étape suivante porte sur exactement ces signalements, même si d'autres sont arrivés entre-temps.
  3. **Confirmer l'envoi** (désactivé tant que le CSV n'a pas été téléchargé) : « N signalements passeront à Transmis, M relances seront enregistrées. Confirmez-vous avoir envoyé le fichier à {destinataire} ? » → `transmit_reports()` (§4). En cas de refus (un signalement a changé de statut entre-temps, par exemple), rien n'est enregistré et la boîte propose de recalculer la liste.
- **CSV de transmission** (et d'export de la sélection) : fait pour être lu par une collectivité, distinct de l'export public brut (§6.7). En-têtes en français, séparateur `;`, UTF-8 avec BOM (ouverture directe dans Excel), une ligne par signalement, colonnes dans cet ordre : Référence, Lien fiche (`https://101ameliorations.org/s45783`), Latitude, Longitude, Adresse, Commune, Catégorie (avec la précision pour « Autre »), Importance, Statut, Titre, Description, Créé le, Première transmission, Dernière transmission, Solution proposée, Confirmations (nombre), Photos (nombre). **Adresse** : numéro et voie (ex. « 7 Avenue Jean Rostand »), colonne `reports.address` obtenue par géocodage inverse auprès de la Géoplateforme de l'IGN (`data.geopf.fr/geocodage`, données de la Base Adresse Nationale, gratuit, sans clé). Elle est calculée par le client à la création du signalement (sans bloquer l'envoi si le service ne répond pas), effacée par la base dès que la position change, et complétée au moment de l'export pour les signalements qui n'en ont pas encore (anciens signalements, échec à la création, position modifiée) par un appel groupé, puis enregistrée via la RPC `fill_report_addresses` (`moderator`, `admin`). Rattrapage des signalements antérieurs : script ponctuel `npm run backfill:addresses` (`scripts/backfill-report-addresses.ts`, `SUPABASE_URL` + clé secrète `service_role` en variables d'environnement, jamais commitée), lancé une fois par environnement (staging puis production) après le déploiement de la migration ; relançable sans risque. Vide quand aucune adresse française n'existe à moins de 200 m (côté espagnol notamment). Un échec du géocodage ne bloque jamais l'export : les cellules concernées restent vides et la barre de sélection indique combien. Aucune donnée personnelle. Pas de liens directs vers les photos : la fiche les montre toutes, à jour, avec l'historique et les commentaires. Nom du fichier : `101ameliorations-{commune}-{AAAA-MM-JJ}.csv`. Généré côté client.
- File « à trier » : signalements `new` de plus de 7 jours.
- `admin` uniquement : gestion des rôles (rechercher un profil par email via RPC security definer, changer le rôle, renseigner `organization`).
- Onglet « Aide » (dernier onglet, tous les rôles ≥ moderator) : le même contenu que la page publique `/statuts` (§6.1), un seul texte pour les deux, plus la mention de la file « à trier » et la procédure « Transmettre à une commune » pas à pas (filtrer la commune, « Transmettre », choisir le périmètre et le destinataire, télécharger le CSV, l'envoyer par mail, confirmer l'envoi ; relances après 30 jours), absente de `/statuts`. Les transitions affichées sont tirées de celles du menu de changement de statut.
- Statistiques simples : signalements par statut, par catégorie, par mois, délai moyen de résolution.

### 6.8 Liens de campagne (`/r/:slug`)

Lien court `https://101ameliorations.org/r/<slug>` : redirection 302 (`Cache-Control: no-store`) vers la destination du lien (chemin interne, `/` par défaut) avec `utm_source`, `utm_medium`, `utm_campaign` et `utm_content` (omis s'il est vide). Slug inconnu ou lien désactivé : redirection vers `/` sans paramètres. Chaque passage est enregistré (slug + horodatage). Convention de nommage et données stockées : `docs/campaign-tracking.md`. Côté client, `src/features/attribution/` lit les `utm_*` à l'arrivée, mémorise `first_touch` (écrit une seule fois) et `last_touch`, puis nettoie l'URL ; l'attribution est transmise à l'inscription et stockée dans la table privée `profile_attributions` (immuable, jamais lisible par les clients), les installations dans `install_events`. Mesure des visites : Umami (§8).

Gestion : page `/campaigns`, réservée à `can_manage_campaigns` (et aux `admin`) et indépendante de `/admin` — un gestionnaire de campagnes sans rôle de modération n'accède pas à `/admin`, un modérateur sans le droit n'accède pas à `/campaigns`. Point d'entrée : un lien « Gérer les campagnes » dans `/me`, à côté de « Accéder à l'administration », chacun affiché selon son propre droit ; pas de raccourci sur la carte. Deux onglets (`?tab=results` pour le second) :

- **Liens** : bouton « Créer un lien » (formulaire replié par défaut ; l'émetteur se choisit dans la liste ou se crée avec « Nouvel émetteur… » : nom libre, aperçu de l'identifiant, confirmation avant la création, effectuée au moment de « Créer le lien » ; le type de support vaut « Non précisé » par défaut), puis la liste des liens actifs, filtrable par campagne et par émetteur ; les liens désactivés s'affichent sur demande. Chaque lien montre son adresse courte, sa description, son nombre de scans et trois actions : copier le lien, QR code, modifier (destination, activer / désactiver). Le QR code (copie de l'image, SVG, PNG haute résolution) se déplie sous son lien, un seul à la fois dans toute la page, pour qu'un téléphone ne puisse pas scanner le mauvais. Chaque panneau déplié (QR code, modification) porte son propre bouton « Fermer ».
- **Résultats** (lecture seule) : scans → inscriptions → installations → signalements (ceux des comptes venus du canal, hors rejetés et doublons) et taux de conversion, avec le nombre de signalements par inscription, en tableaux par émetteur, par campagne et par lien, attribués au premier ou au dernier contact.

### 6.7 Export

Page ou lien `/export` : CSV et GeoJSON (signalements — la référence `S45783` en première colonne, `ref`, et celle de l'original d'un doublon, `duplicate_of_ref`, en plus des UUID — + localisation administrative — code INSEE, commune, SIREN et nom de l'intercommunalité — + statut + compteurs, sans données personnelles), générés côté client depuis une RPC paginée, ou via une Edge Function si le volume l'exige. Public. Accessible depuis la feuille « À propos » de la carte (§6.1) et, sur desktop uniquement, depuis le bas du panneau de filtres (« Télécharger toutes les données » : l'export ignore les filtres de la carte). La feuille de filtres mobile ne porte pas ce lien : « À propos » y suffit. L'export d'une sélection depuis `/admin` utilise le format de transmission (§6.6), pas celui-ci.

## 7. PWA

- `vite-plugin-pwa` : manifest (nom, icônes, `display: standalone`, thème), service worker en `autoUpdate`.
- Mise à jour sans rechargement imposé : la nouvelle version s'installe en arrière-plan et prend effet au prochain changement de page dans l'app (sauf ouverture ou fermeture de la fiche en modale sur la carte, qui garde la carte montée) ou au prochain chargement. L'app vérifie aussi s'il existe une mise à jour quand elle revient au premier plan.
- Cache : coquille applicative + tuiles récentes (`CacheFirst`, limite 2000 entrées, 30 jours). Données Supabase en `NetworkFirst`.
- Bandeau « Installer l'application » discret (événement `beforeinstallprompt`) ; instructions manuelles pour iOS.
- `start_url` = `/?launch=pwa` (le paramètre `launch` ne modifie jamais l'attribution). Les routes `/r/*` ne passent jamais par le cache du service worker, dont la correspondance ignore les paramètres d'URL. Une installation est comptée via `appinstalled`, et sur iOS au premier lancement en mode standalone. Sur iOS, le stockage de l'app installée étant séparé de celui de Safari, le Worker sert `/ios-manifest.webmanifest` dont le `start_url` embarque l'attribution (valeurs validées), restaurée seulement dans un stockage vide.
- Hors v1 : file d'attente hors-ligne des signalements (Background Sync).

## 8. Stack et outillage

- **Front** : React 19, Vite, TypeScript strict, Tailwind, react-router, react-leaflet + leaflet.markercluster, `lucide-react` (icônes), `@supabase/supabase-js`, TanStack Query, zod (validation des formulaires), `browser-image-compression`, `exifr`.
- **Back** : Supabase (projet région EU). Supabase CLI, migrations versionnées, `supabase db reset` pour un environnement local. Types TypeScript générés (`supabase gen types`).
- **Auth** : email OTP. Templates d'email en français. Nom d'expéditeur = nom de l'asso.
- **Hébergement** : Cloudflare Worker (assets statiques + fallback SPA) connecté au repo GitHub (`main` → prod, branches → preview via CI). Variables : `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_MAPTILER_KEY`, `VITE_TURNSTILE_SITE_KEY`, `VITE_TILE_BASE_URL` (optionnelle, inutilisée en prod — voir README, section variables d'environnement). Pas de variable pour la zone de service : elle est lue au runtime depuis `settings.service_area_bbox`, pas passée à la compilation.
- **Mesure d'audience** : Umami Cloud, sans cookie, chargé seulement si `VITE_UMAMI_WEBSITE_ID` est défini (build de production). Facultatif : l'attribution des campagnes n'en dépend pas.
- **Qualité** : ESLint + Prettier, tests unitaires (Vitest) sur les utilitaires (bbox, compression, transitions de statut), tests RLS en SQL (`supabase test db`), Playwright sur le parcours de création.
- **i18n** : textes UI en français, isolés dans un fichier de messages (une seconde langue — basque — n'est pas prévue en v1 mais ne doit pas demander de refonte).
- **Monitoring** : Sentry (front) gratuit, alertes Supabase sur quota.
- **Sauvegardes** : le plan gratuit Supabase n'en fait aucune. Workflow GitHub Actions nocturne (`.github/workflows/backup.yml`) : dump de la base chiffré avec `age` et copie des photos vers un bucket Cloudflare R2 en juridiction UE, restauration vérifiée à chaque exécution, surveillance par healthchecks.io. Dump supplémentaire avant chaque migration de production. Détail et procédure de restauration : README, section « Sauvegardes et restauration ».

## 9. Plan de construction (pour Claude Code)

Chaque étape se termine par un déploiement preview testé sur téléphone réel.

1. **Socle** — Repo, Vite/React/TS/Tailwind, Supabase CLI, migration initiale (types, tables, triggers, RLS), génération des types, Cloudflare Worker branché. _Critère : `supabase db reset` passe, page vide déployée en HTTPS._
2. **Carte + lecture** — Carte Leaflet, chargement par bbox, marqueurs, clustering, page détail en lecture seule. Données de test insérées par seed. _Critère : navigation fluide sur mobile avec 500 signalements seedés._
3. **Auth OTP** — Login, profil, pseudo, `/me`. _Critère : parcours email → code → session persistante._
4. **Création** — Feuille de création en 4 étapes, géoloc, pin, détection de doublons, confirmation +1, validation zod, rate limits. Sans photos. _Critère : signalement créé en < 60 s depuis un téléphone._
5. **Photos** — Compression, EXIF GPS, upload Storage, galerie. _Critère : 12 photos de 4 Mo uploadées en < 10 s en 4G._
6. **Commentaires + filtres + tri + URL partageable.**
7. **Cycle de vie** — Transitions de statut, historique, notes, rôles `moderator`/`authority`, `/admin`. _Critère : tests SQL des transitions interdites._
8. **PWA + export + OG + Sentry.**
9. **Durcissement** — Turnstile, revue RLS, suppression de compte, Playwright, mentions légales / politique de confidentialité.
10. **Sélection et actions par lot** — Sélection dans la table `/admin` (y compris tous les résultats du filtre), changement de statut par lot (`change_reports_status()`), export CSV de la sélection au format de transmission. _Critère : tests SQL du changement par lot (tout ou rien, transitions interdites refusées pour chaque rôle)._
11. **Transmission aux collectivités** — Journal des transmissions (tables, reprise de l'historique, RLS), `transmit_reports()`, boîte de dialogue en trois temps, étape « Relancé » sur la fiche. _Critère : tests SQL (relance avant 30 jours refusée, `authority` et `user` refusés, destinataire illisible pour un anonyme)._

## 10. Hors périmètre v1 (candidats v2)

- Signalement hors-ligne avec synchronisation différée.
- Notifications email à l'auteur lors d'un changement de statut (simple à ajouter via webhook Supabase → Resend).
- Abonnement à une zone (« me prévenir des nouveaux signalements sur mon trajet »).
- Import/export vers les outils de la collectivité (API dédiée).
- Envoi des transmissions par email depuis l'app (§6.6) : carnet d'adresses par commune (table réservée aux rôles ≥ moderator), envoi par une Edge Function ou le Worker via un service transactionnel (Cloudflare Email Sending, Resend…), CSV en pièce jointe, `Reply-To` de l'asso, domaine authentifié (SPF, DKIM, DMARC). Les statuts ne changent que si le service a accepté le message : envoi `pending` → appel avec clé d'idempotence → passage des statuts et de l'envoi à `sent` dans une transaction, finalisation rejouable sans renvoyer le mail. Canal `email` dans `transmission_batches`.
- Export Excel (.xlsx) du CSV de transmission et de l'export public : l'app Google Sheets sur téléphone ignore le BOM UTF-8 et affiche mal les accents d'un CSV (« RÃ©fÃ©rence ») ; un fichier .xlsx s'ouvre correctement partout. Demande l'ajout d'une bibliothèque à la stack.
- Version basque de l'interface.
- Tracés linéaires (un signalement sur un tronçon plutôt qu'un point).

## 11. Décisions prises (07/09/2026)

1. **Catégories** (mises à jour le 17/09/2026, remplace la liste placeholder) : `category_1` « Trou / bosse ou chaussée abîmée », `category_2` « Obstacle sur la piste », `category_3` « Problème de signalisation / marquage », `category_4` « Rupture de continuité », `category_5` « Zone de conflit avec automobiliste », `category_6` « Zone de conflit avec autres usagers », `category_7` « Autre (préciser) » — avec un champ `category_other` requis pour ce dernier. Sélection par liste déroulante obligatoire, sans valeur par défaut. Paramétrage par le rôle `moderator` : v2.
2. **Nom** : « 101améliorations ». Domaine initial `101ameliorations.workers.dev` (gratuit Cloudflare), puis domaine personnalisé `101ameliorations.org` sans impact sur le code. Expéditeur des emails : « 101améliorations ».
3. **Tuiles** : MapTiler.
4. **Conservation** : signalements `resolved` et `validated` masqués de la carte par défaut après 90 jours, conservés en base et dans l'export.
5. **Contact auteur** : `authority`, `moderator` et `admin` peuvent consulter l'email de l'auteur d'un signalement (v1). Notifications automatiques : v2.
6. **Sauvegardes** (11/10/2026) : un dump par jour (perte maximale acceptée : 24 h), conservé selon une rotation 7 quotidiens / 4 hebdomadaires / 6 mensuels ; dump avant migration conservé 30 jours ; photos supprimées dans l'app retirées de la copie après 30 jours. Une donnée supprimée peut donc subsister jusqu'à 6 mois dans les sauvegardes (mentionné dans la politique de confidentialité).
7. **Transmission aux collectivités** (19/12/2026) : transmission d'une sélection par export CSV envoyé à la main, journalisée ; relance possible 30 jours après la dernière transmission ; dates de transmission et de relance publiques, destinataire jamais public ; pas de liens directs vers les photos dans le CSV (la fiche suffit) ; envoi par email depuis l'app reporté en v2.
8. **« Transmis » seulement par la transmission** (30/12/2026) : plus de passage manuel à `transmitted` (fiche ou lot) ; tout passe par « Transmettre », qui journalise l'envoi. À rouvrir, avec inscription au journal, si des transmissions individuelles s'avèrent nécessaires. Procédure de transmission décrite dans l'onglet « Aide » de `/admin`.
