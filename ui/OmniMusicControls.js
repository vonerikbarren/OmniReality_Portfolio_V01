/**
 * ui/OmniMusicControls.js (V343) - the little music panel used by the pad (ID tab) and the phone (Options): what is playing, a volume slider,
 * Mute, Pause or Play, Next. It only talks to SERVICES.bgmusic (systems/OmniBgMusic.js). Nothing typed becomes markup.
 * makeMusicControls(doc, services, prefix) -> { root, paint() }; call paint() when 'omni:music-changed' fires.
 */
export function makeMusicControls (doc, services, prefix = 'mc') {
  const mk = (tag, cls, text) => { const e = doc.createElement(tag); e.className = prefix + '-' + cls; if (text != null) e.textContent = text; return e }
  const btn = (cls, text) => { const b = mk('button', cls, text); b.type = 'button'; return b }
  const root = mk('div', 'music'), line = mk('div', 'line', ''), vol = mk('input', 'vol'), volLabel = mk('div', 'vollabel', 'Music volume')
  vol.type = 'range'; vol.min = '0'; vol.max = '100'; vol.step = '1'; vol.value = '42'; vol.setAttribute('aria-label', 'Music volume')
  const mute = btn('mute', 'Mute'), pp = btn('pp', 'Pause'), next = btn('next', 'Next song'), row = mk('div', 'row'); row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap'; row.append(mute, pp, next)
  root.append(mk('div', 'h', 'MUSIC'), line, volLabel, vol, row)
  const S = () => services.bgmusic
  vol.addEventListener('input', () => { const M = S(); if (M) M.setVolume(Number(vol.value)) })
  mute.addEventListener('click', () => { const M = S(); if (M) M.setMuted(!M.get().muted) })
  pp.addEventListener('click', () => { const M = S(); if (!M) return; const g = M.get(); if (g.state === 'playing') M.pause(); else M.play() })
  next.addEventListener('click', () => { const M = S(); if (M) M.next() })
  const WORDS = { 'no-songs': 'No songs yet.', loading: 'Loading the playlist.', off: 'Music is off.', paused: 'Paused.', 'waiting-for-a-tap': 'Waiting for a tap to start.', playing: 'Playing', 'silent-here': 'No song is set for this place.' }
  const paint = () => {
    const M = S(); if (!M) { line.textContent = 'Music is not running.'; return }
    const g = M.get(); line.textContent = (WORDS[g.state] || g.state) + (g.state === 'playing' && g.title ? ': ' + g.title : '') + (g.count ? ' (' + g.count + ' song' + (g.count === 1 ? '' : 's') + ')' : '')
    volLabel.textContent = 'Music volume: ' + g.volume + '%'; if (doc.activeElement !== vol) vol.value = String(g.volume)
    mute.textContent = g.muted ? 'Unmute' : 'Mute'; mute.setAttribute('aria-pressed', g.muted ? 'true' : 'false'); pp.textContent = g.state === 'playing' ? 'Pause' : 'Play'; pp.disabled = !g.count; next.disabled = !g.count
  }
  paint(); return { root, paint }
}
