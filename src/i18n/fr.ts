// All user-facing strings live here (see CLAUDE.md). Never hardcode French in components.

// French thousands grouping ("1 234"), for counts shown large enough to need it.
const countFormat = new Intl.NumberFormat('fr-FR')
function formatCount(count: number): string {
  return countFormat.format(count)
}

// "56", "126", "1,7k", "12k": exact below 1 000, then a decimal only while
// the figure has one digit, with the unit glued to the number as in "1,7k"
// (Intl puts a space before it).
const compactCountFormats = [1, 0].map(
  (maximumFractionDigits) =>
    new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits }),
)
function formatCompactCount(count: number): string {
  if (count < 1000) return String(count)
  const format = count < 10_000 ? compactCountFormats[0] : compactCountFormats[1]
  return format.format(count).replace(/\s/g, '')
}

export const fr = {
  app: {
    name: '101améliorations',
    tagline:
      'Signalement des problèmes sur les voies cyclables du Pays basque et du sud des Landes',
  },
  common: {
    loading: 'Chargement…',
    error: 'Une erreur est survenue.',
    retry: 'Réessayer',
    anonymousAuthor: 'Usager',
    back: 'Retour',
    close: 'Fermer',
  },
  category: {
    category_1: 'Trou / bosse ou chaussée abîmée',
    category_2: 'Obstacle sur la piste',
    category_3: 'Problème de signalisation / marquage',
    category_4: 'Rupture de continuité',
    category_5: 'Zone de conflit avec automobiliste',
    category_6: 'Zone de conflit avec autres usagers',
    category_7: 'Autre (préciser)',
    category_8: 'Manque de stationnement',
  },
  importance: {
    low: 'Faible',
    medium: 'Moyenne',
    high: 'Élevée',
  },
  // Same three values as `importance` above, spelled out for contexts (badges)
  // where the value appears on its own, without a preceding "Importance" label.
  importanceBadge: {
    low: 'Importance faible',
    medium: 'Importance moyenne',
    high: 'Importance élevée',
  },
  status: {
    new: 'Nouveau',
    transmitted: 'Transmis',
    acknowledged: 'Pris en compte',
    in_progress: 'En cours de traitement',
    resolved: 'Résolu',
    validated: 'Validé',
    rejected: 'Rejeté',
    duplicate: 'Doublon',
  },
  role: {
    user: 'Usager',
    moderator: 'Modérateur',
    authority: 'Collectivité',
    admin: 'Administrateur',
  },
  notFound: {
    title: 'Page introuvable',
    body: "Cette page n'existe pas.",
  },
  errorPage: {
    title: 'Une erreur est survenue',
    body: "Quelque chose s'est mal passé. Vous pouvez recharger la page ou revenir à la carte.",
    reload: 'Recharger la page',
    backToMap: 'Retour à la carte',
  },
  map: {
    loadError: 'Impossible de charger les signalements de cette zone.',
    viewDetail: 'Voir le détail',
    confirmationsCount: (count: number) =>
      count === 0
        ? 'Aucune confirmation'
        : count === 1
          ? '1 confirmation'
          : `${count} confirmations`,
    // Total counter at the top of the map (spec §6.1). `totalReportsCount` is
    // the highlighted figure, compact from 1 000 on ("1,7k") so the pill fits
    // between the side buttons on any phone; `totalReportsLabel` follows it;
    // `totalReportsExact` is the full sentence read out to screen readers.
    totalReportsCount: (count: number) => formatCompactCount(count),
    totalReportsLabel: (count: number) => (count <= 1 ? 'signalement !' : 'signalements !'),
    totalReportsExact: (count: number) =>
      count <= 1 ? `${count} signalement au total` : `${formatCount(count)} signalements au total`,
    reportHere: 'Signaler ici',
    reportWhereIAm: 'Signaler là où je suis',
    draftInProgress: 'Déclaration en cours — reprendre',
    longPressHint: 'Astuce : maintenez appuyé sur la carte pour signaler à un point précis.',
    resultsCount: (count: number) =>
      count === 0
        ? 'Aucun signalement affiché'
        : count === 1
          ? '1 signalement affiché'
          : `${count} signalements affichés`,
    filters: {
      open: 'Filtres',
      // The button's accessible name once at least one filter differs from
      // the default — CLAUDE.md: user-facing text lives only here, never
      // built by joining strings inside a component.
      openActive: 'Filtres (actifs)',
      title: 'Filtres',
      close: 'Fermer',
      categoryLabel: 'Catégorie',
      importanceLabel: 'Importance',
      statusLabel: 'Statut',
      // Shown next to a group's label while none of its chips is selected:
      // an empty selection shows everything, not nothing.
      anyCategory: 'Toutes',
      anyImportance: 'Toutes',
      anyStatus: 'Tous',
      periodLabel: 'Période',
      periodAny: 'Toute période',
      period: {
        '7d': '7 derniers jours',
        '30d': '30 derniers jours',
        '90d': '90 derniers jours',
      },
      reset: 'Réinitialiser',
      viewResults: (count: number) =>
        count === 0
          ? 'Voir la carte'
          : count === 1
            ? 'Voir le signalement'
            : `Voir les ${count} signalements`,
      emptyWithFilters: 'Aucun signalement avec ces filtres',
      exportLink: 'Télécharger toutes les données',
    },
    layer: {
      // A stable name, not an action label that flips with the state
      // ("Afficher le plan"/"Afficher la vue satellite"): paired with
      // aria-pressed on the toggle button, a label that also changes would
      // have a screen reader announce e.g. "Afficher le plan, pressed" while
      // satellite is showing — ARIA guidance is that a toggle's name
      // shouldn't change with its own pressed state.
      satelliteView: 'Vue satellite',
    },
    controls: {
      zoomIn: 'Zoomer',
      zoomOut: 'Dézoomer',
      locate: 'Me localiser',
      locating: 'Localisation…',
      locateError: 'Position indisponible',
      locateOutOfArea: 'Hors de la zone de service',
    },
  },
  detail: {
    dialogLabel: 'Détail du signalement',
    notFoundTitle: 'Signalement introuvable',
    notFoundBody: "Ce signalement n'existe pas ou n'est plus visible.",
    loadError: 'Impossible de charger ce signalement.',
    reportedBy: 'Signalé par',
    badgesLabel: 'Catégorie, importance et statut',
    proposedSolutionLabel: 'Proposition de solution',
    communeLabel: 'Commune :',
    resolvedOn: (date: string) => `Résolu le ${date}`,
    updatedOn: (date: string) => `Mis à jour le ${date}`,
    confirmations: 'Confirmations',
    duplicateOfNotice: (ref: string) =>
      `Ce signalement est marqué comme doublon du signalement ${ref}.`,
    ref: {
      label: 'Référence',
      copy: (ref: string) => `Copier la référence ${ref}`,
      copied: 'Référence copiée.',
      copyError: 'Impossible de copier la référence.',
    },
    confirm: 'Je confirme',
    confirmed: 'Confirmé',
    confirmError: "Impossible d'enregistrer votre confirmation.",
    photosLoadError: 'Impossible de charger les photos.',
    photoAlt: (index: number) => `Photo ${index} du signalement`,
    closePhoto: 'Fermer la photo',
    previousPhoto: 'Photo précédente',
    nextPhoto: 'Photo suivante',
    lifecycle: {
      historyTitle: 'Historique des statuts',
      historyLoadError: "Impossible de charger l'historique.",
      createdStep: 'Signalement créé',
      remindedStep: 'Relancé',
      remindedNote: 'Le signalement a de nouveau été transmis à la collectivité.',
      changeStatusTitle: 'Changer le statut',
      newStatusLabel: 'Nouveau statut',
      noteLabel: 'Note (facultative)',
      notePlaceholder: 'Ex. : intervention programmée semaine 38…',
      invalidNote: 'La note ne peut pas dépasser 500 caractères.',
      submit: 'Valider',
      submitting: 'Enregistrement…',
      submitError: 'Impossible de changer le statut.',
      cancel: 'Annuler',
      noTransitionsAvailable: 'Aucun changement de statut disponible pour votre rôle.',
    },
    editReport: 'Modifier',
    edit: {
      title: 'Modifier le signalement',
      submit: 'Enregistrer',
      submitting: 'Enregistrement…',
      cancel: 'Annuler',
      saved: 'Modifications enregistrées.',
      submitError: "Impossible d'enregistrer les modifications.",
      forbiddenError: 'Vous ne pouvez plus modifier ce signalement.',
      photosLabel: 'Photos',
      photosNotice: 'Les ajouts et suppressions de photos sont enregistrés immédiatement.',
      addPhotoError: "Impossible d'ajouter cette photo.",
      addPhotoPartialError: (count: number) =>
        count === 1
          ? "1 photo n'a pas pu être ajoutée."
          : `${count} photos n'ont pas pu être ajoutées.`,
      removePhoto: 'Supprimer cette photo',
      removePhotoConfirm: 'Supprimer cette photo ?',
      removePhotoError: 'Impossible de supprimer cette photo.',
    },
    deleteReport: 'Supprimer',
    deleteReportConfirm: 'Supprimer définitivement ce signalement ?',
    deleteReportError: 'Impossible de supprimer ce signalement.',
    deleting: 'Suppression…',
    share: 'Partager',
    shareTitle: (title: string) => `${title} — 101améliorations`,
    linkCopied: 'Lien copié dans le presse-papiers.',
    shareError: 'Impossible de partager ce signalement.',
    authorContact: {
      reveal: "Voir l'email de l'auteur",
      loading: 'Chargement…',
      error: "Impossible de récupérer l'email de l'auteur.",
      notice: 'Cette consultation est enregistrée (voir la politique de confidentialité).',
    },
  },
  comments: {
    title: 'Commentaires',
    titleWithCount: (count: number) => `Commentaires (${count})`,
    loadError: 'Impossible de charger les commentaires.',
    empty: 'Aucun commentaire pour le moment.',
    loginPrompt: 'Connectez-vous pour commenter.',
    placeholder: 'Votre commentaire…',
    submit: 'Publier',
    submitting: 'Publication…',
    submitError: 'Impossible de publier ce commentaire.',
    rateLimitError: 'Vous avez atteint la limite de commentaires pour aujourd’hui.',
    invalidBody: 'Le commentaire doit contenir entre 1 et 1000 caractères.',
    edit: 'Modifier',
    save: 'Enregistrer',
    saving: 'Enregistrement…',
    saveError: "Impossible d'enregistrer cette modification.",
    cancel: 'Annuler',
    delete: 'Supprimer',
    deleting: 'Suppression…',
    deleteError: 'Impossible de supprimer ce commentaire.',
    deleteConfirm: 'Supprimer ce commentaire ?',
    editedNotice: 'Modifié',
    hide: 'Masquer',
    unhide: 'Réafficher',
    hiddenNotice: 'Commentaire masqué (visible par la modération)',
    hideError: 'Impossible de masquer ce commentaire.',
  },
  auth: {
    signIn: 'Se connecter',
    mySpace: 'Mon espace',
  },
  login: {
    title: 'Connexion',
    emailStep: {
      label: 'Adresse email',
      placeholder: 'vous@exemple.fr',
      submit: 'Recevoir le code',
      submitting: 'Envoi en cours…',
      privacyLink: 'Comment sont utilisées vos données ? Politique de confidentialité',
    },
    codeStep: {
      instructions: (email: string) =>
        `Saisissez le code à 6 chiffres envoyé à ${email}. Si vous ne recevez pas l'email, pensez à regarder dans vos spams.`,
      label: 'Code de connexion',
      submit: 'Valider',
      submitting: 'Vérification…',
      changeEmail: "Modifier l'adresse",
      resend: 'Renvoyer un code',
      resendCooldown: (seconds: number) => `Renvoyer un code (${seconds}s)`,
    },
    nicknameStep: {
      title: 'Choisissez un pseudo',
      body: 'Facultatif : il sera affiché sur vos signalements. Sans pseudo, vous apparaissez comme « Usager ».',
      label: 'Pseudo',
      invalidLength: 'Le pseudo doit contenir entre 2 et 40 caractères.',
      submit: 'Enregistrer',
      skip: 'Passer',
    },
    turnstile: {
      interactive: 'Merci de confirmer que vous n’êtes pas un robot pour continuer.',
      reference: (ref: string) => `Référence : ${ref}`,
    },
    errors: {
      invalidEmail: 'Adresse email invalide.',
      invalidOrExpiredCode: 'Code incorrect ou expiré. Vérifiez le code ou demandez-en un nouveau.',
      rateLimited: 'Trop de tentatives. Veuillez réessayer dans quelques minutes.',
      signupDisabled: 'Les inscriptions sont temporairement fermées.',
      network: 'Impossible de contacter le serveur. Vérifiez votre connexion.',
      captcha: 'Échec de la vérification anti-robot. Veuillez réessayer.',
      unknown: 'Une erreur est survenue. Veuillez réessayer.',
    },
  },
  me: {
    title: 'Mon espace',
    myReports: 'Mes signalements',
    myReportsEmpty: "Vous n'avez pas encore fait de signalement.",
    myReportsEmptyCta: 'Voir la carte',
    loadError: 'Impossible de charger vos signalements.',
    roleLabel: 'Rôle',
    adminLink: "Accéder à l'administration",
    campaignsLink: 'Gérer les campagnes',
    organizationLabel: 'Organisation',
    pseudoLabel: 'Pseudo',
    pseudoSave: 'Enregistrer',
    pseudoSaved: 'Pseudo enregistré.',
    signOut: 'Se déconnecter',
    deleteAccount: {
      title: 'Supprimer mon compte',
      body: "Vos signalements, photos et commentaires ne seront pas supprimés : ils seront anonymisés (attribués à « Compte supprimé ») afin de préserver les données utiles à l'association et à la collectivité. Vos confirmations (+1) seront, elles, définitivement retirées. Cette action est irréversible.",
      confirmPrompt: 'Confirmez-vous la suppression définitive de votre compte ?',
      trigger: 'Supprimer mon compte…',
      confirm: 'Oui, supprimer définitivement',
      cancel: 'Annuler',
      deleting: 'Suppression…',
      error: 'Impossible de supprimer votre compte.',
    },
  },
  newReport: {
    title: 'Signaler un problème',
    cancel: 'Annuler',
    draft: {
      resumeTitle: 'Déclaration en cours',
      resumeBody: (savedAt: string) =>
        `Vous avez une déclaration non envoyée, enregistrée le ${savedAt}. Voulez-vous la reprendre ?`,
      resumeAction: 'Reprendre ma déclaration',
      startNewAction: 'Commencer une nouvelle déclaration ici',
      cancelTitle: 'Abandonner la déclaration ?',
      cancelBody: 'Vous pouvez garder ce que vous avez saisi et le reprendre plus tard.',
      cancelKeep: 'Garder le brouillon',
      cancelDiscard: 'Supprimer la déclaration',
    },
    outOfArea: {
      title: 'Hors zone de signalement',
      body: "Ce point est hors de la zone couverte par l'application. Déplacez le repère pour continuer.",
    },
    position: {
      title: 'Position du problème',
      instructions: 'Déplacez le repère pour ajuster la position exacte.',
      accuracyGood: (accuracyM: number) => `Précision GPS : ${Math.round(accuracyM)} m`,
      accuracyPoor: 'Précision GPS insuffisante : affinez la position manuellement.',
      geolocationDenied: 'Géolocalisation indisponible : placez le repère manuellement.',
      continue: 'Continuer',
    },
    duplicates: {
      title: 'Signalements à proximité',
      body: 'Un ou plusieurs signalements existent déjà près de cette position. Est-ce le même problème ?',
      sameProblem: "C'est le même problème → je confirme",
      alreadyMine: "Je l'ai déjà signalé → annuler",
      differentProblem: "Non, c'est un autre problème → continuer",
      loadError: 'Impossible de vérifier les doublons.',
      confirmed: 'Confirmation enregistrée. Merci !',
    },
    form: {
      title: 'Décrire le problème',
      categoryLabel: 'Catégorie',
      categoryPlaceholder: 'Choisir une catégorie…',
      categoryOtherLabel: 'Précisez',
      categoryOtherPlaceholder: 'Nature du problème…',
      importanceLabel: 'Importance',
      titleLabel: 'Titre',
      titlePlaceholder: 'Ex. : nid de poule sur la piste cyclable',
      descriptionLabel: 'Description',
      descriptionPlaceholder: 'Précisez si besoin…',
      proposedSolutionLabel: 'Proposition de solution',
      proposedSolutionPlaceholder: 'Comment résoudre ce problème ?',
      invalidCategory: 'Choisissez une catégorie.',
      invalidCategoryOther: 'Précisez la nature du problème (120 caractères maximum).',
      invalidTitle: 'Le titre doit contenir entre 5 et 120 caractères.',
      invalidDescription: 'La description ne peut pas dépasser 2000 caractères.',
      invalidProposedSolution: 'La proposition de solution ne peut pas dépasser 2000 caractères.',
      photosLabel: 'Photos',
      addPhoto: 'Ajouter une photo',
      photoSourceTitle: 'Ajouter une photo',
      photoSourceCamera: 'Prendre une photo',
      photoSourceGallery: 'Choisir dans la galerie',
      photoSourceCancel: 'Annuler',
      removePhoto: 'Retirer cette photo',
      photoLimitReached: (max: number) => `Vous avez atteint la limite de ${max} photos.`,
      compressing: 'Traitement de la photo…',
      photoError: "Cette photo n'a pas pu être utilisée. Réessayez avec une autre.",
      exifGpsPrompt: (distanceM: number) =>
        `Cette photo a été prise à environ ${Math.round(distanceM)} m de la position choisie.`,
      exifGpsUsePosition: 'Utiliser la position de la photo',
      requiredMark: '(obligatoire)',
      requiredLegend: 'Les champs marqués * sont obligatoires.',
      submit: 'Continuer',
    },
    submit: {
      loginIntro:
        'Pour envoyer votre signalement, connectez-vous : indiquez votre adresse email, nous vous enverrons un code à saisir ici, sans mot de passe à créer. Un email vérifié rend les signalements crédibles et permet de vous recontacter si un complément d’information est utile.',
      submitting: 'Envoi du signalement…',
      submitError: "Impossible d'envoyer ce signalement.",
      outOfAreaError: 'Ce point est hors de la zone de signalement.',
      rateLimitError: "Vous avez atteint la limite de signalements pour aujourd'hui.",
      duplicateError: 'Ce signalement vient déjà d’être envoyé.',
      done: {
        title: 'Signalement envoyé !',
        body: 'Merci, votre signalement a été transmis.',
        viewIt: 'Voir mon signalement',
        backToMap: 'Retour à la carte',
        photoUploadPartialError: (failedCount: number) =>
          failedCount === 1
            ? "1 photo n'a pas pu être envoyée."
            : `${failedCount} photos n'ont pas pu être envoyées.`,
      },
    },
  },
  admin: {
    title: 'Administration',
    shortcut: {
      labelWithCount: (count: number) =>
        count === 1
          ? 'Administration (1 signalement à trier)'
          : `Administration (${count} signalements à trier)`,
    },
    accessDenied: "Vous n'avez pas accès à cette page.",
    tabs: {
      reports: 'Signalements',
      triage: 'À trier',
      roles: 'Rôles',
      help: 'Aide',
    },
    table: {
      loadError: 'Impossible de charger les signalements.',
      empty: 'Aucun signalement ne correspond à ces critères.',
      searchPlaceholder: 'Rechercher par titre ou référence (S123)…',
      searchLabel: 'Recherche',
      statusLabel: 'Statut',
      categoryLabel: 'Catégorie',
      statusAny: 'Tout statut',
      categoryAny: 'Toute catégorie',
      communeLabel: 'Commune',
      communeAny: 'Toute commune',
      communeOption: (name: string, count: number) => `${name} (${count})`,
      periodLabel: 'Période',
      periodAny: 'Toute période',
      periodLast7Days: '7 derniers jours',
      periodLast30Days: '30 derniers jours',
      periodLast90Days: '90 derniers jours',
      resetFilters: 'Réinitialiser',
      columnRef: 'Réf.',
      columnTitle: 'Titre',
      columnStatus: 'Statut',
      columnCategory: 'Catégorie',
      columnCreatedAt: 'Créé le',
      columnConfirmations: 'Confirmations',
      columnComments: 'Commentaires',
      sortLabel: 'Trier par',
      sortOptions: {
        'created:desc': 'Plus récents',
        'created:asc': 'Plus anciens',
        'confirmations:desc': 'Plus confirmés',
        'confirmations:asc': 'Moins confirmés',
        'comments:desc': 'Plus commentés',
        'comments:asc': 'Moins commentés',
      },
      previousPage: 'Page précédente',
      nextPage: 'Page suivante',
      pageIndicator: (page: number, pageCount: number) => `Page ${page} / ${pageCount}`,
      hasProposedSolution: 'Solution proposée',
      commentsCount: (count: number) =>
        count === 0 ? 'Aucun commentaire' : count === 1 ? '1 commentaire' : `${count} commentaires`,
    },
    selection: {
      selectReport: (ref: string) => `Sélectionner ${ref}`,
      selectPage: 'Sélectionner les signalements de cette page',
      selectPageShort: 'Toute la page',
      pageSelected: (count: number) =>
        count === 1
          ? 'Le signalement de cette page est sélectionné.'
          : `Les ${count} signalements de cette page sont sélectionnés.`,
      selectAllResults: (count: number) => `Sélectionner les ${count} résultats du filtre`,
      selectingAllResults: 'Sélection en cours…',
      selectAllError: 'Impossible de sélectionner tous les résultats.',
      tooManyResults: (count: number, max: number) =>
        `Le filtre donne ${count} résultats : au-delà de ${max}, affinez les filtres pour tout sélectionner.`,
      allResultsSelected: (count: number) =>
        count === 1
          ? 'Le résultat du filtre est sélectionné.'
          : `Les ${count} résultats du filtre sont sélectionnés.`,
      count: (count: number) =>
        count === 1 ? '1 signalement sélectionné' : `${count} signalements sélectionnés`,
      barLabel: 'Actions sur la sélection',
      changeStatus: 'Changer le statut',
      export: 'Exporter la sélection',
      exporting: 'Export…',
      exportError: "Impossible d'exporter la sélection.",
      transmit: 'Transmettre',
      clear: 'Tout désélectionner',
    },
    transmission: {
      openForCommune: 'Transmettre à la commune',
      chooseCommuneFirst: 'Choisissez une commune dans les filtres pour la transmettre.',
      title: 'Transmettre à une collectivité',
      commune: (name: string) => `Commune : ${name}`,
      severalCommunes: 'Sélection sur plusieurs communes',
      scopeLegend: 'Signalements à transmettre',
      scopeNew: 'Nouveaux seulement',
      scopeNewAndReminders: 'Nouveaux et relances',
      scopeNewAndRemindersHint: 'Relance des signalements transmis il y a 30 jours ou plus.',
      loading: 'Calcul de la liste…',
      loadError: 'Impossible de calculer la liste.',
      retry: 'Réessayer',
      counts: (toTransmit: number, reminders: number) =>
        `${toTransmit === 1 ? '1 nouveau signalement' : `${toTransmit} nouveaux signalements`}, ${reminders === 1 ? '1 relance' : `${reminders} relances`}`,
      nothingToTransmit: 'Aucun signalement à transmettre.',
      excludedTitle: (count: number) =>
        count === 1
          ? '1 signalement de la sélection ne peut être ni transmis ni relancé et sera laissé de côté :'
          : `${count} signalements de la sélection ne peuvent être ni transmis ni relancés et seront laissés de côté :`,
      excludedStatus: (ref: string, title: string, status: string) =>
        `${ref} — ${title} (${status})`,
      excludedTooRecent: (ref: string, title: string, date: string) =>
        `${ref} — ${title} (transmis le ${date}, relance possible 30 jours après)`,
      excludedMore: (count: number) => (count === 1 ? 'et 1 autre' : `et ${count} autres`),
      recipientLabel: 'Destinataire',
      recipientPlaceholder: 'Ex. : Mairie d’Anglet — service voirie',
      recipientInvalid: 'Indiquez le destinataire (2 à 200 caractères).',
      noteLabel: 'Note (facultative, visible de l’équipe seulement)',
      invalidNote: 'La note ne doit pas dépasser 500 caractères.',
      downloadStep: '1. Télécharger le fichier',
      download: 'Télécharger le CSV',
      downloading: 'Préparation…',
      downloadAgain: 'Télécharger de nouveau',
      downloadError: 'Impossible de préparer le fichier.',
      frozen: 'La liste est figée sur le fichier téléchargé.',
      confirmStep: '2. Confirmer l’envoi',
      confirmQuestion: (toTransmit: number, reminders: number, recipient: string) =>
        `${toTransmit === 1 ? '1 signalement passera' : `${toTransmit} signalements passeront`} à « Transmis », ${reminders === 1 ? '1 relance sera enregistrée' : `${reminders} relances seront enregistrées`}. Confirmez-vous avoir envoyé le fichier à ${recipient || '…'} ?`,
      confirm: 'Confirmer l’envoi',
      confirmDisabledHint: 'Téléchargez d’abord le fichier et envoyez-le.',
      submitting: 'Enregistrement…',
      error:
        'Rien n’a été enregistré : un signalement a pu changer entre-temps. Recalculez la liste, puis téléchargez de nouveau le fichier.',
      recompute: 'Recalculer la liste',
      cancel: 'Annuler',
      success: (toTransmit: number, reminders: number, recipient: string) =>
        `Transmission à ${recipient} enregistrée : ${toTransmit === 1 ? '1 signalement transmis' : `${toTransmit} signalements transmis`}, ${reminders === 1 ? '1 relance' : `${reminders} relances`}.`,
    },
    batchStatus: {
      title: 'Changer le statut de la sélection',
      newStatusLabel: 'Nouveau statut',
      chooseStatus: 'Choisir un statut',
      noteLabel: 'Note commune (facultative)',
      notePlaceholder: 'Ajoutée à l’historique de chaque signalement',
      invalidNote: 'La note ne doit pas dépasser 500 caractères.',
      willChange: (count: number, status: string) =>
        count === 1
          ? `1 signalement passera à « ${status} ».`
          : `${count} signalements passeront à « ${status} ».`,
      excludedTitle: (count: number, status: string) =>
        count === 1
          ? `1 signalement ne peut pas passer à « ${status} » et sera retiré de la sélection :`
          : `${count} signalements ne peuvent pas passer à « ${status} » et seront retirés de la sélection :`,
      excludedItem: (ref: string, title: string, status: string) => `${ref} — ${title} (${status})`,
      excludedMore: (count: number) => (count === 1 ? 'et 1 autre' : `et ${count} autres`),
      nothingEligible: 'Aucun signalement de la sélection ne peut passer à ce statut.',
      confirm: (count: number) => (count === 1 ? 'Changer 1 statut' : `Changer ${count} statuts`),
      submitting: 'Modification…',
      cancel: 'Annuler',
      error:
        'Aucun statut n’a été modifié : un signalement a pu changer entre-temps. La sélection a été rechargée, vérifiez-la et réessayez.',
      success: (count: number, status: string) =>
        count === 1
          ? `1 signalement est passé à « ${status} ».`
          : `${count} signalements sont passés à « ${status} ».`,
    },
    transmissionCsv: {
      // Header order is the column order of the file (spec §6.6).
      columns: {
        ref: 'Référence',
        link: 'Lien fiche',
        lat: 'Latitude',
        lng: 'Longitude',
        address: 'Adresse',
        commune: 'Commune',
        category: 'Catégorie',
        importance: 'Importance',
        status: 'Statut',
        title: 'Titre',
        description: 'Description',
        createdAt: 'Créé le',
        firstTransmittedAt: 'Première transmission',
        lastTransmittedAt: 'Dernière transmission',
        proposedSolution: 'Solution proposée',
        confirmationsCount: 'Confirmations',
        photosCount: 'Photos',
      },
      fileNameMixedCommunes: 'selection',
      missingAddresses: (count: number) =>
        count === 1
          ? "Fichier téléchargé, mais l'adresse d'1 signalement n'a pas pu être trouvée : sa cellule « Adresse » est vide. Réessayez plus tard pour la compléter."
          : `Fichier téléchargé, mais l'adresse de ${count} signalements n'a pas pu être trouvée : leurs cellules « Adresse » sont vides. Réessayez plus tard pour les compléter.`,
    },
    triage: {
      title: 'À trier',
      body: (days: number) =>
        `Signalements « nouveau » depuis plus de ${days} jours, sans suite pour le moment.`,
      loadError: 'Impossible de charger la file à trier.',
      empty: (days: number) => `Aucun signalement en attente de tri depuis plus de ${days} jours.`,
      ageInDays: (days: number) => (days === 1 ? 'Depuis 1 jour' : `Depuis ${days} jours`),
    },
    roles: {
      title: 'Gestion des rôles',
      body: 'Rechercher un compte par email pour changer son rôle ou son organisation (visible pour les comptes « collectivité »).',
      searchLabel: 'Adresse email',
      searchPlaceholder: 'personne@exemple.fr',
      search: 'Rechercher',
      searching: 'Recherche…',
      searchError: 'Impossible de trouver ce compte.',
      notFound: 'Aucun compte ne correspond à cette adresse.',
      roleLabel: 'Rôle',
      campaignRightLabel: 'Peut créer et suivre les liens de campagne',
      organizationLabel: 'Organisation (affichée publiquement pour un compte « collectivité »)',
      organizationPlaceholder: 'Ex. : CAPB',
      save: 'Enregistrer',
      saving: 'Enregistrement…',
      saveError: 'Impossible de mettre à jour ce compte.',
      saved: 'Compte mis à jour.',
      selfDemoteWarning:
        "Vous êtes sur le point de retirer votre propre rôle d'administrateur. Vous perdrez l'accès à cette page.",
    },
  },
  campaigns: {
    title: 'Campagnes',
    tabs: {
      links: 'Liens',
      results: 'Résultats',
    },
    touch: {
      label: 'Attribuer les inscriptions, installations et signalements au',
      first: 'premier contact',
      last: 'dernier contact',
      hint: "Premier contact : le canal par lequel la personne a découvert l'application. Dernier contact : celui par lequel elle est arrivée la dernière fois avant de s'inscrire ou d'installer.",
    },
    source: {
      txdo: "Txirrind'Ola",
      presse: 'Presse',
      cpam: 'CPAM',
      direct: 'Accès direct',
      referral: 'Site référent',
    },
    medium: {
      unspecified: 'Non précisé',
      social: 'Réseaux sociaux',
      email: 'Email',
      print: 'Support imprimé',
      press: 'Presse',
    },
    form: {
      title: 'Créer un lien',
      source: 'Émetteur',
      sourceNew: 'Nouvel émetteur…',
      sourceName: 'Nom du nouvel émetteur',
      sourceNameHint: "Il apparaît dans l'adresse courte et ne pourra plus être modifié.",
      sourceKey: 'Identifiant :',
      sourceExists: 'Cet émetteur existe déjà, il sera utilisé.',
      sourceReserved: 'Ce nom est réservé, choisissez-en un autre.',
      sourceNewConfirm: (label: string, key: string) =>
        `Créer l'émetteur « ${label} » (identifiant : ${key}) ? Son identifiant ne pourra plus être modifié.`,
      sourceError: "Impossible de créer l'émetteur.",
      medium: 'Type de support',
      content: 'Précision',
      contentHint: 'Texte libre, ex. : papillon vélo. Il est converti automatiquement :',
      contentEmpty: 'aucune précision',
      campaign: 'Campagne',
      campaignNew: 'Nouvelle campagne…',
      campaignName: 'Nom de la campagne',
      campaignNameHint: 'Ex. : lancement',
      campaignMonth: 'Mois',
      campaignKey: 'Identifiant de campagne :',
      submit: 'Créer le lien',
      submitting: 'Création…',
      close: 'Fermer',
      duplicate:
        'Un lien existe déjà pour cet émetteur, ce support, cette campagne et cette précision.',
      error: 'Impossible de créer le lien.',
    },
    result: {
      title: 'Lien créé',
      shortUrl: 'Adresse courte',
      copy: 'Copier',
      copied: 'Copié',
      close: 'Fermer',
    },
    qr: {
      alt: (url: string) => `QR code de ${url}`,
      copyImage: "Copier l'image",
      imageCopied: 'Image copiée',
      copyImageError: "Impossible de copier l'image. Téléchargez-la à la place.",
      downloadSvg: 'Télécharger en SVG',
      downloadPng: 'Télécharger en PNG',
      pngError: 'Impossible de générer le PNG.',
      testOrigin: (origin: string) =>
        `Attention : cette adresse commence par ${origin}, pas par l'adresse officielle. N'imprimez pas ce QR code.`,
      sizeReminder:
        "Taille minimale : 2 cm de côté pour un papillon ; pour une affiche, environ un dixième de la distance de lecture (2 m de distance, 20 cm de côté). Laissez un blanc d'au moins 4 modules autour, sur fond clair.",
    },
    filters: {
      campaign: 'Campagne',
      source: 'Émetteur',
      allCampaigns: 'Toutes',
      allSources: 'Tous',
    },
    list: {
      title: 'Liens',
      loadError: 'Impossible de charger les liens.',
      empty: 'Aucun lien ne correspond à ces critères.',
      showInactive: (count: number) => `Afficher les liens désactivés (${count})`,
      inactive: 'Désactivé',
      scans: (count: number) => `${count} scan${count > 1 ? 's' : ''}`,
      copyLink: 'Copier le lien',
      linkCopied: 'Lien copié',
      showQr: 'QR code',
      edit: 'Modifier',
      editTitle: 'Modifier le lien',
      close: 'Fermer',
      deactivate: 'Désactiver',
      activate: 'Réactiver',
      deactivateConfirm:
        'Désactiver ce lien ? Les QR codes déjà imprimés redirigeront vers l’accueil.',
      destination: 'Destination',
      saveDestination: 'Enregistrer',
      destinationInvalid: 'Une adresse interne commençant par « / » (ex. : / ou /new).',
      updateError: 'Impossible de modifier le lien.',
      noContent: '(sans précision)',
    },
    stats: {
      scans: 'Scans',
      signups: 'Inscriptions',
      installs: 'Installations',
      reports: 'Signalements',
      scansToSignups: 'Scans → inscriptions',
      signupsToInstalls: 'Inscriptions → installations',
      reportsPerSignup: 'Signalements / inscription',
    },
    results: {
      bySource: 'Par émetteur',
      byCampaign: 'Par campagne',
      byLink: 'Par lien',
      linkColumn: 'Lien',
      noCampaign: '(sans campagne)',
      inactive: '(désactivé)',
      empty: 'Aucune donnée pour le moment.',
      loadError: 'Impossible de charger les statistiques.',
      reportsHint: 'Signalements : ceux des comptes venus de ce canal, hors rejetés et doublons.',
    },
  },
  pwa: {
    installPrompt: 'Installez 101améliorations pour un accès plus rapide, même hors connexion.',
    install: 'Installer',
    iosInstallHint:
      "Pour installer l'application : appuyez sur le bouton de partage, puis « Sur l'écran d'accueil ».",
  },
  about: {
    title: 'À propos',
    description:
      "101améliorations recense les problèmes d'aménagement cyclable au Pays basque et dans le sud des Landes.",
    exportHint: 'CSV, GeoJSON',
    howItWorks: 'Comment ça marche ?',
  },
  statusGuide: {
    title: 'Statuts et rôles',
    intro:
      "Chaque signalement porte un statut, affiché sur sa page et sur la carte. Il indique où en est le problème : trié par l'association, transmis à la collectivité, en cours de traitement, corrigé ou validé.",
    pathTitle: "Le parcours d'un signalement",
    pathParagraphs: [
      "L'association vérifie les nouveaux signalements. Elle transmet ceux qui sont fondés à la collectivité concernée et classe les autres en « Rejeté » ou « Doublon ».",
      'La collectivité fait ensuite avancer le traitement, jusqu’à la résolution. Elle peut aussi prendre en compte directement un nouveau signalement, et rouvrir un signalement résolu si le problème revient.',
      "L'association vérifie enfin que le problème est bien corrigé : elle valide la résolution, ou renvoie le signalement à la collectivité. La collectivité ne peut pas valider elle-même son travail.",
      'Chaque changement de statut est daté et visible sur la page du signalement, parfois accompagné d’une note (par exemple « intervention programmée semaine 38 »).',
    ],
    statusesTitle: 'Ce que veut dire chaque statut',
    descriptions: {
      new: "Tout juste publié, en attente de vérification par l'association. Son auteur peut encore le modifier.",
      transmitted: "Vérifié par l'association et transmis à la collectivité concernée.",
      acknowledged: 'La collectivité a pris connaissance du problème.',
      in_progress: 'Une intervention est programmée ou en cours.',
      resolved:
        "La collectivité indique que le problème est corrigé ; l'association doit encore le vérifier. Le signalement reste sur la carte 90 jours après sa résolution.",
      validated:
        "L'association a confirmé que le problème est bien corrigé. C'est le dernier statut ; le signalement reste sur la carte 90 jours après sa résolution.",
      rejected:
        "Hors sujet, hors de la zone couverte ou non fondé. Il n'apparaît plus sur la carte.",
      duplicate:
        "Le même problème avait déjà été signalé : ce signalement renvoie vers l'original. Il n'apparaît plus sur la carte.",
    },
    triageNote:
      "Un signalement « Nouveau » depuis plus de 7 jours apparaît dans l'onglet « À trier ».",
    transmissionProcedure: {
      title: 'Transmettre à une commune',
      steps: [
        'Dans l’onglet « Signalements », choisissez la commune dans le filtre « Commune », puis cliquez sur « Transmettre à la commune ». Vous pouvez aussi sélectionner des signalements à la main et cliquer sur « Transmettre » dans la barre d’actions.',
        'Choisissez « Nouveaux seulement », ou « Nouveaux et relances » pour renvoyer aussi les signalements déjà transmis il y a 30 jours ou plus. La boîte indique ce qui sera transmis et ce qui sera laissé de côté.',
        'Indiquez le destinataire (par exemple « Mairie d’Anglet — service voirie ») : les destinataires déjà utilisés pour cette commune sont proposés. La note est facultative et reste interne à l’équipe.',
        'Téléchargez le CSV. Le téléchargement fige la liste : la confirmation portera exactement sur ces signalements.',
        'Envoyez le fichier par mail au destinataire, depuis votre messagerie.',
        'Revenez sur la boîte et confirmez l’envoi. Les nouveaux signalements passent à « Transmis » ; les relances sont datées sur leur page (étape « Relancé »). Le destinataire n’est jamais affiché publiquement.',
      ],
      notes: [
        '« Transmis » ne s’obtient que par cette procédure : il n’est pas proposé dans les changements de statut, sur la page d’un signalement comme pour une sélection.',
        'Si la confirmation est refusée (un signalement a changé entre-temps), rien n’est enregistré : recalculez la liste, téléchargez de nouveau le fichier et renvoyez-le.',
      ],
    },
    confirmTip:
      'Vous constatez un problème déjà signalé ? Confirmez-le (+1) depuis sa page plutôt que de le signaler à nouveau : le nombre de confirmations aide à prioriser les interventions.',
    whoTitle: 'Qui fait quoi',
    roles: {
      title: 'Rôles',
      descriptions: {
        user: "Tout compte connecté. Crée des signalements, ajoute des photos, confirme et commente. Modifie ou supprime ses propres commentaires, et son signalement tant qu'il est « Nouveau ».",
        moderator:
          "Membre de l'association. Trie les nouveaux signalements (rejet, doublon, transmission à la collectivité) et corrige ses erreurs de tri. Valide le travail de la collectivité sur les signalements résolus, ou les lui renvoie. Peut modifier, supprimer ou masquer n'importe quel signalement, photo ou commentaire.",
        authority:
          "Agent d'une collectivité. Fait avancer le traitement : prise en compte, intervention en cours, résolution, réouverture. Ne peut pas valider ses propres résolutions ni modifier un signalement validé. Son organisation (ex. CAPB) est affichée publiquement à la place de son pseudo.",
        admin: 'Cumule les droits du modérateur et de la collectivité, et attribue les rôles.',
      },
      campaignsFlag:
        "En plus du rôle, un administrateur peut accorder à n'importe quel compte le droit de créer et de suivre les liens de campagne.",
    },
    transitions: {
      title: 'Qui peut changer le statut',
      moderatorTitle: "Modérateur (l'association) : le tri et la validation",
      authorityTitle: 'Collectivité : le traitement',
      arrowLabel: 'vers',
      adminNote: "L'administrateur peut effectuer tous ces changements.",
    },
    permissions: {
      title: 'Toutes les permissions',
      actionColumn: 'Action',
      anonymous: 'Visiteur',
      allowed: 'Autorisé',
      notAllowed: 'Non autorisé',
      withFlag: 'Sur droit',
      rows: {
        view: 'Voir la carte, les signalements, les photos et les commentaires',
        create: 'Créer un signalement, ajouter des photos',
        confirm: 'Confirmer un signalement (+1)',
        comment: 'Commenter',
        editOwn: 'Modifier ou supprimer son signalement, ses photos, ses commentaires',
        moderateAny:
          "Modifier, supprimer ou masquer n'importe quel signalement, photo ou commentaire",
        sortStatuses: 'Statuts de tri : Rejeté, Doublon, Transmis, retour à Nouveau',
        processStatuses: 'Statuts de traitement : Pris en compte, En cours de traitement, Résolu',
        validateStatuses:
          'Validation : Validé, ou renvoi en traitement d’un signalement résolu ou validé',
        authorEmail: "Voir l'email de l'auteur d'un signalement (pour le recontacter)",
        export: 'Exporter les données (CSV, GeoJSON)',
        manageRoles: 'Gérer les rôles',
        campaigns: 'Gérer les liens de campagne et voir leurs résultats',
      },
      flagNote:
        '« Sur droit » : réservé aux comptes à qui un administrateur a accordé le droit « liens de campagne ».',
      rulesNote:
        "Un usager ne peut plus modifier la catégorie, la position ou la description de son signalement une fois qu'il n'est plus « Nouveau » ; il peut toujours commenter. Les emails ne sont jamais affichés publiquement.",
    },
  },
  welcome: {
    title: 'Bienvenue sur 101améliorations',
    purpose:
      "Cette application permet aux usagers de signaler les problèmes d'aménagement cyclable au Pays basque et dans le sud des Landes. Les signalements sont transmis aux communes concernées pour que les défauts soient corrigés.",
    // Rendered as "{initiativeLead} <a>{initiativeAssociation}</a>." with a
    // link to the association's site.
    initiativeLead: 'Une initiative portée par l’association',
    initiativeAssociation: "Atelier Vélo Txirrind'Ola",
    howToReportTitle: 'Comment signaler',
    // Takes the on-screen button labels (fr.map.*) so a rename follows.
    howToReport: (whereIAmLabel: string, hereLabel: string) =>
      `Touchez « ${whereIAmLabel} » si vous êtes sur place, ou maintenez appuyé sur la carte (sur ordinateur : cliquez sur la carte) pour choisir un point précis, puis touchez « ${hereLabel} ».`,
    accountTitle: 'Un compte pour signaler',
    account:
      'Pour envoyer un signalement, il faut un compte : une adresse email et un code reçu par email suffisent, sans mot de passe.',
    why: "Un email vérifié rend les signalements crédibles et responsables, et permet à l'association ou à la collectivité de vous recontacter pour un complément d'information. Il n'est jamais affiché publiquement.",
    close: 'Voir la carte',
    login: 'Se connecter ou créer un compte',
  },
  export: {
    title: 'Export des données',
    body: 'Tous les signalements publics de 101améliorations, sans donnée personnelle : statut, catégorie, importance, position, compteurs. Généré depuis les données publiques de la carte.',
    downloadCsv: 'Télécharger en CSV',
    downloadGeoJson: 'Télécharger en GeoJSON',
    preparing: (loaded: number) => `Préparation de l'export… (${loaded} signalements)`,
    error: "Impossible de générer l'export.",
    // CSV header row, one entry per column of src/utils/csv.ts.
    csvColumns: {
      ref: 'Référence',
      id: 'Identifiant',
      lat: 'Latitude',
      lng: 'Longitude',
      inseeCode: 'Code INSEE',
      communeName: 'Commune',
      epciSiren: 'SIREN intercommunalité',
      epciName: 'Intercommunalité',
      category: 'Catégorie',
      importance: 'Importance',
      status: 'Statut',
      title: 'Titre',
      description: 'Description',
      duplicateOf: 'Doublon de',
      duplicateOfRef: 'Doublon de (référence)',
      confirmationsCount: 'Confirmations',
      commentsCount: 'Commentaires',
      createdAt: 'Créé le',
      updatedAt: 'Modifié le',
      resolvedAt: 'Résolu le',
    },
  },
  legal: {
    notice: {
      title: 'Mentions légales',
      publisher: {
        heading: 'Éditeur du site',
        body: [
          'Le site 101ameliorations.org est édité par :',
          "Association Atelier Vélo Txirrind'Ola (Association loi 1901).",
          'Adresse du siège social : 56 allées Marines, 64100 Bayonne, France.',
          'Téléphone : 07 81 50 72 73.',
          'Numéro SIRET : 789 375 433 00016',
        ],
        contactLabel: 'E-mail de contact :',
        contactEmail: 'contact@txirrindola.org',
      },
      publicationDirector: {
        heading: 'Directeur de la publication',
        body: "Collégiale de l'Atelier Vélo Txirrind'Ola.",
      },
      hosting: {
        heading: 'Hébergement',
        body: [
          "Hébergement du site (fichiers statiques et CDN) : Cloudflare, Inc. — 101 Townsend St, San Francisco, CA 94107, États-Unis (Tél. : +1 888 993 5273). Fichiers distribués via un réseau CDN mondial s'appuyant sur des centres de données en France (notamment Bordeaux, Paris, Lyon, Marseille).",
          'Hébergement des données (base de données et authentification) : SUPABASE PTE. LTD. — 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513 (E-mail : support@supabase.com).',
          "Localisation physique des données : les données sont hébergées en France sur les serveurs d'Amazon Web Services (région AWS Paris - eu-west-3).",
        ],
      },
      privacy: {
        heading: 'Données personnelles et cookies',
        body: "Dans le cadre de l'utilisation de la plateforme (notamment pour l'authentification des utilisateurs), des données à caractère personnel sont traitées. L'ensemble des règles relatives à ce traitement, à l'exercice de vos droits (accès, rectification, suppression, opposition) et à la gestion des cookies sont détaillées dans notre",
        link: 'Politique de confidentialité',
      },
      accessibility: {
        heading: 'Accessibilité',
        body: "Ce site est en cours d'amélioration continue de son accessibilité. Toute difficulté rencontrée peut être signalée à l'adresse de contact ci-dessus.",
      },
    },
    privacy: {
      title: 'Politique de confidentialité',
      intro:
        '101améliorations traite un minimum de données personnelles, nécessaires au fonctionnement du service décrit dans la spécification du projet. Cette page en détaille la nature, la finalité et la durée de conservation.',
      dataCollected: {
        heading: 'Données collectées',
        body: [
          'Adresse email, pour la connexion sans mot de passe (code à usage unique envoyé par email) et pour vous recontacter au sujet d’un signalement.',
          'Pseudo (facultatif) et rôle du compte.',
          'Position géographique, catégorie, description et éventuelles photos des signalements que vous créez. Les données de localisation (GPS) éventuellement présentes dans les photos sont supprimées avant l’envoi ; seule une éventuelle position GPS de la photo peut vous être proposée pour préremplir la position du signalement, avec votre accord explicite.',
          'Commentaires publiés sur les signalements.',
          'Adresse IP et informations techniques transmises à Cloudflare Turnstile lors de la connexion, à seule fin de limiter les abus automatisés.',
          'Canal d’arrivée : si vous arrivez par un lien ou un QR code de campagne (association, presse, CPAM…), le site retient dans votre navigateur le canal (émetteur, type de support, campagne) et, pour un site de provenance, son seul nom de domaine. Ces informations sont enregistrées une seule fois, sans modification possible, à la création de votre compte ; elles ne servent qu’à mesurer l’efficacité des campagnes de diffusion, jamais à vous identifier ou à vous suivre.',
          'Compteurs anonymes des campagnes : chaque passage par un lien de campagne (adresse du lien et horodatage seulement, ni adresse IP ni identifiant) et chaque installation de l’application sont comptés. Ces compteurs ne sont rattachés à aucun compte ni appareil.',
          'Mesure d’audience : Umami, outil sans cookie, comptabilise les pages vues de façon agrégée, sans suivi inter-sites ni profil individuel, et respecte le réglage « Ne pas me suivre » de votre navigateur.',
        ],
      },
      whoSeesWhat: {
        heading: 'Qui voit quoi',
        body: [
          'Votre email n’est jamais affiché publiquement. Seul votre pseudo (ou « Usager » à défaut) apparaît sur vos signalements et commentaires.',
          'Les membres de l’association (rôle « modérateur »), de la collectivité (rôle « autorité ») et les administrateurs peuvent consulter l’email associé à un signalement, afin de recontacter son auteur si nécessaire. Chaque consultation est enregistrée (date, signalement concerné, compte l’ayant consultée) dans un journal d’audit conservé 12 mois et consultable uniquement par un administrateur.',
        ],
      },
      retention: {
        heading: 'Durée de conservation',
        body: [
          'Les signalements, y compris résolus, sont conservés indéfiniment : ils constituent une donnée collective d’intérêt général pour le suivi des infrastructures cyclables.',
          'Le journal des consultations d’email (voir ci-dessus) est conservé 12 mois, puis supprimé.',
          'Le canal d’arrivée rattaché à votre compte est supprimé avec lui. Les compteurs anonymes de campagnes (passages, installations) sont conservés tant que la campagne est analysée.',
          'La base de données et les photos sont sauvegardées chaque jour, sous forme chiffrée, et ces sauvegardes sont conservées 6 mois au plus. Une donnée supprimée, par exemple votre email à la suppression de votre compte, peut donc y subsister jusqu’à 6 mois ; elle n’en ressort qu’en cas de restauration après un incident.',
        ],
      },
      rights: {
        heading: 'Vos droits',
        body: "Conformément au RGPD, vous disposez d'un droit d'accès, de rectification et de suppression de vos données. Vous pouvez modifier votre pseudo depuis « Mon espace » à tout moment, et y supprimer votre compte : vos signalements, photos et commentaires sont alors anonymisés (attribués à « Compte supprimé ») plutôt que supprimés, afin de préserver la donnée collective ; vos confirmations (+1) sont, elles, définitivement retirées. Pour toute autre demande, contactez l'adresse indiquée dans les mentions légales.",
      },
      hosting: {
        heading: 'Hébergement et sous-traitants',
        body: [
          'Supabase Inc. (base de données, authentification, stockage des photos) — région Union européenne.',
          'Cloudflare, Inc. (hébergement du site, vérification anti-robot Turnstile, stockage des sauvegardes chiffrées) — sauvegardes stockées dans l’Union européenne.',
          'MapTiler (fond de carte).',
          'Sentry (suivi des erreurs techniques, aucune donnée personnelle transmise).',
          'Umami Software, Inc. (mesure d’audience sans cookie).',
        ],
      },
    },
  },
} as const
