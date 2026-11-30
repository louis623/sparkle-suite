/* Silver Bells: one decorative video clock and a separate visitor-started music clock. */
(function silverBells() {
  if (window.sparkleSilverBellsController) return;
  window.sparkleSilverBellsController = true;
  const assets = '/amethyst/skins/silver-bells/';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const playFailure = 'Animation could not start. Select Play animation to try again.';
  let active = null, hydrated = !window.SPARKLE_FIRST_PAINT;
  const credit = '<small class="sb-credit">“Jingle Bells (Calm)” · <a href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100188" target="_blank" rel="noopener">Kevin MacLeod</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></small><span class="sb-status" role="status"></span>';
  function mount(hero) {
    const trade = hero.matches('.tp-hero');
    const host = hero.querySelector('.hp-hero-media,.jp-hero-media') || hero;
    let media = hero.querySelector('.sb-media');
    const ownMedia = !media && !trade;
    if (ownMedia) {
      media = document.createElement('div'); media.className = 'sb-media'; media.setAttribute('aria-hidden', 'true');
      media.innerHTML = '<picture style="display:contents"><source media="(max-width:640px)" srcset="'+assets+'hero-poster-phone.webp"><img class="sb-poster" src="'+assets+'hero-poster.webp" width="1672" height="941" alt="" fetchpriority="high"></picture><video class="sb-video" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>';
      host.prepend(media);
    }
    const video = media?.querySelector('video');
    let controls = hero.querySelector('.sb-controls');
    const ownControls = !controls;
    if (!controls) {
      controls = document.createElement('div'); controls.className = 'sb-controls'; controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Christmas scene controls');
      controls.innerHTML = '<div class="sb-actions">'+(video?'<button type="button" class="sb-toggle" data-hero-motion-toggle>Play animation</button>':'')+'<button type="button" class="sb-music-toggle">Play music</button></div>'+credit;
      const danceFloor = hero.querySelector('.hp-hero-trade-board-cta');
      if (danceFloor) danceFloor.after(controls); else hero.append(controls);
    }
    const motion = controls.querySelector('[data-hero-motion-toggle]'), musicButton = controls.querySelector('.sb-music-toggle'), status = controls.querySelector('.sb-status');
    // Audio is outside React's tree and never shares the eleven-second video timeline.
    const audio = document.createElement('audio'); audio.preload = 'none'; audio.loop = true; audio.volume = .18; audio.dataset.silverBellsAudio = 'true'; document.body.append(audio);
    // Estimated throughput can classify a usable connection as slow. Honor the
    // visitor's explicit Save-Data preference while still using the phone encode.
    let wanted = !reduced.matches && !navigator.connection?.saveData && hero.dataset.heroMotion !== 'off';
    let musicWanted = false, visible = true, ready = false, disposed = false;
    let videoPending = false, videoInterrupted = false, audioPending = false, videoFailed = false, audioFailed = false;
    let idle, timer;
    const listeners = [];
    function on(target, event, fn) { target?.addEventListener(event, fn); listeners.push(() => target?.removeEventListener(event, fn)); }
    if (video) { video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true; video.preload = 'none'; video.poster = assets+(matchMedia('(max-width:640px)').matches?'hero-poster-phone.webp':'hero-poster.webp'); }
    function label() {
      if (motion) { motion.textContent = video && !videoPending && !video.paused ? 'Pause animation' : 'Play animation'; motion.disabled = videoFailed; }
      musicButton.textContent = musicWanted ? 'Pause music' : 'Play music'; musicButton.setAttribute('aria-pressed', String(musicWanted)); musicButton.disabled = audioFailed;
    }
    const shouldAnimate = () => wanted && ready && visible && !document.hidden;
    async function playVideo() {
      if (!video.getAttribute('src')) {
        const src = video.dataset.heroVideoSrc || assets + 'hero-loop.mp4';
        video.src = matchMedia('(max-width:850px)').matches
          ? src.replace(/\/hero-loop\.mp4$/, '/hero-loop-phone.mp4')
          : src;
      }
      videoPending = true;
      videoInterrupted = false;
      try {
        await video.play();
        if (!disposed && status.textContent === playFailure) status.textContent = '';
      } catch (error) {
        if (!disposed && !videoFailed && !(videoInterrupted && error?.name === 'AbortError')) {
          wanted = false;
          status.textContent = playFailure;
        }
      } finally {
        videoPending = false;
        if (disposed || !shouldAnimate() || videoFailed) video.pause();
        else if (videoInterrupted && video.paused) update();
        if (!disposed) label();
      }
    }
    function update() {
      if (disposed) return;
      if (video) {
        if (!shouldAnimate() || videoFailed) {
          if (videoPending) videoInterrupted = true;
          video.pause();
        } else if (!videoPending && video.paused) {
          void playVideo();
        }
      }
      // Pausing or looping the scene never pauses, restarts, or seeks the music.
      if (!musicWanted || document.hidden || audioFailed) audio.pause();
      else if (audio.paused && !audioPending) {
        if (!audio.getAttribute('src')) audio.src = assets+'jingle-bells-calm.mp3';
        audioPending = true;
        Promise.resolve(audio.play()).catch(error => {
          if (disposed || error?.name === 'AbortError') return;
          musicWanted = false; status.textContent = 'Tap Play music to try again.'; label();
        }).finally(() => { audioPending = false; if (disposed || !musicWanted || document.hidden) audio.pause(); });
      }
      label();
    }
    on(motion,'click',() => { wanted = videoPending || Boolean(video?.paused); ready = true; update(); });
    on(musicButton,'click',() => { musicWanted = !musicWanted; status.textContent = ''; update(); });
    on(video,'play',label);
    on(video,'pause',label);
    on(video,'playing',() => { if (!wanted || !visible || document.hidden) video.pause(); else media.setAttribute('data-sb-has-frame','true'); });
    on(video,'error',() => { videoFailed = true; wanted = false; media.removeAttribute('data-sb-has-frame'); status.textContent = 'Animation unavailable; showing the still scene.'; update(); });
    on(audio,'error',() => { audioFailed = true; musicWanted = false; status.textContent = 'Music unavailable.'; update(); });
    on(document,'visibilitychange',update);
    on(reduced,'change',() => { if (reduced.matches) wanted = false; update(); });
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); },{threshold:.01}); observer.observe(hero);
    function queue() { if ('requestIdleCallback' in window) idle = requestIdleCallback(() => {ready=true;update();},{timeout:2500}); else timer=setTimeout(()=>{ready=true;update();},500); }
    if (document.readyState === 'complete') queue(); else on(window,'load',queue);
    update();
    return {hero,dispose() {disposed=true;observer.disconnect();listeners.forEach(remove=>remove());if(idle!==undefined)cancelIdleCallback(idle);clearTimeout(timer);video?.pause();audio.pause();audio.remove();if(ownMedia)media.remove();if(ownControls)controls.remove();}};
  }
  function sync() {
    const defaults = window.HOMEPAGE_TWEAK_DEFAULTS || window.TRADE_TWEAK_DEFAULTS || window.JOIN_TWEAK_DEFAULTS;
    const candidate = document.querySelector('.hp-hero,.jp-hero,.tp-hero,.mhf-hero,.bwb-hero,.bk-home-hero,.bkf-hero');
    const selected = candidate?.dataset.appearancePreset || defaults?.preset;
    if (selected === 'silver_bells') document.documentElement.dataset.customerTheme = selected;
    const hero = selected === 'silver_bells' ? candidate : null;
    if (active && active.hero !== hero) {active.dispose();active=null;}
    if (hero && !active && (hydrated || !window.SPARKLE_FIRST_PAINT)) active = mount(hero);
  }
  window.addEventListener('sparkle:page-hydrated',()=>{hydrated=true;sync();});
  window.addEventListener('sparkle:homepage-hydrated',()=>{hydrated=true;sync();});
  window.addEventListener('sparkle:silver-bells-hydrated',()=>{hydrated=true;sync();});
  function start() {sync();new MutationObserver(sync).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-appearance-preset']});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
  window.addEventListener('pagehide',()=>active?.dispose());
})();
