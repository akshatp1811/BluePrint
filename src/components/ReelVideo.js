/* ==========================================================================
   BLUE PRINT - Portrait Reel Video
   Plays muted while on screen. Visitors can pause it or turn the sound on.
   ========================================================================== */

const icon = paths => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const icons = {
  play: icon('<path d="M7 4.5v15l12-7.5z"/>'),
  pause: icon('<path d="M8 5v14M16 5v14"/>'),
  muted: icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>'),
  sound: icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>')
};

export const ReelVideo = {
  observer: null,

  render({ videoUrl, videoAlt }) {
    return `
      <div class="reel-frame" id="home-reel">
        <video class="reel-video" src="${videoUrl}#t=0.1" preload="metadata" muted loop playsinline aria-label="${videoAlt}"></video>
        <div class="reel-controls">
          <button type="button" class="reel-button" data-reel="play" aria-label="Play video">${icons.play}</button>
          <button type="button" class="reel-button" data-reel="sound" aria-label="Turn sound on">${icons.muted}</button>
        </div>
      </div>
    `;
  },

  init() {
    this.destroy();
    const frame = document.getElementById('home-reel');
    if (!frame) return;
    const video = frame.querySelector('video');
    const playButton = frame.querySelector('[data-reel="play"]');
    const soundButton = frame.querySelector('[data-reel="sound"]');
    video.muted = true; // The attribute alone is ignored for markup added with innerHTML
    let pausedByVisitor = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const setButton = (button, name, text) => { button.innerHTML = icons[name]; button.setAttribute('aria-label', text); };
    const play = () => video.play().catch(() => {}); // Blocked autoplay leaves the play button showing
    const toggle = () => { pausedByVisitor = !video.paused; if (video.paused) play(); else video.pause(); };

    video.addEventListener('play', () => setButton(playButton, 'pause', 'Pause video'));
    video.addEventListener('pause', () => setButton(playButton, 'play', 'Play video'));
    video.addEventListener('volumechange', () => setButton(soundButton, video.muted ? 'muted' : 'sound', video.muted ? 'Turn sound on' : 'Turn sound off'));
    video.addEventListener('click', toggle);
    playButton.addEventListener('click', toggle);
    soundButton.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted && video.paused) { pausedByVisitor = false; play(); }
    });

    this.observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) video.pause();
      else if (!pausedByVisitor) play();
    }, { threshold: 0.35 });
    this.observer.observe(video);
  },

  destroy() {
    this.observer?.disconnect();
    this.observer = null;
  }
};
