/* Makerlane behaviours: personalisation counter and the collection list/grid toggle. */
(function () {
  'use strict';

  class PersonaliseField extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('[data-personalise-input]');
      this.count = this.querySelector('[data-personalise-count]');
      this.preview = this.querySelector('[data-personalise-preview]');
      this.chip = this.querySelector('[data-personalise-chip]');
      if (!this.input) return;
      this.input.addEventListener('input', () => this.update());
      this.update();
    }

    update() {
      const value = this.input.value;
      if (this.count) this.count.textContent = String(value.length);
      if (this.preview && this.chip) {
        this.chip.textContent = value;
        this.preview.hidden = value.trim() === '';
      }
    }
  }

  if (!customElements.get('personalise-field')) {
    customElements.define('personalise-field', PersonaliseField);
  }

  function initViewToggle(root) {
    const scope = root.closest('.section--main-collection') || root;
    const buttons = root.querySelectorAll('[data-view-toggle]');
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const view = button.getAttribute('data-view-toggle');
        scope.classList.toggle('is-list-view', view === 'list');
        buttons.forEach((other) => {
          other.setAttribute('aria-pressed', String(other === button));
        });
      });
    });
  }

  function init(container) {
    (container || document).querySelectorAll('[data-view-toggle-group]').forEach((group) => {
      if (group.dataset.ready) return;
      group.dataset.ready = 'true';
      initViewToggle(group);
    });
  }

  init(document);
  document.addEventListener('shopify:section:load', (event) => init(event.target));
})();
