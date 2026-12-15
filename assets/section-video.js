/*
  <video-loader>: swaps the cover button for the real player on click.
  The player markup (a <video> or a YouTube / Vimeo iframe) waits inside a <template>,
  so nothing is requested from the video host until the customer asks for it.
*/
if (!customElements.get('video-loader')) {
  class VideoLoader extends HTMLElement {
    connectedCallback() {
      this.button = this.querySelector('[data-video-play]');
      this.template = this.querySelector('template');
      if (!this.button || !this.template) return;
      this.onClick = this.load.bind(this);
      this.button.addEventListener('click', this.onClick);
    }

    disconnectedCallback() {
      if (this.button) this.button.removeEventListener('click', this.onClick);
    }

    load() {
      if (this.hasAttribute('loaded')) return;
      const player = this.template.content.firstElementChild.cloneNode(true);
      this.setAttribute('loaded', '');
      this.button.hidden = true;
      this.appendChild(player);

      if (player.tagName === 'VIDEO') {
        const attempt = player.play();
        if (attempt && typeof attempt.catch === 'function') attempt.catch(function () {});
      }
      player.setAttribute('tabindex', '-1');
      player.focus({ preventScroll: true });
    }
  }

  customElements.define('video-loader', VideoLoader);
}
