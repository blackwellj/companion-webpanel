/**
 * Canvas.tsx
 *
 * Haupt-Render-Fläche des Webpanels.
 * View-Mode: Elemente rendern sich selbst absolut, CompanionButtons lösen KEY-PRESS aus.
 * Edit-Mode: Elemente werden in EditableElement gewrapped.
 *   - DndContext mit magnetischem Snap-Modifier
 *   - DragDeltaContext für Gruppen-Drag
 *   - LassoSelect für Freihand-Mehrfach-Selektion (ersetzt RubberBand)
 */
import { useRef, useState, useCallback, useMemo, useEffect } from 'react'
import {
  DndContext,
  DragMoveEvent,
  DragStartEvent,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { AnyElement, defaultLayerFor } from '@cwp/shared'
import { useTranslation } from 'react-i18next'
import { useAppStore, selectZoom, selectAutoZoom } from '../../store/useAppStore'
import { computeFitZoom, MANUAL_ZOOM_MIN, MANUAL_ZOOM_MAX } from '../../utils/deviceView'
import { getTextureCss, getTextureBackgroundSize } from '../../utils/textures'
import { DragDeltaContext } from '../../context/DragDeltaContext'
import { createGridSnapModifier, snapWidgetDelta } from '../../canvas/snapModifier'
import { CompanionButtonElement } from '../Elements/CompanionButtonElement'
import { ShapeElement } from '../Elements/ShapeElement'
import { CompanionMeterElement } from '../Elements/CompanionMeterElement'
import { LabelElement } from '../Elements/LabelElement'
import {ProductionTool} from '../Elements/ProductionTool'
import { MediaWidget } from '../Elements/MediaWidget'
import { NativeStrip } from '../Elements/NativeStrip'
import { ModuleInput } from '../Elements/ModuleInput'
import { ModuleActionButton } from '../Elements/ModuleActionButton'
import { ChannelStripElement } from '../Elements/ChannelStripElement'
import { VirtualCompanionDeckElement } from '../Elements/VirtualCompanionDeckElement'
import { EditableElement } from './EditableElement'
import { WidgetContextMenu } from './WidgetContextMenu'
import { LassoSelect } from './LassoSelect'
import { Point, dynamicCanvasSize, lassoHitsElement } from '../../utils/geometry'
import { PropertiesPanel } from '../PropertiesPanel/PropertiesPanel'
import { AddElementMenu } from '../AddElement/AddElementMenu'

interface CanvasProps {
  sendPress: (hostId: string, page: number, row: number, col: number, pressed: boolean) => void
  sendRotate: (hostId: string, page: number, row: number, col: number, direction: 1 | -1) => void
  sendVPress: (deviceId: string, keyIndex: number, pressed: boolean) => void
  onSave?: () => void
}

// Dezentes Dot-Grid als permanenter Canvas-Hintergrund (View + Edit)
const DOT_GRID = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Ccircle cx='0' cy='0' r='1.2' fill='rgba(255,255,255,0.06)'/%3E%3C/svg%3E")`

export function Canvas({ sendPress, sendRotate, sendVPress, onSave }: CanvasProps) {
  const mode = useAppStore((s) => s.mode)
  const panel = useAppStore((s) => s.getActivePanel())
  const clearSelection = useAppStore((s) => s.clearSelection)
  const selectElements = useAppStore((s) => s.selectElements)
  const updateElementGeometry = useAppStore((s) => s.updateElementGeometry)
  const saveUndoSnapshot = useAppStore((s) => s.saveUndoSnapshot)

  const setZoom = useAppStore((s) => s.setZoom)
  const setAutoZoom = useAppStore((s) => s.setAutoZoom)
  // Zoom + Fit sind geräte-lokal (store.viewPrefs) — nicht mehr Teil des Panels
  const zoom = useAppStore(selectZoom)
  const autoZoom = useAppStore(selectAutoZoom)
  const { t } = useTranslation()
  const originRef = useRef<HTMLDivElement>(null)
  const outerRef = useRef<HTMLDivElement>(null)
  const scrollWrapperRef = useRef<HTMLDivElement>(null)

  const dragTargets = useRef<string[]>([])
  const dropPointer = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    if (mode !== 'edit') return
    const captureDrop = (e: PointerEvent) => {
      if (e.isPrimary && dragTargets.current.length) dropPointer.current = { x: e.clientX, y: e.clientY }
    }
    window.addEventListener('pointerup', captureDrop, true)
    return () => window.removeEventListener('pointerup', captureDrop, true)
  }, [mode])
  const [dragDelta, setDragDelta] = useState<{ dx: number; dy: number } | null>(null)
  const [lassoPoints, setLassoPoints] = useState<Point[]>([])
  const lassoPointsRef = useRef<Point[]>([])  // Ref für seiteneffektfreien Zugriff in PointerUp
  const isLassoing = useRef(false)
  const shiftLasso = useRef(false)
  const lassoDidMove = useRef(false)
  const [contextMenu, setContextMenu] = useState<{
    screenPos: { x: number; y: number }
    canvasPos: { x: number; y: number }
    widgetId?: string
    panelId?: string
  } | null>(null)

  const gridSize = panel?.grid?.size ?? 40
  const snapEnabled = panel?.grid?.snap ?? true

  const snapModifier = useMemo(
    () => (snapEnabled ? createGridSnapModifier(gridSize, zoom) : undefined),
    [snapEnabled, gridSize, zoom],
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  )

  // Ctrl+Scroll → Zoom ±5%; passive:false nötig für preventDefault()
  useEffect(() => {
    const el = scrollWrapperRef.current
    if (!el) return
    const handler = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.05 : -0.05
      const currentPanel = useAppStore.getState().getActivePanel()
      if (!currentPanel) return
      // Ctrl+Scroll schaltet autoZoom aus — User übernimmt manuelle Kontrolle
      const state = useAppStore.getState()
      if (selectAutoZoom(state)) setAutoZoom(currentPanel.id, false)
      const newZoom = Math.max(MANUAL_ZOOM_MIN, Math.min(MANUAL_ZOOM_MAX, state.getZoom() + delta))
      setZoom(currentPanel.id, newZoom)
    }
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
  }, [setZoom, setAutoZoom, mode])

  // Auto-zoom: ResizeObserver passt Zoom ans Fenster an wenn panel.autoZoom aktiv.
  // mode in Deps: beim Wechsel view↔edit wird der DOM-Baum neu gemountet (DndContext-Wrapper),
  // dadurch wird scrollWrapperRef.current ausgetauscht — ohne mode würde der Observer
  // am alten (entfernten) Node hängen und nie mehr feuern. Außerdem sendet der Browser
  // beim Entfernen eines beobachteten Elements contentRect={0,0} → Guard verhindert,
  // dass dieser Null-Fire den Zoom auf das Minimum (20%) setzt.
  //
  // Beobachtet wird der ÄUSSERE Container (outerRef): dessen Größe wird nie durch
  // Scrollleisten verkleinert, der Fit-Wert ist damit stabil. autoZoom ist nur bei
  // fixer Canvas-Größe aktiv (siehe effectiveAutoZoom) — width/height sind hier gesetzt.
  // Der Fit-Zoom ist nicht auf 200% begrenzt (setZoom(..., fit=true)), damit ein
  // iPad-großes Panel auch einen 27"-Schirm füllt.
  useEffect(() => {
    const el = outerRef.current
    const canvasW = panel?.canvas?.width
    const canvasH = panel?.canvas?.height
    if (!autoZoom || !el || !panel || !canvasW || !canvasH) return

    let debounceTimer: ReturnType<typeof setTimeout> | undefined
    let first = true

    const apply = (width: number, height: number) => {
      const currentPanel = useAppStore.getState().getActivePanel()
      if (currentPanel) setZoom(currentPanel.id, computeFitZoom(canvasW, canvasH, width, height), true)
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const { width, height } = entry.contentRect
      if (width <= 0 || height <= 0) return
      clearTimeout(debounceTimer)
      // Erster Aufruf sofort (kein sichtbarer Sprung beim Laden/Panel-Wechsel),
      // danach entprellt — Fenster-Resize feuert sehr häufig.
      if (first) {
        first = false
        apply(width, height)
        return
      }
      debounceTimer = setTimeout(() => apply(width, height), 50)
    })

    observer.observe(el)
    return () => {
      observer.disconnect()
      clearTimeout(debounceTimer)
    }
  }, [autoZoom, mode, panel?.id, panel?.canvas?.width, panel?.canvas?.height, setZoom])

  // divides by zoom so Lasso/ContextMenu coords map back to canvas-space
  const getCanvasPos = useCallback(
    (e: React.PointerEvent): Point => {
      const container = originRef.current
      if (!container) return { x: 0, y: 0 }
      const bounds = container.getBoundingClientRect()
      return {
        x: (e.clientX - bounds.left) / zoom,
        y: (e.clientY - bounds.top) / zoom,
      }
    },
    [zoom],
  )

  const handleDragStart = useCallback(({ active }: DragStartEvent) => {
    dropPointer.current = null
    const state = useAppStore.getState()
    const id = String(active.id)
    const elements = state.getActivePanel()?.elements ?? []
    const group = state.selectedIds.has(id) ? state.selectedIds : new Set([id])
    dragTargets.current = elements.filter(el => group.has(el.id) && !el.locked).map(el => el.id)
    selectElements(dragTargets.current)
  }, [selectElements])

  const handleDragMove = useCallback((event: DragMoveEvent) => {
    setDragDelta({ dx: event.delta.x, dy: event.delta.y })
  }, [])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { delta } = event
      const targets = dragTargets.current
      const end = dropPointer.current
      dropPointer.current = null
      dragTargets.current = []
      setDragDelta(null)
      const panelId = (event.active.data.current as { panelId: string }).panelId
      const currentPanel = useAppStore.getState().getActivePanel()
      if (currentPanel?.id !== panelId) return
      const currentZoom = useAppStore.getState().getZoom()
      // dnd-kit can omit the activation move on a quick drag. Use the real
      // release point, then snap relative to the grabbed widget on the canvas.
      const start = event.activatorEvent
      let actual = end && start instanceof PointerEvent
        ? { x: (end.x - start.clientX) / currentZoom, y: (end.y - start.clientY) / currentZoom }
        : { x: delta.x / currentZoom, y: delta.y / currentZoom }
      const grabbed = currentPanel.elements.find(el => el.id === String(event.active.id))
      if (grabbed && snapEnabled) actual = snapWidgetDelta(grabbed, actual, gridSize)
      const changes = currentPanel.elements.filter(el => targets.includes(el.id) && !el.locked)
        .map(el => ({ id: el.id, x: Math.round(el.x + actual.x), y: Math.round(el.y + actual.y), el }))
        .filter(({ x, y, el }) => x !== el.x || y !== el.y)
      saveUndoSnapshot(changes.map(({ id }) => id), panelId)
      for (const { id, x, y } of changes) updateElementGeometry(panelId, id, { x, y })
      setDragDelta(null)
    },
    [updateElementGeometry, gridSize, snapEnabled, saveUndoSnapshot],
  )

  const handleContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const state = useAppStore.getState()
    if (mode !== 'edit' || state.locked || state.accessRole === 'operator') return
    e.preventDefault()
    const widget = (e.target as HTMLElement).closest<HTMLElement>('[data-sidekick-widget]')
    const widgetId = widget?.dataset.sidekickWidget
    if (widgetId && !state.selectedIds.has(widgetId)) state.selectElements([widgetId])
    const rect = originRef.current?.getBoundingClientRect()
    const canvasPos = rect
      ? { x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom }
      : { x: e.clientX, y: e.clientY }
    setContextMenu({ screenPos: { x: e.clientX, y: e.clientY }, canvasPos, widgetId, panelId: panel?.id })
  }, [mode, zoom, panel?.id])

  useEffect(() => { setContextMenu(null) }, [mode, panel?.id])

  const handleLassoPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'edit') return
    if (e.target !== e.currentTarget && e.target !== originRef.current) return  // nur auf leerem Canvas
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    isLassoing.current = true
    lassoDidMove.current = false
    shiftLasso.current = e.shiftKey
    const initial = [getCanvasPos(e)]
    lassoPointsRef.current = initial
    setLassoPoints(initial)
  }, [mode, getCanvasPos])

  const handleLassoPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isLassoing.current) return
    const pos = getCanvasPos(e)
    const prev = lassoPointsRef.current
    if (prev.length > 0) {
      const last = prev[prev.length - 1]
      if (Math.hypot(pos.x - last.x, pos.y - last.y) < 4) return
    }
    lassoDidMove.current = true
    const next = [...prev, pos]
    lassoPointsRef.current = next   // synchron — vor pointerUp lesbar
    setLassoPoints(next)            // nur für SVG-Rendering
  }, [getCanvasPos])

  const handleLassoPointerUp = useCallback((_e: React.PointerEvent<HTMLDivElement>) => {
    if (!isLassoing.current) return
    isLassoing.current = false
    // lassoDidMove bleibt true bis zum nächsten pointerDown —
    // verhindert dass onClick danach clearSelection() aufruft
    const points = lassoPointsRef.current
    lassoPointsRef.current = []
    setLassoPoints([])
    if (points.length >= 3) {
      const currentPanel = useAppStore.getState().getActivePanel()
      if (currentPanel) {
        const hit = currentPanel.elements
          .filter((el) => !el.locked && lassoHitsElement(points, el))
          .map((el) => el.id)
        if (shiftLasso.current) {
          selectElements([...useAppStore.getState().selectedIds, ...hit])
        } else {
          selectElements(hit)
        }
      }
    }
  }, [selectElements])

  const canvasBackground = panel?.canvas?.background ?? '#0f141a'
  const fixedWidth = panel?.canvas?.width
  const fixedHeight = panel?.canvas?.height
  const isFixedCanvas = !!fixedWidth && !!fixedHeight
  const textureCss = getTextureCss(panel?.canvas?.texture)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = scrollWrapperRef.current
    if (!el) return
    const measure = () => setViewport(prev => {
      const width = el.clientWidth, height = el.clientHeight
      return prev.width === width && prev.height === height ? prev : { width, height }
    })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [mode])
  const dynamicSize = dynamicCanvasSize(viewport, zoom, panel?.elements ?? [])
  const canvasWidth = fixedWidth || dynamicSize.width
  const canvasHeight = fixedHeight || dynamicSize.height
  const originX = fixedWidth ? 0 : -dynamicSize.x
  const originY = fixedHeight ? 0 : -dynamicSize.y
  const textureBgSize = getTextureBackgroundSize(panel?.canvas?.texture)

  // Edit-Mode: Dual-Grid als repeating-linear-gradient im backgroundImage.
  // Major-Linien bei gridSize (= Snap-Positionen, besser sichtbar).
  // Minor-Linien bei gridSize/4 (feineres Raster, dezenter).
  const minorGridSize = gridSize / 4
  const gridVisible = panel?.grid?.enabled ?? true
  const editGridLayers = gridVisible && mode === 'edit' ? [
    // Major (Snap-Positionen)
    `repeating-linear-gradient(0deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent ${gridSize}px)`,
    `repeating-linear-gradient(90deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent ${gridSize}px)`,
    // Minor (Unterteilung)
    `repeating-linear-gradient(0deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent ${minorGridSize}px)`,
    `repeating-linear-gradient(90deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent ${minorGridSize}px)`,
  ] : []

  // backgroundImage: Edit-Grid (oben) + Dot-Grid + Textur (unten)
  const bgImageLayers = [...editGridLayers, ...(gridVisible ? [DOT_GRID] : []), ...(textureCss !== 'none' ? [textureCss] : [])]
  const backgroundImageLayers = bgImageLayers.join(', ')

  // backgroundSize: pro Layer ein Eintrag — alle Gradient-Layer brauchen 'auto',
  // Textur-Gradienten brauchen ggf. eine Kachel-Größe
  const backgroundSizeLayers = textureBgSize
    ? [...bgImageLayers.slice(0, -1).map(() => 'auto'), textureBgSize].join(', ')
    : undefined

  // Äußerer Container: position:relative — PropertiesPanel als absolute Overlay-Sibling
  const content = (
    <div
      ref={outerRef}
      style={{
        flex: 1, minWidth: 0, overflow: 'hidden', position: 'relative',
        // View-Mode: Letterbox-Ränder (anderes Seitenverhältnis als der Canvas) in der
        // Canvas-Farbe — das Panel wirkt randlos. Edit-Mode: dunkler Kontrast, damit die
        // Canvas-Grenze beim Layouten sichtbar bleibt.
        background: mode === 'view' && isFixedCanvas ? canvasBackground : '#0a0e14',
      }}
    >
      {/* Scrollbarer Canvas-Bereich. Bei fixem Canvas als Flex-Container: margin:auto am Kind
          zentriert den Canvas wenn er kleiner als der Bereich ist und bleibt — anders als
          justify-content:center — beim Überlauf vollständig scrollbar. */}
      <div
        ref={scrollWrapperRef}
        data-sidekick-canvas-viewport
        style={{ position: 'absolute', inset: 0, overflow: 'auto', display: isFixedCanvas ? 'flex' : 'block' }}
      >
        {/* Reserve the scaled canvas size so the scroll area reaches its edges. */}
        <div
          style={{
            width: Math.round(canvasWidth * zoom),
            height: Math.round(canvasHeight * zoom),
            margin: isFixedCanvas ? "auto" : undefined,
            flexShrink: 0,
            overflow: "clip",
          }}
        >
          <div style={{ transform: "scale(" + zoom + ")", transformOrigin: "top left", width: canvasWidth, height: canvasHeight }}>
            <div
              style={{
                position: 'relative',
                width: canvasWidth,
                height: canvasHeight,
                background: canvasBackground,
                backgroundImage: backgroundImageLayers,
                backgroundPosition: originX + "px " + originY + "px",
                ...(backgroundSizeLayers ? { backgroundSize: backgroundSizeLayers } : {}),
              }}
              onClick={mode === 'edit' ? () => { if (!lassoDidMove.current) clearSelection() } : undefined}
              onContextMenu={handleContextMenu}
              onPointerDown={handleLassoPointerDown}
              onPointerMove={handleLassoPointerMove}
              onPointerUp={handleLassoPointerUp}
              onPointerCancel={mode === 'edit' ? () => {
                isLassoing.current = false
                lassoDidMove.current = false
                lassoPointsRef.current = []
                setLassoPoints([])
              } : undefined}
            >
              {!panel ? (
                <div style={{
                  position: 'absolute', top: '50%', left: '50%',
                  transform: 'translate(-50%, -50%)',
                  textAlign: 'center', color: '#4a5568', fontSize: 13, pointerEvents: 'none',
                }}>
                  <div style={{ fontSize: 32, marginBottom: 12 }}>⚡</div>
                  <div style={{ fontWeight: 600, color: '#8896aa', marginBottom: 4 }}>{t('canvas.noPanelTitle')}</div>
                  <div style={{ fontSize: 12 }}>{t('canvas.noPanelHint')}</div>
                </div>
              ) : (
                <div ref={originRef} data-sidekick-canvas-origin style={{ position: "absolute", left: originX, top: originY, right: 0, bottom: 0 }}>
                  {renderElements(panel.elements, panel.id, mode, sendPress, sendRotate, sendVPress)}
                </div>
              )}

              {mode === 'edit' && panel && panel.elements.length === 0 && (
                <button type="button" onClick={event => {
                  event.stopPropagation()
                  const rect = event.currentTarget.getBoundingClientRect()
                  setContextMenu({ screenPos: { x: rect.left, y: rect.bottom + 4 },
                    canvasPos: { x: 24, y: 24 }, panelId: panel.id })
                }} style={{ position: "absolute", top: 16, left: 16, fontSize: Math.max(13, 13 / zoom),
                  color: "#eef5ff", background: "#17283e", border: "1px solid #6381a4",
                  borderRadius: 6, padding: "8px 12px", cursor: "pointer", zIndex: 2 }}>
                  Add your first widget
                </button>
              )}
              {mode === 'edit' && lassoPoints.length >= 2 && (
                <LassoSelect points={lassoPoints.map(p => ({ x: p.x + originX, y: p.y + originY }))} />
              )}
            </div>
          </div>
        </div>
      </div>
      {/* AddElementMenu als Overlay im Edit-Mode (Rechtsklick) */}
      {mode === 'edit' && contextMenu && panel && contextMenu.panelId === panel.id && (
        contextMenu.widgetId ? <WidgetContextMenu panelId={panel.id} position={contextMenu.screenPos} onClose={() => setContextMenu(null)} /> : <AddElementMenu
          screenPos={contextMenu.screenPos}
          canvasPos={contextMenu.canvasPos}
          panelId={panel.id}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  )

  if (mode !== 'edit') return content

  return (
    <DragDeltaContext.Provider value={dragDelta}>
      <DndContext
        sensors={sensors}
        autoScroll={false}
        modifiers={snapModifier ? [snapModifier] : []}
        onDragStart={handleDragStart}
        onDragMove={handleDragMove}
        onDragEnd={handleDragEnd}
        onDragCancel={() => { dragTargets.current = []; dropPointer.current = null; setDragDelta(null) }}
      >
        <div style={{ display: 'flex', flex: 1, minWidth: 0, minHeight: 0 }}>
          {content}
          <PropertiesPanel onSave={onSave} />
        </div>
      </DndContext>
    </DragDeltaContext.Provider>
  )
}

function renderElements(
  elements: AnyElement[],
  panelId: string,
  mode: 'view' | 'edit',
  sendPress: CanvasProps['sendPress'],
  sendRotate: CanvasProps['sendRotate'],
  sendVPress: CanvasProps['sendVPress'],
) {
  const sorted = [...elements].sort((a, b) => {
    const zA = (a.layer ?? defaultLayerFor(a.type)) * 1000 + (a.z ?? 0)
    const zB = (b.layer ?? defaultLayerFor(b.type)) * 1000 + (b.z ?? 0)
    return zA - zB
  })
  return sorted.map((el) => {
    const inner = renderInner(el, panelId, mode, sendPress, sendRotate, sendVPress)
    if (!inner) return null
    if (mode === 'edit') {
      return (
        <EditableElement key={el.id} element={el} panelId={panelId}>
          {inner}
        </EditableElement>
      )
    }
    return <span key={el.id}>{inner}</span>
  })
}

function renderInner(
  el: AnyElement,
  panelId: string,
  mode: 'view' | 'edit',
  sendPress: CanvasProps['sendPress'],
  sendRotate: CanvasProps['sendRotate'],
  sendVPress: CanvasProps['sendVPress'],
) {
  const isContained = mode === 'edit'
  switch (el.type) {
    case 'companionButton':
      return <CompanionButtonElement element={el} mode={mode} sendPress={sendPress} isContained={isContained} />
    case 'shape':
      return <ShapeElement element={el} isContained={isContained} />
    case 'productionTool':
      return <ProductionTool element={el} mode={mode}/>
    case 'media':
      return <MediaWidget element={el} mode={mode}/>
    case 'nativeChannelStrip':
      return <NativeStrip element={el} panelId={panelId} mode={mode}/>
    case 'moduleInput':
      return <ModuleInput element={el} panelId={panelId} mode={mode} />
    case 'moduleAction':
      return <ModuleActionButton element={el} panelId={panelId} mode={mode} />
    case 'label':
      return <LabelElement element={el} isContained={isContained} />
    case 'channelStrip':
      return <ChannelStripElement element={el} mode={mode} sendPress={sendPress} sendRotate={sendRotate} isContained={isContained} />
    case 'virtualCompanionDeck':
      return <VirtualCompanionDeckElement element={el} mode={mode} sendVPress={sendVPress} isContained={isContained} />
    case 'meter':
      return <CompanionMeterElement element={el} isContained={isContained} />
    default:
      return null
  }
}
