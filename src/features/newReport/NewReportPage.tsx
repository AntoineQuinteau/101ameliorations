import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { MapContainer } from 'react-leaflet'
import type L from 'leaflet'
import { CancelDraftSheet } from './CancelDraftSheet'
import { DraggablePin } from './DraggablePin'
import { clearDraftPhotos, loadDraftPhotos } from './draftPhotoStore'
import {
  clearStoredDraft,
  isDraftWorthKeeping,
  readStoredDraft,
  type StoredReportDraft,
} from './draftStorage'
import { DraftResumeStep } from './DraftResumeStep'
import { DuplicatesStep } from './DuplicatesStep'
import { ReportFormStep, type PendingPhoto } from './ReportFormStep'
import { MapRecenter } from './MapRecenter'
import { PositionStep } from './PositionStep'
import { SubmitStep } from './SubmitStep'
import { useDraftAutosave } from './useDraftAutosave'
import { useGeolocation } from './useGeolocation'
import { emptyReportFormDraft, type ReportFormDraft, type NewReportForm } from './newReportSchemas'
import { createSubmitGuard } from './submitGuard'
import { confirmReport } from '../../api/confirmations'
import { createReport } from '../../api/reports'
import { uploadReportPhoto } from '../../api/reportPhotos'
import { reportKeys } from '../../api/queryKeys'
import { BottomSheet } from '../../components/BottomSheet'
import { BboxWatcher } from '../map/BboxWatcher'
import { ClusteredReportMarkers } from '../map/ClusteredReportMarkers'
import { MapLayerToggle } from '../map/MapLayerToggle'
import { MapLayerZoom } from '../map/MapLayerZoom'
import { MapTiles } from '../map/MapTiles'
import { MapZoomLocateControls } from '../map/MapZoomLocateControls'
import { ServiceAreaBounds } from '../map/ServiceAreaBounds'
import { UserPositionMarker } from '../map/UserPositionMarker'
import { useReportsInBbox } from '../map/useReportsInBbox'
import { useMapLayer } from '../map/useMapLayer'
import {
  INITIAL_MAP_CENTER,
  MAX_MAP_ZOOM,
  MAX_SATELLITE_MAP_ZOOM,
  MIN_MAP_ZOOM,
} from '../../config/serviceArea'
import { useServiceArea } from '../../config/useServiceArea'
import { fr } from '../../i18n/fr'
import { reportPath } from '../../lib/reportRef'
import { useAuth } from '../auth/useAuth'
import type { Report } from '../../types/report'
import { isPointInBbox, type Bbox } from '../../utils/bbox'
import type { GeolocationResult } from '../../utils/geolocation'
import { mapWithConcurrency } from '../../utils/mapWithConcurrency'

const NEW_REPORT_MAP_ZOOM = MAX_MAP_ZOOM - 2
// Same reasoning and value as ReportFormStep's PHOTO_CONCURRENCY: bounded so
// up to MAX_PHOTOS_PER_REPORT uploads don't all race the network at once.
const PHOTO_UPLOAD_CONCURRENCY = 4

function noop() {
  // ClusteredReportMarkers requires an onSelect handler, but markers here are
  // purely contextual (showing what's already nearby while placing the pin)
  // — the creation sheet already occupies the bottom of the screen.
}

type Step = 'resume' | 'position' | 'duplicates' | 'form' | 'submit' | 'done'

type PendingAction =
  | { type: 'create'; form: NewReportForm }
  | { type: 'confirm'; reportId: string; reportNumber: number }

function parseCoord(value: string | null, fallback: number): number {
  const parsed = value ? Number.parseFloat(value) : NaN
  return Number.isFinite(parsed) ? parsed : fallback
}

function parseAccuracy(value: string | null): number | null {
  const parsed = value ? Number.parseFloat(value) : NaN
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

/** Creation sheet (spec §6.2), a real route with its own map so the pin stays
 * visible behind the sheet.
 *
 * The form draft and selected photos live here, not inside ReportFormStep,
 * even though only ReportFormStep renders them: accepting a photo's EXIF GPS
 * position (step 3) re-runs duplicate detection at the new position (step
 * 2), which unmounts ReportFormStep. Lifting its state up is what lets the
 * user land back on the form with everything they typed still there.
 *
 * This same state is what `useDraftAutosave` persists locally (see
 * `docs/plans/ameliorations-3-brouillon.md`), so a report survives an
 * accidental navigation away, a reload, or the tab being closed. */
export function NewReportPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()

  const initialLat = parseCoord(searchParams.get('lat'), INITIAL_MAP_CENTER[0])
  const initialLng = parseCoord(searchParams.get('lng'), INITIAL_MAP_CENTER[1])

  // Only apply the geolocation result if the page opened without an explicit
  // ?lat=&lng= (e.g. from the "Signaler ici" floating button, which already
  // supplied a position) — otherwise it would override a long-press point.
  const hasExplicitPosition = searchParams.has('lat') && searchParams.has('lng')

  // Needed before the draft-restore decision below, so it's called here
  // rather than further down alongside the other map-data hooks: an
  // unconditional, side-effect-free hook call, safe to reorder. A draft
  // whose saved position has fallen outside the service area (the area can
  // shrink between save and restore, and the pin is draggable through
  // 'position'/'duplicates', so a draft saved mid-adjustment can already be
  // out of area) must not skip spec §6.2's out-of-area gate on restore.
  const serviceArea = useServiceArea()

  // Read once, at mount: a later save by useDraftAutosave must not make this
  // component think there's a *different* draft to offer mid-session — this
  // is "what was on disk when the page opened", not a live value.
  const [restorableDraft] = useState<StoredReportDraft | null>(() => readStoredDraft())
  // An explicit position (map tap, "Signaler où je suis") conflicts with the
  // draft's own saved position — that ambiguity is resolved by DraftResumeStep
  // below rather than silently picking one. With no explicit position, the
  // draft — if any — is simply what this visit to /new is about.
  const shouldAutoRestoreDraft = restorableDraft !== null && !hasExplicitPosition
  const isRestorableDraftInArea =
    restorableDraft !== null && isPointInBbox(restorableDraft.lat, restorableDraft.lng, serviceArea)

  const [position, setPosition] = useState<[number, number]>(() =>
    shouldAutoRestoreDraft && restorableDraft
      ? [restorableDraft.lat, restorableDraft.lng]
      : [initialLat, initialLng],
  )
  const [step, setStep] = useState<Step>(() => {
    if (hasExplicitPosition && restorableDraft) return 'resume'
    if (shouldAutoRestoreDraft && restorableDraft) {
      return isRestorableDraftInArea ? restorableDraft.step : 'position'
    }
    return 'position'
  })
  const [formDraft, setFormDraft] = useState<ReportFormDraft>(() =>
    shouldAutoRestoreDraft && restorableDraft ? restorableDraft.form : emptyReportFormDraft,
  )
  const [photos, setPhotos] = useState<PendingPhoto[]>([])
  // True while restoreDraftPhotos' IndexedDB read is in flight, so
  // useDraftAutosave's debounce can't fire against the not-yet-restored,
  // still-empty `photos` array and either wipe a photo-only draft or briefly
  // claim it has no photos while IndexedDB still holds them. Starts true
  // exactly when the auto-restore effect below will run.
  const [isRestoringPhotos, setIsRestoringPhotos] = useState(shouldAutoRestoreDraft)
  // Set on the pin's programmatic jumps only — the mount-time GPS fix, a
  // photo's position, a resumed draft — so the map follows the pin there.
  // See MapRecenter's docblock for why this isn't just `position`.
  const [recenterTarget, setRecenterTarget] = useState<[number, number] | null>(null)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [createdReport, setCreatedReport] = useState<Report | null>(null)
  const [confirmedReportNumber, setConfirmedReportNumber] = useState<number | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [failedPhotoCount, setFailedPhotoCount] = useState(0)
  const [viewportBbox, setViewportBbox] = useState<Bbox | null>(null)
  // Same layer (plan/satellite) as the main map the user just came from,
  // initially — but now switchable here too (spec §6.1 follow-up: the layer
  // toggle is one of the controls every map screen carries), so `maxZoom`
  // below is a static prop covering both ceilings and `MapLayerZoom` narrows
  // it at runtime, same as MapPage.
  const [mapLayer, setMapLayer] = useMapLayer()
  const [map, setMap] = useState<L.Map | null>(null)
  const [userPosition, setUserPosition] = useState<GeolocationResult | null>(null)
  const [isCancelSheetOpen, setIsCancelSheetOpen] = useState(false)

  // Guards runPendingAction against firing more than once for the same
  // pending action — see submitGuard.ts for the three ways that used to
  // happen. A ref, not state: the guard must reject a second caller in the
  // same synchronous tick, before a re-render could ever update state.
  const submitGuardRef = useRef(createSubmitGuard())

  // Not asked for at all when its fix would be discarded anyway (see the
  // effect below): the page was handed a position, or restored a draft's.
  // Asking regardless made the browser prompt for the location permission
  // on a long-pressed "Signaler ici", where the user chose a point by hand
  // precisely instead of sharing their own position.
  const geolocation = useGeolocation(!hasExplicitPosition && !shouldAutoRestoreDraft)
  const { data: nearbyReports = [] } = useReportsInBbox(viewportBbox, serviceArea)
  // The accuracy PositionStep shows (spec §6.2 step 1: "< 50 m" vs "affinez
  // la position") — that of the GPS fix the pin currently sits on, and null
  // whenever it was placed any other way (a long-pressed point, a drag, a
  // draft's or a photo's saved position): an accuracy only describes a fix,
  // so showing the device's own one for a hand-placed pin would be wrong.
  // Seeded from `?acc=` ("Signaler ici" hands over its own fix's accuracy
  // along with ?lat=&lng=), then set by the mount-time fix or "Me localiser".
  const [pinAccuracyM, setPinAccuracyM] = useState<number | null>(() =>
    hasExplicitPosition ? parseAccuracy(searchParams.get('acc')) : null,
  )

  // Whether anything has placed the pin since the page opened: a drag, "Me
  // localiser", a photo's position, a resumed draft. Read by the mount-time
  // fix below, never rendered — a ref, so setting it costs no re-render.
  const hasPlacedPinRef = useRef(false)

  // Moves the pin onto the device's position once the mount-time fix
  // arrives, and the map with it: <MapContainer center> only applied at
  // construction, when the pin still sat on the default centre, so without
  // a recentre the pin would land off screen. hasExplicitPosition is
  // computed above, alongside the draft-restore logic that also depends on
  // it — also skipped when a draft was auto-restored, whose saved position
  // must win over the device's current location just like it wins over the
  // default map center. And skipped when the fix lands late (a permission
  // prompt, a cold GPS): once the user has placed the pin themselves or
  // moved past 'position', jumping the pin and the view would undo what
  // they did — or, past 'duplicates', move the pin after the duplicate
  // check. An out-of-area fix is ignored, as "Me localiser" ignores one: the
  // pin would land where the map's max bounds can't reach, out of the
  // user's own reach to drag back.
  useEffect(() => {
    const fix = geolocation.result
    if (hasExplicitPosition || shouldAutoRestoreDraft || !fix) return
    if (hasPlacedPinRef.current || step !== 'position') return
    if (!isPointInBbox(fix.lat, fix.lng, serviceArea)) return
    const fixPosition: [number, number] = [fix.lat, fix.lng]
    setPosition(fixPosition)
    setPinAccuracyM(fix.accuracyM)
    setRecenterTarget(fixPosition)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geolocation.result])

  const isOutOfArea = !isPointInBbox(position[0], position[1], serviceArea)
  // Whether the pin can still move at this step — see the controls' own
  // comment below for why the layer/zoom/locate column (and the pin's own
  // draggability) are tied to this instead of always being on. Excludes
  // 'resume': picking "Reprendre ma déclaration" there
  // (handleResumeDraft) unconditionally overwrites `position` with the
  // draft's saved one, discarding whatever a drag or locate on this screen
  // would have set — offering controls whose result the very next action
  // can silently throw away is worse than not offering them. "Commencer
  // ici" (handleStartNewHere) moves straight to 'position', where they
  // work normally.
  const isAdjustingPosition = step === 'position' || step === 'duplicates'

  // Rebuilds PendingPhoto[] from IndexedDB for a draft being applied — either
  // automatically on mount (shouldAutoRestoreDraft) or via "Reprendre ma
  // déclaration" (handleResumeDraft). previewUrl is a *new* object URL: the
  // one recorded at save time died with the tab that created it. A photo
  // whose bytes failed to persist (see draftPhotoStore's docblocks) is
  // silently dropped rather than shown broken.
  //
  // isRestoringPhotos brackets the whole (async) call so useDraftAutosave's
  // debounce can't fire while `photos` is still the pre-restore, empty
  // array. The final setPhotos is a merge, not an overwrite, for the same
  // race from the other side: ReportFormStep is already interactive once the
  // 'form' step is mounted, so a photo the user adds while this is still in
  // flight must survive being restored over, not get silently dropped (and
  // its object URL leaked, since it would no longer be in the array
  // ReportFormStep's own unmount cleanup reads).
  async function restoreDraftPhotos(draft: StoredReportDraft) {
    setIsRestoringPhotos(true)
    try {
      const files = await loadDraftPhotos()
      const restored: PendingPhoto[] = []
      for (const meta of draft.photos) {
        const file = files.get(meta.id)
        if (!file) continue
        restored.push({
          id: meta.id,
          compressed: { file, width: meta.width, height: meta.height },
          previewUrl: URL.createObjectURL(file),
          gps: meta.gps,
        })
      }
      setPhotos((current) => {
        const currentIds = new Set(current.map((photo) => photo.id))
        return [...restored.filter((photo) => !currentIds.has(photo.id)), ...current]
      })
    } finally {
      setIsRestoringPhotos(false)
    }
  }

  // Auto-restore path only: runs once, mirroring the geolocation effect's
  // pattern above. The resume-button path calls restoreDraftPhotos directly
  // from handleResumeDraft instead, since it fires on a user action, not on
  // mount.
  useEffect(() => {
    if (shouldAutoRestoreDraft && restorableDraft) void restoreDraftPhotos(restorableDraft)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { suppressPendingSave } = useDraftAutosave({
    enabled:
      (step === 'position' || step === 'duplicates' || step === 'form') && !isRestoringPhotos,
    lat: position[0],
    lng: position[1],
    step: step === 'duplicates' ? 'duplicates' : step === 'form' ? 'form' : 'position',
    form: formDraft,
    photos,
  })

  function handleResumeDraft() {
    if (!restorableDraft) return
    const resumedPosition: [number, number] = [restorableDraft.lat, restorableDraft.lng]
    hasPlacedPinRef.current = true
    setPosition(resumedPosition)
    setPinAccuracyM(null)
    setRecenterTarget(resumedPosition)
    setFormDraft(restorableDraft.form)
    setStep(isRestorableDraftInArea ? restorableDraft.step : 'position')
    void restoreDraftPhotos(restorableDraft)
  }

  function handleStartNewHere() {
    clearStoredDraft()
    void clearDraftPhotos()
    setStep('position')
  }

  // Cancelling loses nothing worth keeping (an untouched form, no photos) —
  // leave immediately, as before. Otherwise ask, so an accidental tap or
  // back-navigation doesn't silently discard a report worth resuming.
  function handleCancel() {
    if (isDraftWorthKeeping(formDraft, photos.length)) {
      setIsCancelSheetOpen(true)
    } else {
      navigate('/')
    }
  }

  function handleKeepDraftAndLeave() {
    setIsCancelSheetOpen(false)
    navigate('/')
  }

  function handleDiscardDraftAndLeave() {
    setIsCancelSheetOpen(false)
    suppressPendingSave()
    clearStoredDraft()
    void clearDraftPhotos()
    navigate('/')
  }

  // The pin moved somewhere other than a GPS fix: a drag (only possible on
  // 'position'/'duplicates', see `isAdjustingPosition`) or a photo's EXIF
  // position (from 'form'). Out of the service area, back to 'position' —
  // spec §6.2 blocks an out-of-area point before the form, and only
  // PositionStep shows why and withholds "Continuer"; left on 'duplicates',
  // the pin would be carried to 'form', frozen there, and rejected only at
  // submit. In area, a photo's position re-runs duplicate detection
  // (DuplicatesStep's query key includes lat/lng, so this can't serve a
  // stale answer from the old position) — the form draft and photos survive
  // since they live in this component, not in the unmounted form step.
  function handlePinMovedByHand(lat: number, lng: number, nextStepInArea: Step) {
    hasPlacedPinRef.current = true
    setPosition([lat, lng])
    setPinAccuracyM(null)
    setStep(isPointInBbox(lat, lng, serviceArea) ? nextStepInArea : 'position')
  }

  // Unlike a drag, which happens where the user is already looking, a
  // photo's position can be anywhere the map isn't showing — so the view
  // follows the pin there. ReportFormStep only offers positions inside the
  // service area, so this always lands somewhere the map can show.
  function handleUsePhotoPosition(lat: number, lng: number) {
    handlePinMovedByHand(lat, lng, 'duplicates')
    setRecenterTarget([lat, lng])
  }

  // "Me localiser" (its column is only shown on 'position'/'duplicates', and
  // `cancelLocateOnHide` drops a fix still in flight when it hides, so this
  // only ever runs on those two steps): moves the pin onto the fix along
  // with the blue dot. Safe on 'duplicates' too, for the same reason a
  // photo's position is: DuplicatesStep re-runs reports_nearby whenever
  // lat/lng change. The fix is already known to be in the service area —
  // MapZoomLocateControls rejects it otherwise.
  function handleLocate(result: GeolocationResult) {
    hasPlacedPinRef.current = true
    setUserPosition(result)
    setPosition([result.lat, result.lng])
    setPinAccuracyM(result.accuracyM)
  }

  async function runPendingAction(action: PendingAction) {
    // Both SubmitStep's onReady effect and startAction's own call below can
    // reach here for the same tap; only the first is let through. Released
    // on failure (below) so a retry after a real error isn't locked out.
    if (!submitGuardRef.current.claim()) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      if (action.type === 'confirm') {
        if (!user) throw new Error('Cannot confirm while signed out')
        await confirmReport(action.reportId, user.id)
        setConfirmedReportNumber(action.reportNumber)
      } else {
        if (!user) throw new Error('Cannot create a report while signed out')
        const report = await createReport({
          lat: position[0],
          lng: position[1],
          category: action.form.category,
          categoryOther: action.form.categoryOther,
          importance: action.form.importance,
          title: action.form.title,
          description: action.form.description,
          proposedSolution: action.form.proposedSolution,
        })
        setCreatedReport(report)

        // Photos upload after the report exists (spec §6.2 step 4), with bounded
        // concurrency (PHOTO_UPLOAD_CONCURRENCY) rather than all at once — at up
        // to MAX_PHOTOS_PER_REPORT photos, uploading every one simultaneously on a
        // phone in 4G would risk the acceptance criterion's 10s budget. A failed
        // photo doesn't roll back the report (a report without a photo still has
        // value); the done screen reports how many failed instead — so each
        // upload is caught individually rather than left to reject the batch.
        const results = await mapWithConcurrency(
          photos,
          PHOTO_UPLOAD_CONCURRENCY,
          async (photo) => {
            try {
              await uploadReportPhoto(report.id, user.id, photo.compressed)
              return { status: 'fulfilled' } as const
            } catch {
              return { status: 'rejected' } as const
            }
          },
        )
        const failedCount = results.filter((result) => result.status === 'rejected').length
        setFailedPhotoCount(failedCount)

        void queryClient.invalidateQueries({ queryKey: reportKeys.all })
      }
      // The report this draft was tracking is now either a real report or a
      // confirmation on an existing one — either way, "in progress" is over.
      suppressPendingSave()
      clearStoredDraft()
      void clearDraftPhotos()
      setStep('done')
    } catch (error) {
      submitGuardRef.current.release()
      setSubmitError(mapSubmitError(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  // Only trigger: mounting SubmitStep runs its onReady effect once signed in
  // (immediately, if already signed in) — see SubmitStep's docblock. This
  // used to also call runPendingAction directly here, racing that effect for
  // the same action; the guard above would still have caught it, but one
  // caller is simpler than two and a guard.
  function startAction(action: PendingAction) {
    submitGuardRef.current = createSubmitGuard()
    setPendingAction(action)
    setSubmitError(null)
    setStep('submit')
  }

  return (
    <div className="relative h-dvh w-full">
      <MapContainer
        ref={setMap}
        center={position}
        zoom={NEW_REPORT_MAP_ZOOM}
        minZoom={MIN_MAP_ZOOM}
        // The higher of the two layers' ceilings, as a static prop (see
        // MapPage's identical comment) — MapLayerZoom narrows it at runtime
        // now that the layer can change after mount.
        maxZoom={MAX_SATELLITE_MAP_ZOOM}
        bounceAtZoomLimits={false}
        maxBoundsViscosity={1}
        zoomControl={false}
        className="h-full w-full"
      >
        <MapTiles layer={mapLayer} />
        <MapLayerZoom layer={mapLayer} />
        <ServiceAreaBounds bbox={serviceArea} />
        <BboxWatcher onChange={setViewportBbox} />
        <ClusteredReportMarkers reports={nearbyReports} onSelect={noop} />
        <DraggablePin
          position={position}
          onMove={(lat, lng) => handlePinMovedByHand(lat, lng, step)}
          draggable={isAdjustingPosition}
        />
        <MapRecenter position={recenterTarget} />
        {userPosition && <UserPositionMarker userPosition={userPosition} />}
      </MapContainer>

      {/* The pin's position is only still adjustable through 'position' and
          'duplicates' — on 'duplicates' it's draggable/locatable too
          because DuplicatesStep's own reports_nearby query is keyed on
          lat/lng and re-runs live as the pin moves (and a move out of the
          service area sends the user back to 'position', see
          handlePinMovedByHand). From 'form' onward the position is fixed (spec
          §6.2: placing the pin is step 1, "Décrire le problème" is step 3
          and has nothing to do with the map), so the layer/zoom/locate
          controls that exist to help position it have no more purpose and
          would otherwise float uselessly over the creation sheet. */}
      {isAdjustingPosition && <MapLayerToggle layer={mapLayer} onChange={setMapLayer} />}
      {/* Anchored from the bottom, above the tallest the creation sheet can
          get: `BottomSheet` (`scrollable`) caps its card at 70dvh, inside
          p-3 (0.75rem), so `70dvh + 0.75rem` is its highest possible top
          edge and the extra 0.5rem is the gap above it. Both sides use dvh
          — with vh (the *large* viewport on mobile) on either one, the
          sheet's ceiling rises above the column whenever the browser's
          toolbar is showing. The `min(…, 100dvh - 9.5rem)` cap keeps the
          column (~141px: zoom pair + gap + locate) on screen on a viewport
          too short for both (a landscape phone, ~375px tall), where it then
          overlaps the sheet's ceiling — no `bottom` value avoids both once
          70dvh plus the column exceeds the viewport. Wider than ~540px the
          sheet (max-w-md, centred) no longer reaches the right edge at all,
          so the two can't collide there. */}
      <MapZoomLocateControls
        map={map}
        serviceArea={serviceArea}
        onLocate={handleLocate}
        visible={isAdjustingPosition}
        cancelLocateOnHide
        className="absolute right-3 bottom-[min(calc(70dvh+1.25rem),calc(100dvh-9.5rem))] z-[1000] flex flex-col gap-2"
      />

      <BottomSheet scrollable>
        {step === 'resume' && restorableDraft && (
          <DraftResumeStep
            savedAt={restorableDraft.savedAt}
            onResume={handleResumeDraft}
            onStartNew={handleStartNewHere}
            onCancel={handleCancel}
          />
        )}

        {step === 'position' && (
          <PositionStep
            accuracyM={pinAccuracyM}
            isOutOfArea={isOutOfArea}
            onContinue={() => setStep('duplicates')}
            onCancel={handleCancel}
          />
        )}

        {step === 'duplicates' && (
          <DuplicatesStep
            lat={position[0]}
            lng={position[1]}
            onSameProblem={(report) =>
              startAction({ type: 'confirm', reportId: report.id, reportNumber: report.number })
            }
            // The pin can't be out of area here (handlePinMovedByHand sends
            // it back to 'position'), but the service area itself can
            // still narrow once useServiceArea's query resolves.
            onDifferentProblem={() => setStep(isOutOfArea ? 'position' : 'form')}
            onCancel={handleCancel}
          />
        )}

        {step === 'form' && (
          <ReportFormStep
            value={formDraft}
            onChange={setFormDraft}
            photos={photos}
            onPhotosChange={setPhotos}
            pinLat={position[0]}
            pinLng={position[1]}
            serviceArea={serviceArea}
            onUsePhotoPosition={handleUsePhotoPosition}
            onSubmit={(form) => startAction({ type: 'create', form })}
            onCancel={handleCancel}
          />
        )}

        {step === 'submit' && pendingAction && (
          <SubmitStep
            isPending={isSubmitting}
            errorMessage={submitError}
            onReady={() => void runPendingAction(pendingAction)}
          />
        )}

        {step === 'done' && (
          <DoneStep
            createdReport={createdReport}
            confirmedReportNumber={confirmedReportNumber}
            failedPhotoCount={failedPhotoCount}
            onViewReport={(number) => navigate(reportPath(number))}
            onBackToMap={() => navigate('/')}
          />
        )}
      </BottomSheet>

      {isCancelSheetOpen && (
        <CancelDraftSheet
          onKeep={handleKeepDraftAndLeave}
          onDiscard={handleDiscardDraftAndLeave}
          onDismiss={() => setIsCancelSheetOpen(false)}
        />
      )}
    </div>
  )
}

function mapSubmitError(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  if (message.includes('location outside service area')) {
    return fr.newReport.submit.outOfAreaError
  }
  if (message.includes('rate limit exceeded')) {
    return fr.newReport.submit.rateLimitError
  }
  if (message.includes('duplicate report')) {
    return fr.newReport.submit.duplicateError
  }
  return fr.newReport.submit.submitError
}

function DoneStep({
  createdReport,
  confirmedReportNumber,
  failedPhotoCount,
  onViewReport,
  onBackToMap,
}: {
  createdReport: Report | null
  confirmedReportNumber: number | null
  failedPhotoCount: number
  onViewReport: (number: number) => void
  onBackToMap: () => void
}) {
  const isConfirmation = confirmedReportNumber !== null
  const viewedNumber = createdReport?.number ?? confirmedReportNumber

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <h2 className="text-lg font-semibold text-neutral-900">
        {isConfirmation ? fr.newReport.duplicates.confirmed : fr.newReport.submit.done.title}
      </h2>
      {!isConfirmation && (
        <p className="text-sm text-neutral-600">{fr.newReport.submit.done.body}</p>
      )}
      {!isConfirmation && failedPhotoCount > 0 && (
        <p className="text-sm text-amber-700">
          {fr.newReport.submit.done.photoUploadPartialError(failedPhotoCount)}
        </p>
      )}
      <div className="flex w-full flex-col gap-2">
        {viewedNumber !== null && (
          <button
            type="button"
            onClick={() => onViewReport(viewedNumber)}
            className="inline-flex items-center justify-center rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            {fr.newReport.submit.done.viewIt}
          </button>
        )}
        <button
          type="button"
          onClick={onBackToMap}
          className="inline-flex items-center justify-center rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
        >
          {fr.newReport.submit.done.backToMap}
        </button>
      </div>
    </div>
  )
}
