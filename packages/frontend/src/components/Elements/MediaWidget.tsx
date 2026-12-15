import { useEffect, useRef, useState } from 'react'
import { defaultLayerFor, type MediaElement } from '@cwp/shared'
import { useLiveVariable } from '../../utils/liveVariables'
import { mediaCropStyle } from '../../utils/mediaCrop'
import { mediaWidgetSource, PROV_EVENTS } from '../../utils/mediaWidgetSource'

export function MediaWidget({ element, mode, contained = false }: {
  element: MediaElement; mode: 'view' | 'edit'; contained?: boolean
}) {
  const live = mode === 'view'
  const shared = useLiveVariable(element.urlVariable, live, 1800)
  const event = useLiveVariable(element.externalEventVariable, live, 1800)
  const { src, openUrl, configured, isVenuePage } = mediaWidgetSource(element, shared, event, window.location.origin)
  const framed = Boolean(src) && !(element.mediaKind === 'video' && element.source === 'direct')
  const [revision, setRevision] = useState(0)
  const actions = live && <>
    {src && <button type="button" aria-label="Reload source" onClick={() => setRevision(n => n + 1)}>Reload</button>}
    {openUrl && <a href={openUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#a9cdfa' }}>
      {openUrl === PROV_EVENTS ? 'Browse Pro-V events' : 'Open in browser'}
    </a>}
  </>

  return <div style={{
    ...(live && !contained ? {
      position: 'absolute', left: element.x, top: element.y, width: element.w, height: element.h,
      zIndex: (element.layer ?? defaultLayerFor(element.type)) * 1000 + (element.z ?? 0) + 100,
    } : { width: '100%', height: '100%' }),
    display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#101720',
    border: '1px solid #46566b', borderRadius: 6, boxSizing: 'border-box', color: '#e9edf2',
    pointerEvents: live ? 'auto' : 'none', touchAction: 'auto',
  }}>
    {element.showHeader !== false && <div style={{ minHeight: 30, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px', background: '#243244', fontSize: 12 }}>
      <strong style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{element.text}</strong>
      {actions}
    </div>}
    {!live || !src ? <div style={{ flex: 1, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 12, color: '#a7b5c7' }}>
      <div><strong>{element.text}</strong><p style={{ fontSize: 11, marginTop: 5 }}>
        {!live ? 'Source loads in View Mode.'
          : configured ? 'Invalid or unsupported source URL.'
          : openUrl === PROV_EVENTS ? 'No event selected. Set the public event link below, or browse Pro-V events.'
          : element.emptyMessage ?? 'Set the source URL in Properties.'}
      </p></div>
    </div> : <MediaContent key={revision + ':' + src} src={src} element={element} />}
    {live && framed && <p style={{ fontSize: 11, margin: 0, padding: '4px 8px', background: '#172636' }}>
      {isVenuePage ? 'Venue.fan chat may require sign-in. ' : ''}
      Blank or refused to connect? This site may block embedding.{openUrl && ' Use Open in browser to view it directly.'}
    </p>}
    {element.showHeader === false && live && <div style={{ minHeight: 20, fontSize: 11, display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '2px 6px' }}>
      {actions}
    </div>}
  </div>
}

function MediaContent({ src, element }: { src: string; element: MediaElement }) {
  const [state, setState] = useState<'loading' | 'slow' | 'loaded' | 'error'>('loading')
  const video = useRef<HTMLVideoElement>(null)
  const muted = element.muted !== false
  const direct = element.mediaKind === 'video' && element.source === 'direct'

  useEffect(() => {
    const timeout = window.setTimeout(() => setState(s => s === 'loading' ? 'slow' : s), 9000)
    return () => window.clearTimeout(timeout)
  }, [])
  useEffect(() => { if (video.current) video.current.muted = muted }, [muted])

  return <div style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
    {direct ? <video ref={video} src={src} autoPlay={element.autoplay === true} muted={muted} controls playsInline preload="metadata"
      onLoadedMetadata={() => setState('loaded')} onError={() => setState('error')}
      style={{ width: '100%', height: '100%', objectFit: element.fit ?? 'contain', background: '#000' }} />
      : <iframe title={element.text} src={src} sandbox="allow-scripts allow-same-origin allow-forms"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setState('loaded')} onError={() => setState('error')}
        style={mediaCropStyle(element.crop)} />}
    {state === 'error' && <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: '#101720ee', padding: 12, textAlign: 'center' }}>
      Could not load the source. Check the format and access, or open it in your browser.
    </div>}
    {(state === 'loading' || state === 'slow') && <div role="status" style={{ position: 'absolute', left: 8, top: 8, pointerEvents: 'none', fontSize: 11, background: '#101720cc', padding: 4 }}>
      {state === 'slow' ? 'Source is taking a while. Try opening it in your browser.' : 'Loading source.'}
    </div>}
  </div>
}
