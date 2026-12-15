/**
 * theme.js
 * Vanilla custom elements for the storefront. No dependencies, no globals except window.theme.
 * Loaded with `defer`; every component degrades to plain links and forms without it.
 *
 * Events dispatched on document:
 *   cart:updated     detail: { cart, source }
 *   variant:changed  detail: { variant, sectionId, html }
 */
(() => {
  'use strict';

  const theme = (window.theme = window.theme || {});
  theme.routes = theme.routes || {};
  theme.strings = theme.strings || {};

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

  /* ------------------------------------------------------------------------
     Helpers
     --------------------------------------------------------------------- */

  /** Register a custom element once, even if the script is evaluated twice. */
  const define = (name, constructor) => {
    if (!customElements.get(name)) customElements.define(name, constructor);
  };

  const debounce = (fn, wait = 250) => {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  };

  const visibleFocusable = (container) =>
    Array.from(container.querySelectorAll(FOCUSABLE)).filter(
      (el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement
    );

  /** Keep Tab focus inside a container. Returns a function that releases the trap. */
  const trapFocus = (container) => {
    const onKeydown = (event) => {
      if (event.key !== 'Tab') return;
      const items = visibleFocusable(container);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    container.addEventListener('keydown', onKeydown);
    return () => container.removeEventListener('keydown', onKeydown);
  };

  let scrollLocks = 0;
  const lockScroll = () => {
    scrollLocks += 1;
    if (scrollLocks === 1) {
      const gap = window.innerWidth - document.documentElement.clientWidth;
      document.documentElement.style.setProperty('--scrollbar-gap', `${gap}px`);
      document.documentElement.classList.add('scroll-locked');
    }
  };
  const unlockScroll = () => {
    scrollLocks = Math.max(0, scrollLocks - 1);
    if (scrollLocks === 0) document.documentElement.classList.remove('scroll-locked');
  };

  /** Announce a message to assistive technology through the layout live region. */
  const announce = (message) => {
    const region = document.getElementById('LiveRegion');
    if (!region || !message) return;
    region.textContent = '';
    window.requestAnimationFrame(() => {
      region.textContent = message;
    });
  };

  /** Format cents using the shop money format. */
  const formatMoney = (cents, format = theme.moneyFormat || '${{amount}}') => {
    const value = typeof cents === 'string' ? Number(cents.replace('.', '')) : Number(cents);
    const withDelimiters = (number, precision, thousands, decimal) => {
      const fixed = (number / 100).toFixed(precision);
      const [whole, fraction] = fixed.split('.');
      const grouped = whole.replace(/(\d)(?=(\d{3})+(?!\d))/g, `$1${thousands}`);
      return fraction ? grouped + decimal + fraction : grouped;
    };
    return format.replace(/\{\{\s*(\w+)\s*\}\}/, (match, key) => {
      switch (key) {
        case 'amount_no_decimals':
          return withDelimiters(value, 0, ',', '.');
        case 'amount_with_comma_separator':
          return withDelimiters(value, 2, '.', ',');
        case 'amount_no_decimals_with_comma_separator':
          return withDelimiters(value, 0, '.', ',');
        case 'amount_with_apostrophe_separator':
          return withDelimiters(value, 2, "'", '.');
        case 'amount_no_decimals_with_space_separator':
          return withDelimiters(value, 0, ' ', ',');
        case 'amount_with_space_separator':
          return withDelimiters(value, 2, ' ', ',');
        default:
          return withDelimiters(value, 2, ',', '.');
      }
    });
  };

  const parseHTML = (text) => new DOMParser().parseFromString(text, 'text/html');

  /** Fetch one section through the Section Rendering API and return its parsed document. */
  const fetchSection = async (url, sectionId, options = {}) => {
    const target = new URL(url, window.location.origin);
    target.searchParams.set('section_id', sectionId);
    const response = await fetch(target.toString(), options);
    if (!response.ok) throw new Error(`Section request failed: ${response.status}`);
    return parseHTML(await response.text());
  };

  /** Ids of the sections that should be re-rendered whenever the cart changes. */
  const cartSectionIds = () => {
    const ids = new Set();
    document.querySelectorAll('[data-cart-section]').forEach((el) => ids.add(el.dataset.cartSection));
    return Array.from(ids);
  };

  /** Replace the contents of every [data-cart-section] element from a sections payload. */
  const renderCartSections = (sections) => {
    if (!sections) return;
    Object.entries(sections).forEach(([id, html]) => {
      if (!html) return;
      const fresh = parseHTML(html).querySelector(`[data-cart-section="${id}"]`);
      const current = document.querySelector(`[data-cart-section="${id}"]`);
      if (fresh && current) current.innerHTML = fresh.innerHTML;
    });
  };

  const updateCartCount = (cart) => {
    if (!cart || typeof cart.item_count !== 'number') return;
    document.querySelectorAll('[data-cart-count]').forEach((bubble) => {
      const number = bubble.querySelector('[data-cart-count-number]');
      const label = bubble.querySelector('[data-cart-count-label]');
      if (number) number.textContent = cart.item_count;
      if (label) {
        const template = cart.item_count === 1 ? bubble.dataset.labelOne : bubble.dataset.labelOther;
        if (template) label.textContent = template.replace('[count]', cart.item_count);
      }
      bubble.hidden = cart.item_count === 0;
    });
  };

  const fetchCart = async () => {
    const response = await fetch(`${theme.routes.cart_url}.js`, { headers: { Accept: 'application/json' } });
    return response.json();
  };

  /** Notify the page that the cart changed. `cart` may be omitted, in which case it is fetched. */
  const publishCart = async (cart, source) => {
    const data = cart && typeof cart.item_count === 'number' ? cart : await fetchCart();
    updateCartCount(data);
    document.dispatchEvent(new CustomEvent('cart:updated', { bubbles: true, detail: { cart: data, source } }));
    return data;
  };

  Object.assign(theme, { formatMoney, announce, trapFocus, fetchSection, debounce, publishCart });

  /* ------------------------------------------------------------------------
     Reveal on scroll: [data-reveal] gets .is-revealed when it enters the viewport
     --------------------------------------------------------------------- */
  const initReveal = (root = document) => {
    const items = root.querySelectorAll('[data-reveal]:not(.is-revealed)');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reducedMotion.matches) {
      items.forEach((item) => item.classList.add('is-revealed'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
    );
    items.forEach((item) => observer.observe(item));
  };

  /* ------------------------------------------------------------------------
     <details-disclosure>: wraps a <details>; closes on outside click, Escape and focus leaving
     --------------------------------------------------------------------- */
  class DetailsDisclosure extends HTMLElement {
    connectedCallback() {
      this.details = this.querySelector('details');
      if (!this.details) return;
      this.summary = this.details.querySelector('summary');
      this.onOutsideClick = (event) => {
        if (this.details.open && !this.contains(event.target)) this.close();
      };
      this.onKeyup = (event) => {
        if (event.key !== 'Escape' || !this.details.open) return;
        this.close();
        if (this.summary) this.summary.focus();
      };
      this.onFocusOut = () => {
        window.requestAnimationFrame(() => {
          if (this.details.open && !this.contains(document.activeElement)) this.close();
        });
      };
      this.onToggle = () => {
        if (this.summary) this.summary.setAttribute('aria-expanded', String(this.details.open));
      };
      document.addEventListener('click', this.onOutsideClick);
      this.addEventListener('keyup', this.onKeyup);
      this.addEventListener('focusout', this.onFocusOut);
      this.details.addEventListener('toggle', this.onToggle);
      this.onToggle();
    }

    disconnectedCallback() {
      document.removeEventListener('click', this.onOutsideClick);
    }

    close() {
      this.details.removeAttribute('open');
    }
  }
  define('details-disclosure', DetailsDisclosure);

  /* ------------------------------------------------------------------------
     <accordion-group>: native <details>; with [data-single] only one row stays open
     --------------------------------------------------------------------- */
  class AccordionGroup extends HTMLElement {
    connectedCallback() {
      this.single = this.hasAttribute('data-single') || this.hasAttribute('single');
      this.onToggle = (event) => {
        const opened = event.target;
        if (!this.single || !(opened instanceof HTMLDetailsElement) || !opened.open) return;
        this.querySelectorAll('details[open]').forEach((details) => {
          if (details !== opened && !details.contains(opened)) details.removeAttribute('open');
        });
      };
      // The toggle event does not bubble, so listen during capture.
      this.addEventListener('toggle', this.onToggle, true);
    }
  }
  define('accordion-group', AccordionGroup);

  /* ------------------------------------------------------------------------
     <modal-dialog>: generic dialog / drawer shell.
     Open with any element carrying data-modal-open="<id>" (or aria-controls="<id>" inside the page),
     close with [data-modal-close], the overlay, or Escape.
     --------------------------------------------------------------------- */
  class ModalDialog extends HTMLElement {
    connectedCallback() {
      this.panel = this.querySelector('[role="dialog"], .modal__panel, .drawer__panel') || this;
      if (!this.panel.hasAttribute('tabindex')) this.panel.setAttribute('tabindex', '-1');
      this.onClick = (event) => {
        if (event.target.closest('[data-modal-close], .modal__close, .modal__overlay, .drawer__overlay')) {
          event.preventDefault();
          this.hide();
        }
      };
      this.onKeydown = (event) => {
        if (event.key === 'Escape' && this.isOpen) {
          event.stopPropagation();
          this.hide();
        }
      };
      this.addEventListener('click', this.onClick);
      this.addEventListener('keydown', this.onKeydown);
    }

    get isOpen() {
      return this.hasAttribute('open');
    }

    show(opener) {
      if (this.isOpen) return;
      this.opener = opener || document.activeElement;
      this.setAttribute('open', '');
      lockScroll();
      this.releaseFocus = trapFocus(this.panel);
      const autofocus = this.querySelector('[autofocus], [data-autofocus], input[type="search"]');
      window.requestAnimationFrame(() => (autofocus || this.panel).focus({ preventScroll: true }));
      this.dispatchEvent(new CustomEvent('modal:open', { bubbles: true }));
    }

    hide() {
      if (!this.isOpen) return;
      this.removeAttribute('open');
      unlockScroll();
      if (this.releaseFocus) this.releaseFocus();
      if (this.opener && typeof this.opener.focus === 'function') this.opener.focus({ preventScroll: true });
      this.querySelectorAll('video').forEach((video) => video.pause());
      this.dispatchEvent(new CustomEvent('modal:close', { bubbles: true }));
    }

    toggle(opener) {
      if (this.isOpen) this.hide();
      else this.show(opener);
    }
  }
  define('modal-dialog', ModalDialog);

  // Delegated openers for every modal on the page.
  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-modal-open], [data-modal-target], [data-open-modal]');
    if (!opener) return;
    const reference = opener.dataset.modalOpen || opener.dataset.modalTarget || opener.dataset.openModal || '';
    const modal = document.getElementById(reference.replace(/^#/, ''));
    if (!modal || typeof modal.show !== 'function') return;
    event.preventDefault();
    modal.show(opener);
  });

  /* ------------------------------------------------------------------------
     <menu-drawer>: enhances the <details> based navigation drawer
     --------------------------------------------------------------------- */
  class MenuDrawer extends HTMLElement {
    connectedCallback() {
      this.details = this.querySelector('details');
      if (!this.details) return;
      this.summary = this.details.querySelector('summary');
      this.panel = this.querySelector('.menu-drawer__panel');
      this.summary.setAttribute('aria-expanded', 'false');
      this.summary.setAttribute('aria-controls', this.panel.id);

      this.summary.addEventListener('click', (event) => {
        event.preventDefault();
        if (this.details.open) this.close();
        else this.open();
      });
      this.addEventListener('click', (event) => {
        if (event.target.closest('[data-menu-close]')) this.close();
      });
      this.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.details.open) {
          this.close();
          this.summary.focus();
        }
      });
    }

    open() {
      this.details.open = true;
      this.summary.setAttribute('aria-expanded', 'true');
      lockScroll();
      this.releaseFocus = trapFocus(this.details);
      window.requestAnimationFrame(() => this.classList.add('is-open'));
    }

    close() {
      if (!this.details.open) return;
      this.classList.remove('is-open');
      this.summary.setAttribute('aria-expanded', 'false');
      unlockScroll();
      if (this.releaseFocus) this.releaseFocus();
      const finish = () => {
        this.details.open = false;
      };
      if (reducedMotion.matches) finish();
      else window.setTimeout(finish, 240);
    }
  }
  define('menu-drawer', MenuDrawer);

  /* ------------------------------------------------------------------------
     <sticky-header data-sticky="always | scroll_up | none">
     Publishes --header-height on <html> for anchored offsets.
     --------------------------------------------------------------------- */
  class StickyHeader extends HTMLElement {
    connectedCallback() {
      this.mode = this.dataset.sticky || 'none';
      this.host = this.closest('.shopify-section') || this;
      this.lastY = window.scrollY;
      this.setHeight = () => {
        document.documentElement.style.setProperty('--header-height', `${Math.round(this.offsetHeight)}px`);
      };
      this.setHeight();
      if ('ResizeObserver' in window) {
        this.resizeObserver = new ResizeObserver(this.setHeight);
        this.resizeObserver.observe(this);
      }
      if (this.mode === 'none') return;

      this.host.classList.add('is-sticky');
      this.onScroll = () => {
        const y = window.scrollY;
        this.classList.toggle('is-scrolled', y > 8);
        if (this.mode === 'scroll_up') {
          const hidden = y > this.lastY && y > this.offsetHeight * 2 && !this.querySelector('details[open]');
          this.host.classList.toggle('is-hidden', hidden);
        }
        this.lastY = y;
      };
      window.addEventListener('scroll', this.onScroll, { passive: true });
    }

    disconnectedCallback() {
      if (this.onScroll) window.removeEventListener('scroll', this.onScroll);
      if (this.resizeObserver) this.resizeObserver.disconnect();
    }
  }
  define('sticky-header', StickyHeader);

  /* ------------------------------------------------------------------------
     <localization-form>: submits the form as soon as a country or language is picked
     --------------------------------------------------------------------- */
  class LocalizationForm extends HTMLElement {
    connectedCallback() {
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.addEventListener('change', (event) => {
        if (event.target.matches('select, input[type="radio"]')) this.form.submit();
      });
      // Support button based pickers: <button data-value="CA" data-name="country_code">
      this.addEventListener('click', (event) => {
        const option = event.target.closest('[data-value][data-name]');
        if (!option) return;
        event.preventDefault();
        let input = this.form.querySelector(`input[type="hidden"][name="${option.dataset.name}"]`);
        if (!input) {
          input = document.createElement('input');
          input.type = 'hidden';
          input.name = option.dataset.name;
          this.form.appendChild(input);
        }
        input.value = option.dataset.value;
        this.form.submit();
      });
    }
  }
  define('localization-form', LocalizationForm);

  /* ------------------------------------------------------------------------
     <quantity-input>: plus / minus buttons around a number input
     --------------------------------------------------------------------- */
  class QuantityInput extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input');
      if (!this.input) return;
      this.onClick = (event) => {
        const button = event.target.closest('button[name="plus"], button[name="minus"]');
        if (!button) return;
        event.preventDefault();
        const previous = this.input.value;
        if (button.name === 'plus') this.input.stepUp();
        else this.input.stepDown();
        if (this.input.value !== previous) this.input.dispatchEvent(new Event('change', { bubbles: true }));
      };
      this.onChange = () => this.refresh();
      this.addEventListener('click', this.onClick);
      this.input.addEventListener('change', this.onChange);
      this.refresh();
    }

    refresh() {
      const value = Number(this.input.value);
      const min = this.input.min === '' ? -Infinity : Number(this.input.min);
      const max = this.input.max === '' ? Infinity : Number(this.input.max);
      const minus = this.querySelector('button[name="minus"]');
      const plus = this.querySelector('button[name="plus"]');
      if (minus) minus.disabled = value <= min;
      if (plus) plus.disabled = value >= max;
    }
  }
  define('quantity-input', QuantityInput);

  /* ------------------------------------------------------------------------
     <slideshow-component>: scroll-snap track with previous / next, dots and optional autoplay.
     Markup hooks (all optional except the track):
       track    [data-slideshow-track] | [data-track] | .slideshow__track | .scroll-snap
       slides   [data-slide] | direct children of the track
       prev     [data-prev] | [data-slideshow-prev] | button[name="previous"]
       next     [data-next] | [data-slideshow-next] | button[name="next"]
       dots     [data-dots] | [data-slideshow-dots]  (buttons are generated when empty)
       pause    [data-pause] | [data-slideshow-pause]
       counter  [data-slideshow-current]
     Attributes: data-autoplay="true", data-speed="5" (seconds), data-loop="false"
     --------------------------------------------------------------------- */
  class SlideshowComponent extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector('[data-slideshow-track], [data-track], .slideshow__track, .scroll-snap');
      if (!this.track) return;
      const marked = this.track.querySelectorAll(':scope > [data-slide], :scope > .slideshow__slide');
      this.slides = Array.from(marked.length ? marked : this.track.children);
      if (!this.slides.length) return;

      this.prevButton = this.querySelector('[data-prev], [data-slideshow-prev], button[name="previous"]');
      this.nextButton = this.querySelector('[data-next], [data-slideshow-next], button[name="next"]');
      this.dotsContainer = this.querySelector('[data-dots], [data-slideshow-dots]');
      this.pauseButton = this.querySelector('[data-pause], [data-slideshow-pause]');
      this.counter = this.querySelector('[data-slideshow-current]');
      this.loop = this.dataset.loop !== 'false';
      this.current = 0;

      const autoplay = this.dataset.autoplay;
      this.autoplay = autoplay !== undefined && autoplay !== 'false' && this.slides.length > 1;
      const speed = Number(this.dataset.speed || this.dataset.interval || this.dataset.autoplaySpeed || 5);
      this.delay = (speed > 100 ? speed / 1000 : speed) * 1000;
      this.paused = false;

      if (this.prevButton) this.prevButton.addEventListener('click', () => this.go(this.current - 1, true));
      if (this.nextButton) this.nextButton.addEventListener('click', () => this.go(this.current + 1, true));
      this.buildDots();

      this.onScroll = debounce(() => this.syncFromScroll(), 80);
      this.track.addEventListener('scroll', this.onScroll, { passive: true });

      if (this.pauseButton) {
        this.pauseButton.addEventListener('click', () => {
          this.paused = !this.paused;
          this.pauseButton.setAttribute('aria-pressed', String(this.paused));
          this.pauseButton.classList.toggle('is-paused', this.paused);
          this.pauseButton.setAttribute('aria-label', this.paused ? theme.strings.play : theme.strings.pause);
          if (this.paused) this.stop();
          else this.start();
        });
      }

      this.addEventListener('mouseenter', () => this.stop());
      this.addEventListener('mouseleave', () => this.start());
      this.addEventListener('focusin', () => this.stop());
      this.addEventListener('focusout', () => this.start());
      this.addEventListener('keydown', (event) => {
        if (event.target.closest('input, textarea, select')) return;
        if (event.key === 'ArrowRight') this.go(this.current + 1, true);
        if (event.key === 'ArrowLeft') this.go(this.current - 1, true);
      });

      // Theme editor: jump to the slide whose block was selected.
      this.addEventListener('shopify:block:select', (event) => {
        const index = this.slides.findIndex((slide) => slide === event.target || slide.contains(event.target));
        if (index > -1) {
          this.stop();
          this.go(index, true);
        }
      });

      this.update();
      this.start();
    }

    disconnectedCallback() {
      this.stop();
    }

    buildDots() {
      if (!this.dotsContainer) return;
      let dots = Array.from(this.dotsContainer.querySelectorAll('button'));
      if (!dots.length && this.slides.length > 1) {
        dots = this.slides.map((slide, index) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'slideshow__dot';
          dot.setAttribute('aria-label', (theme.strings.slide || 'Slide [number]').replace('[number]', index + 1));
          this.dotsContainer.appendChild(dot);
          return dot;
        });
      }
      this.dots = dots;
      this.dots.forEach((dot, index) => dot.addEventListener('click', () => this.go(index, true)));
    }

    go(index, userInitiated = false) {
      const count = this.slides.length;
      let next = index;
      if (next < 0) next = this.loop ? count - 1 : 0;
      if (next >= count) next = this.loop ? 0 : count - 1;
      const slide = this.slides[next];
      const isRtl = getComputedStyle(this.track).direction === 'rtl';
      const offset = slide.offsetLeft - this.track.offsetLeft;
      this.track.scrollTo({
        left: isRtl ? offset - (this.track.clientWidth - slide.clientWidth) : offset,
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
      });
      this.current = next;
      this.update();
      if (userInitiated && this.autoplay && !this.paused) {
        this.stop();
        this.start();
      }
    }

    syncFromScroll() {
      const trackRect = this.track.getBoundingClientRect();
      let closest = 0;
      let distance = Infinity;
      this.slides.forEach((slide, index) => {
        const delta = Math.abs(slide.getBoundingClientRect().left - trackRect.left);
        if (delta < distance) {
          distance = delta;
          closest = index;
        }
      });
      if (closest !== this.current) {
        this.current = closest;
        this.update();
      }
    }

    update() {
      this.slides.forEach((slide, index) => {
        slide.classList.toggle('is-active', index === this.current);
      });
      if (this.dots) {
        this.dots.forEach((dot, index) => {
          dot.classList.toggle('is-active', index === this.current);
          if (index === this.current) dot.setAttribute('aria-current', 'true');
          else dot.removeAttribute('aria-current');
        });
      }
      if (this.counter) this.counter.textContent = this.current + 1;
      if (!this.loop) {
        if (this.prevButton) this.prevButton.disabled = this.current === 0;
        if (this.nextButton) this.nextButton.disabled = this.current === this.slides.length - 1;
      }
      this.dispatchEvent(new CustomEvent('slideshow:change', { bubbles: true, detail: { index: this.current } }));
    }

    start() {
      if (!this.autoplay || this.paused || reducedMotion.matches || this.timer) return;
      this.timer = window.setInterval(() => {
        if (document.hidden) return;
        this.go(this.current + 1);
      }, this.delay);
    }

    stop() {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
  define('slideshow-component', SlideshowComponent);

  /* ------------------------------------------------------------------------
     <countdown-timer data-end="2030-01-01T00:00:00Z">
     Fills [data-days] [data-hours] [data-minutes] [data-seconds] when present, otherwise renders
     its own markup. On expiry adds .is-expired, reveals [data-expired] and hides [data-active].
     --------------------------------------------------------------------- */
  class CountdownTimer extends HTMLElement {
    connectedCallback() {
      const raw = this.dataset.end || this.getAttribute('end') || '';
      this.end = Date.parse(raw.trim().replace(' ', 'T'));
      if (Number.isNaN(this.end)) {
        this.classList.add('is-invalid');
        return;
      }
      this.parts = {
        days: this.querySelector('[data-days]'),
        hours: this.querySelector('[data-hours]'),
        minutes: this.querySelector('[data-minutes]'),
        seconds: this.querySelector('[data-seconds]'),
      };
      if (!this.parts.days && !this.parts.hours && !this.parts.minutes && !this.parts.seconds) this.build();
      this.tick();
      this.timer = window.setInterval(() => this.tick(), 1000);
    }

    disconnectedCallback() {
      window.clearInterval(this.timer);
    }

    build() {
      const wrapper = document.createElement('div');
      wrapper.className = 'countdown';
      wrapper.setAttribute('role', 'timer');
      ['days', 'hours', 'minutes', 'seconds'].forEach((unit) => {
        const cell = document.createElement('div');
        cell.className = 'countdown__unit';
        const value = document.createElement('span');
        value.className = 'countdown__value';
        value.setAttribute(`data-${unit}`, '');
        const label = document.createElement('span');
        label.className = 'countdown__label';
        label.textContent = theme.strings[unit] || unit;
        cell.append(value, label);
        wrapper.appendChild(cell);
        this.parts[unit] = value;
      });
      this.appendChild(wrapper);
    }

    tick() {
      const remaining = Math.max(0, this.end - Date.now());
      const seconds = Math.floor(remaining / 1000);
      const values = {
        days: Math.floor(seconds / 86400),
        hours: Math.floor((seconds % 86400) / 3600),
        minutes: Math.floor((seconds % 3600) / 60),
        seconds: seconds % 60,
      };
      Object.entries(values).forEach(([unit, value]) => {
        if (this.parts[unit]) this.parts[unit].textContent = String(value).padStart(2, '0');
      });
      if (remaining === 0) {
        window.clearInterval(this.timer);
        this.classList.add('is-expired');
        this.querySelectorAll('[data-expired]').forEach((el) => (el.hidden = false));
        this.querySelectorAll('[data-active]').forEach((el) => (el.hidden = true));
        this.dispatchEvent(new CustomEvent('countdown:expired', { bubbles: true }));
      }
    }
  }
  define('countdown-timer', CountdownTimer);

  /* ------------------------------------------------------------------------
     <marquee-text data-speed="20">
     Duplicates its content so the CSS animation can loop seamlessly. The track is
     [data-marquee-track] / .marquee__track, or the first child element.
     Pauses on hover and focus; stays static with reduced motion.
     --------------------------------------------------------------------- */
  class MarqueeText extends HTMLElement {
    connectedCallback() {
      if (this.initialised) return;
      this.initialised = true;
      this.track = this.querySelector('[data-marquee-track], .marquee__track') || this.firstElementChild;
      if (!this.track) return;
      if (this.dataset.speed) this.style.setProperty('--marquee-duration', `${Number(this.dataset.speed)}s`);
      if (reducedMotion.matches) {
        this.classList.add('is-static');
        return;
      }
      const originals = Array.from(this.track.children);
      if (!originals.length) return;
      const fill = () => {
        let guard = 0;
        while (this.track.scrollWidth < this.offsetWidth * 2 && guard < 12) {
          originals.forEach((node) => {
            const clone = node.cloneNode(true);
            clone.setAttribute('aria-hidden', 'true');
            clone.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
            this.track.appendChild(clone);
          });
          guard += 1;
        }
        // One extra copy of everything so translateX(-50%) lines up exactly.
        Array.from(this.track.children).forEach((node) => {
          const clone = node.cloneNode(true);
          clone.setAttribute('aria-hidden', 'true');
          clone.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
          this.track.appendChild(clone);
        });
        this.classList.add('is-ready');
      };
      window.requestAnimationFrame(fill);
      this.addEventListener('mouseenter', () => this.classList.add('is-paused'));
      this.addEventListener('mouseleave', () => this.classList.remove('is-paused'));
      this.addEventListener('focusin', () => this.classList.add('is-paused'));
      this.addEventListener('focusout', () => this.classList.remove('is-paused'));
    }
  }
  define('marquee-text', MarqueeText);

  /* ------------------------------------------------------------------------
     <media-gallery>: product media viewer with thumbnails.
       [data-media-id]            a media item inside [data-gallery-track]
       [data-thumbnail-target]    thumbnail button, value = media id
     setActiveMedia(id) is called by <variant-picker> when the variant has its own media.
     --------------------------------------------------------------------- */
  class MediaGallery extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector('[data-gallery-track]');
      if (!this.track) return;
      this.items = Array.from(this.track.querySelectorAll('[data-media-id]'));
      this.thumbnails = Array.from(this.querySelectorAll('[data-thumbnail-target]'));
      this.prevButton = this.querySelector('[data-prev]');
      this.nextButton = this.querySelector('[data-next]');
      this.counter = this.querySelector('[data-gallery-current]');
      this.current = Math.max(0, this.items.findIndex((item) => item.classList.contains('is-active')));

      this.thumbnails.forEach((thumbnail) => {
        thumbnail.addEventListener('click', () => this.setActiveMedia(thumbnail.dataset.thumbnailTarget, true));
      });
      if (this.prevButton) this.prevButton.addEventListener('click', () => this.step(-1));
      if (this.nextButton) this.nextButton.addEventListener('click', () => this.step(1));

      this.onScroll = debounce(() => this.syncFromScroll(), 80);
      this.track.addEventListener('scroll', this.onScroll, { passive: true });

      // Deferred media (video, external video, 3D) loads when its poster button is pressed.
      this.addEventListener('click', (event) => {
        const poster = event.target.closest('[data-deferred-media-button]');
        if (poster) this.loadDeferredMedia(poster.closest('[data-deferred-media]'));
      });
      this.update();
    }

    step(direction) {
      const next = Math.min(this.items.length - 1, Math.max(0, this.current + direction));
      this.setActiveMedia(this.items[next].dataset.mediaId, true);
    }

    setActiveMedia(mediaId, smooth = false) {
      const index = this.items.findIndex((item) => item.dataset.mediaId === String(mediaId));
      if (index === -1) return;
      this.pauseMedia();
      this.current = index;
      const item = this.items[index];
      const scrollable = this.track.scrollWidth > this.track.clientWidth + 1;
      if (scrollable) {
        this.track.scrollTo({
          left: item.offsetLeft - this.track.offsetLeft,
          behavior: smooth && !reducedMotion.matches ? 'smooth' : 'auto',
        });
      } else if (smooth === false && this.dataset.layout === 'stacked') {
        // Stacked layout: move the variant image to the front instead of scrolling the page.
        this.track.prepend(item);
        this.items = Array.from(this.track.querySelectorAll('[data-media-id]'));
        this.current = 0;
      } else if (this.dataset.layout === 'stacked') {
        item.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
      }
      this.update();
    }

    syncFromScroll() {
      if (this.track.scrollWidth <= this.track.clientWidth + 1) return;
      const trackLeft = this.track.getBoundingClientRect().left;
      let closest = 0;
      let distance = Infinity;
      this.items.forEach((item, index) => {
        const delta = Math.abs(item.getBoundingClientRect().left - trackLeft);
        if (delta < distance) {
          distance = delta;
          closest = index;
        }
      });
      if (closest !== this.current) {
        this.pauseMedia();
        this.current = closest;
        this.update();
      }
    }

    update() {
      const active = this.items[this.current];
      this.items.forEach((item) => item.classList.toggle('is-active', item === active));
      this.thumbnails.forEach((thumbnail) => {
        const selected = active && thumbnail.dataset.thumbnailTarget === active.dataset.mediaId;
        thumbnail.classList.toggle('is-active', Boolean(selected));
        if (selected) {
          thumbnail.setAttribute('aria-current', 'true');
          if (thumbnail.parentElement && thumbnail.parentElement.parentElement) {
            const list = thumbnail.closest('[data-thumbnails]');
            if (list && list.scrollWidth > list.clientWidth) {
              list.scrollTo({ left: thumbnail.offsetLeft - list.clientWidth / 2 + thumbnail.clientWidth / 2 });
            }
          }
        } else {
          thumbnail.removeAttribute('aria-current');
        }
      });
      if (this.counter) this.counter.textContent = this.current + 1;
      if (this.prevButton) this.prevButton.disabled = this.current === 0;
      if (this.nextButton) this.nextButton.disabled = this.current === this.items.length - 1;
    }

    pauseMedia() {
      this.querySelectorAll('video').forEach((video) => video.pause());
      this.querySelectorAll('iframe[src*="youtube"], iframe[src*="vimeo"]').forEach((frame) => {
        const message = frame.src.includes('youtube')
          ? '{"event":"command","func":"pauseVideo","args":""}'
          : '{"method":"pause"}';
        frame.contentWindow.postMessage(message, '*');
      });
    }

    loadDeferredMedia(wrapper) {
      if (!wrapper || wrapper.dataset.loaded) return;
      const template = wrapper.querySelector('template');
      if (!template) return;
      this.pauseMedia();
      const content = template.content.firstElementChild.cloneNode(true);
      wrapper.appendChild(content);
      wrapper.dataset.loaded = 'true';
      const playable = content.matches('video, iframe, model-viewer')
        ? content
        : content.querySelector('video, iframe, model-viewer');
      if (!playable) return;
      playable.focus();
      if (playable.tagName === 'VIDEO') playable.play().catch(() => {});
      if (playable.tagName === 'MODEL-VIEWER' && window.Shopify && window.Shopify.loadFeatures) {
        window.Shopify.loadFeatures([
          {
            name: 'model-viewer-ui',
            version: '1.0',
            onLoad: (errors) => {
              if (errors || !window.Shopify.ModelViewerUI) return;
              wrapper.modelViewerUI = new window.Shopify.ModelViewerUI(playable);
            },
          },
        ]);
      }
    }
  }
  define('media-gallery', MediaGallery);

  /* ------------------------------------------------------------------------
     <variant-picker data-section-id data-product-url>
     Re-renders the regions marked [data-variant-region="<name>"] inside the owning section by
     fetching the section for the chosen option values, then dispatches variant:changed.
     Works for radio buttons (pills, swatches) and <select> dropdowns.
     --------------------------------------------------------------------- */
  class VariantPicker extends HTMLElement {
    connectedCallback() {
      this.sectionId = this.dataset.sectionId;
      this.productUrl = this.dataset.productUrl || window.location.pathname;
      this.updateUrl = this.dataset.updateUrl !== 'false';
      this.onChange = (event) => {
        if (!event.target.matches('input[type="radio"], select')) return;
        this.handleChange(event.target);
      };
      this.addEventListener('change', this.onChange);
    }

    get root() {
      return (
        this.closest('[data-product-root]') ||
        document.getElementById(`shopify-section-${this.sectionId}`) ||
        this.parentElement
      );
    }

    /** Selected option value ids, in option order. */
    selectedOptionValueIds() {
      return Array.from(this.querySelectorAll('select option:checked, input[type="radio"]:checked'))
        .map((el) => el.dataset.optionValueId)
        .filter(Boolean);
    }

    async handleChange(control) {
      const root = this.root;
      const focusId = control.id;
      const ids = this.selectedOptionValueIds();
      const url = new URL(this.productUrl, window.location.origin);
      if (ids.length) url.searchParams.set('option_values', ids.join(','));

      if (this.abortController) this.abortController.abort();
      this.abortController = new AbortController();
      root.classList.add('is-updating');

      try {
        const doc = await fetchSection(url.toString(), this.sectionId, { signal: this.abortController.signal });
        const scope = doc.querySelector('[data-product-root]') || doc;

        scope.querySelectorAll('[data-variant-region]').forEach((fresh) => {
          const name = fresh.dataset.variantRegion;
          const current = root.querySelector(`[data-variant-region="${name}"]`);
          if (!current) return;
          if (current.contains(this) || current === this) {
            // The picker itself: swap its inner HTML to refresh availability states.
            this.innerHTML = fresh.querySelector('variant-picker')
              ? fresh.querySelector('variant-picker').innerHTML
              : fresh.innerHTML;
          } else {
            current.innerHTML = fresh.innerHTML;
          }
        });

        const dataNode = scope.querySelector('[data-selected-variant]');
        let variant = null;
        if (dataNode) {
          try {
            variant = JSON.parse(dataNode.textContent);
          } catch (error) {
            variant = null;
          }
        }

        if (this.updateUrl && variant) {
          const pageUrl = new URL(window.location.href);
          pageUrl.searchParams.set('variant', variant.id);
          window.history.replaceState({}, '', pageUrl.toString());
        }

        const gallery = root.querySelector('media-gallery');
        if (gallery && variant && variant.featured_media && typeof gallery.setActiveMedia === 'function') {
          gallery.setActiveMedia(variant.featured_media.id);
        }

        const refocus = focusId && document.getElementById(focusId);
        if (refocus) refocus.focus({ preventScroll: true });

        // Dynamic checkout buttons are re-rendered with the buy buttons and need to be initialised again.
        if (window.Shopify && window.Shopify.PaymentButton) window.Shopify.PaymentButton.init();

        document.dispatchEvent(
          new CustomEvent('variant:changed', { bubbles: true, detail: { variant, sectionId: this.sectionId } })
        );
      } catch (error) {
        if (error.name !== 'AbortError') console.error(error);
      } finally {
        root.classList.remove('is-updating');
      }
    }
  }
  define('variant-picker', VariantPicker);

  /* ------------------------------------------------------------------------
     <product-form>: adds to cart with the Ajax API and refreshes cart sections.
     Falls back to a normal form post if anything fails.
     --------------------------------------------------------------------- */
  class ProductForm extends HTMLElement {
    connectedCallback() {
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.onSubmit = (event) => this.handleSubmit(event);
      this.form.addEventListener('submit', this.onSubmit);
    }

    disconnectedCallback() {
      if (this.form) this.form.removeEventListener('submit', this.onSubmit);
    }

    get submitButton() {
      return this.form.querySelector('[type="submit"][name="add"], [type="submit"]');
    }

    get errorElement() {
      return this.querySelector('[data-form-error]');
    }

    showError(message) {
      const element = this.errorElement;
      if (element) {
        element.textContent = message || '';
        element.hidden = !message;
      }
      if (message) announce(message);
    }

    async handleSubmit(event) {
      const button = this.submitButton;
      if (!button || button.getAttribute('aria-disabled') === 'true') {
        event.preventDefault();
        return;
      }
      // Let the browser post the form when the cart is a page and we are not in a quick add.
      event.preventDefault();
      this.showError('');
      button.setAttribute('aria-disabled', 'true');
      button.classList.add('is-loading');

      const body = new FormData(this.form);
      const sections = cartSectionIds();
      if (sections.length) {
        body.append('sections', sections.join(','));
        body.append('sections_url', window.location.pathname);
      }

      try {
        const response = await fetch(theme.routes.cart_add_url, {
          method: 'POST',
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body,
        });
        const data = await response.json();
        if (!response.ok || data.status) {
          const message =
            typeof data.description === 'string' ? data.description : data.message || theme.strings.cartError;
          this.showError(message);
          return;
        }
        renderCartSections(data.sections);
        await publishCart(null, 'product-form');
        announce(theme.strings.itemAdded);

        const drawer = document.querySelector('cart-drawer');
        if (drawer && typeof drawer.show === 'function') {
          const modal = this.closest('modal-dialog');
          if (modal && typeof modal.hide === 'function') modal.hide();
          drawer.show(button);
        } else if (theme.template !== 'cart') {
          window.location.href = theme.routes.cart_url;
        }
      } catch (error) {
        console.error(error);
        this.form.removeEventListener('submit', this.onSubmit);
        this.form.submit();
      } finally {
        button.removeAttribute('aria-disabled');
        button.classList.remove('is-loading');
      }
    }
  }
  define('product-form', ProductForm);

  /* ------------------------------------------------------------------------
     <cart-items>: quantity changes and removals for cart lines (page and drawer).
     Line inputs carry data-line="<line item key>"; remove links carry data-remove-line="<key>".
     --------------------------------------------------------------------- */
  class CartItems extends HTMLElement {
    connectedCallback() {
      this.onChange = debounce((event) => {
        const input = event.target.closest('input[data-line]');
        if (input) this.updateLine(input.dataset.line, Number(input.value), input);
      }, 250);
      this.onClick = (event) => {
        const remove = event.target.closest('[data-remove-line]');
        if (!remove) return;
        event.preventDefault();
        this.updateLine(remove.dataset.removeLine, 0, remove);
      };
      this.onNoteChange = debounce((event) => {
        if (!event.target.matches('[name="note"]')) return;
        fetch(theme.routes.cart_update_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ note: event.target.value }),
          keepalive: true,
        }).catch(() => {});
      }, 400);
      this.addEventListener('change', this.onChange);
      this.addEventListener('click', this.onClick);
      this.addEventListener('input', this.onNoteChange);
    }

    setBusy(busy) {
      this.classList.toggle('is-updating', busy);
      this.setAttribute('aria-busy', String(busy));
    }

    showError(message) {
      const element = this.querySelector('[data-cart-error]');
      if (element) {
        element.textContent = message || '';
        element.hidden = !message;
      }
      if (message) announce(message);
    }

    async updateLine(key, quantity, origin) {
      if (!key || Number.isNaN(quantity)) return;
      const focusId = origin && origin.id;
      this.setBusy(true);
      this.showError('');
      try {
        const response = await fetch(theme.routes.cart_change_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            id: key,
            quantity,
            sections: cartSectionIds(),
            sections_url: window.location.pathname,
          }),
        });
        const data = await response.json();
        if (!response.ok || data.status) {
          this.showError(data.description || data.message || theme.strings.cartError);
          if (origin && origin.matches('input')) origin.value = origin.defaultValue;
          return;
        }
        renderCartSections(data.sections);
        await publishCart(data, 'cart-items');
        announce(theme.strings.cartUpdated);
        const refocus = focusId && document.getElementById(focusId);
        if (refocus) refocus.focus({ preventScroll: true });
        else {
          const container = document.querySelector('cart-drawer[open] [role="dialog"]');
          if (container) container.focus({ preventScroll: true });
        }
      } catch (error) {
        console.error(error);
        this.showError(theme.strings.cartError);
      } finally {
        this.setBusy(false);
      }
    }
  }
  define('cart-items', CartItems);

  /* ------------------------------------------------------------------------
     <cart-drawer>: slide-over cart. Opened by [data-cart-toggle] links (the header cart icon),
     which keep working as plain links to the cart page without JS.
     --------------------------------------------------------------------- */
  class CartDrawer extends ModalDialog {
    connectedCallback() {
      super.connectedCallback();
      this.onToggleClick = (event) => {
        const toggle = event.target.closest('[data-cart-toggle]');
        if (!toggle || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        this.toggle(toggle);
      };
      document.addEventListener('click', this.onToggleClick);
    }

    disconnectedCallback() {
      document.removeEventListener('click', this.onToggleClick);
    }

    /** Re-fetch the drawer contents (used when another script changes the cart). */
    async refresh() {
      const id = this.dataset.cartSection || (this.querySelector('[data-cart-section]') || {}).dataset?.cartSection;
      if (!id) return;
      const response = await fetch(`${theme.routes.root_url}?sections=${encodeURIComponent(id)}`);
      renderCartSections(await response.json());
    }
  }
  define('cart-drawer', CartDrawer);

  /* ------------------------------------------------------------------------
     <predictive-search data-section-id="predictive-search">
     Combobox pattern: the input owns a listbox rendered by the predictive-search section.
     --------------------------------------------------------------------- */
  class PredictiveSearch extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input[type="search"]');
      this.results = this.querySelector('[data-results]');
      this.status = this.querySelector('[data-status]');
      if (!this.input || !this.results) return;
      this.sectionId = this.dataset.sectionId || 'predictive-search';
      this.cache = new Map();
      this.activeIndex = -1;

      this.input.addEventListener(
        'input',
        debounce(() => this.onInput(), 280)
      );
      this.input.addEventListener('focus', () => {
        if (this.results.innerHTML.trim() && this.query()) this.open();
      });
      this.addEventListener('keydown', (event) => this.onKeydown(event));
      this.addEventListener('focusout', () => {
        window.requestAnimationFrame(() => {
          if (!this.contains(document.activeElement)) this.close();
        });
      });
      const form = this.querySelector('form');
      if (form) {
        form.addEventListener('submit', (event) => {
          const active = this.options()[this.activeIndex];
          if (!active) return;
          event.preventDefault();
          const link = active.matches('a') ? active : active.querySelector('a');
          if (link) window.location.href = link.href;
        });
      }
    }

    query() {
      return this.input.value.trim();
    }

    options() {
      return Array.from(this.results.querySelectorAll('[role="option"]'));
    }

    async onInput() {
      const term = this.query();
      if (!term) {
        this.results.innerHTML = '';
        this.close();
        return;
      }
      if (this.cache.has(term)) {
        this.render(this.cache.get(term));
        return;
      }
      if (this.abortController) this.abortController.abort();
      this.abortController = new AbortController();
      this.classList.add('is-loading');
      if (this.status) this.status.textContent = theme.strings.loading;
      try {
        const params = new URLSearchParams({
          q: term,
          section_id: this.sectionId,
          'resources[limit]': '6',
          'resources[limit_scope]': 'each',
        });
        const response = await fetch(`${theme.routes.predictive_search_url}?${params}`, {
          signal: this.abortController.signal,
        });
        if (!response.ok) throw new Error(`Predictive search failed: ${response.status}`);
        const doc = parseHTML(await response.text());
        const markup = (doc.querySelector('[data-predictive-search]') || doc.body).innerHTML;
        this.cache.set(term, markup);
        if (term === this.query()) this.render(markup);
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error(error);
          this.close();
        }
      } finally {
        this.classList.remove('is-loading');
      }
    }

    render(markup) {
      this.results.innerHTML = markup;
      this.activeIndex = -1;
      this.open();
      if (this.status) {
        const message = this.results.querySelector('[data-status-message]');
        this.status.textContent = message ? message.textContent.trim() : '';
      }
    }

    open() {
      this.results.hidden = false;
      this.input.setAttribute('aria-expanded', 'true');
    }

    close() {
      this.results.hidden = true;
      this.input.setAttribute('aria-expanded', 'false');
      this.input.removeAttribute('aria-activedescendant');
      this.activeIndex = -1;
    }

    onKeydown(event) {
      const options = this.options();
      if (event.key === 'Escape' && !this.results.hidden) {
        // First Escape collapses the list, the next one bubbles up and closes the dialog.
        event.stopPropagation();
        this.close();
        return;
      }
      if (!options.length || this.results.hidden) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.activeIndex = (this.activeIndex + step + options.length) % options.length;
        options.forEach((option, index) => {
          const selected = index === this.activeIndex;
          option.setAttribute('aria-selected', String(selected));
          option.classList.toggle('is-active', selected);
          if (selected) {
            this.input.setAttribute('aria-activedescendant', option.id);
            option.scrollIntoView({ block: 'nearest' });
          }
        });
      }
    }
  }
  define('predictive-search', PredictiveSearch);

  /* ------------------------------------------------------------------------
     <facets-form data-section-id>: storefront filtering and sorting without a page reload.
     Replaces every [data-facets-region="<name>"] inside the section and pushes the new URL.
     Also handles [data-load-more] pagination links (appends the next page of [data-product-grid]).
     --------------------------------------------------------------------- */
  class FacetsForm extends HTMLElement {
    connectedCallback() {
      this.sectionId = this.dataset.sectionId;
      this.section = document.getElementById(`shopify-section-${this.sectionId}`) || this;

      this.onInput = debounce((event) => {
        const form = event.target.form;
        if (!form || !form.matches('[data-facets-form]')) return;
        // Text and number inputs submit on change (blur / Enter), not on every keystroke.
        if (event.type === 'input' && event.target.matches('input[type="number"], input[type="text"]')) return;
        this.submitForm(form);
      }, 300);
      this.onSubmit = (event) => {
        const form = event.target.closest('form[data-facets-form]');
        if (!form) return;
        event.preventDefault();
        this.submitForm(form);
      };
      this.onClick = (event) => {
        const link = event.target.closest('a[data-facets-link]');
        if (link) {
          event.preventDefault();
          this.load(link.href, true);
          return;
        }
        const more = event.target.closest('a[data-load-more]');
        if (more) {
          event.preventDefault();
          this.loadMore(more);
        }
      };
      this.onPopState = () => this.load(window.location.href, false);

      this.section.addEventListener('change', this.onInput);
      this.section.addEventListener('submit', this.onSubmit);
      this.section.addEventListener('click', this.onClick);
      window.addEventListener('popstate', this.onPopState);
    }

    disconnectedCallback() {
      this.section.removeEventListener('change', this.onInput);
      this.section.removeEventListener('submit', this.onSubmit);
      this.section.removeEventListener('click', this.onClick);
      window.removeEventListener('popstate', this.onPopState);
    }

    submitForm(form) {
      const data = new FormData(form);
      // A sort select may live outside the filter form (linked with the form attribute) and vice versa.
      this.section.querySelectorAll('form[data-facets-form]').forEach((other) => {
        if (other === form) return;
        new FormData(other).forEach((value, key) => {
          if (!data.has(key)) data.append(key, value);
        });
      });
      const params = new URLSearchParams();
      data.forEach((value, key) => {
        if (value === '' || typeof value !== 'string') return;
        params.append(key, value);
      });
      // Drop price bounds that still equal the full range.
      form.querySelectorAll('input[data-range-default]').forEach((input) => {
        if (input.value === input.dataset.rangeDefault) params.delete(input.name);
      });
      const query = params.toString();
      this.load(`${window.location.pathname}${query ? `?${query}` : ''}`, true);
    }

    async load(url, push) {
      const openIds = Array.from(this.section.querySelectorAll('details[open][id]')).map((el) => el.id);
      const focusId = document.activeElement && document.activeElement.id;
      const drawer = this.section.querySelector('modal-dialog[open]');
      this.section.classList.add('is-loading');
      this.section.setAttribute('aria-busy', 'true');
      try {
        const doc = await fetchSection(url, this.sectionId);
        doc.querySelectorAll('[data-facets-region]').forEach((fresh) => {
          const name = fresh.dataset.facetsRegion;
          const current = this.section.querySelector(`[data-facets-region="${name}"]`);
          if (current) current.innerHTML = fresh.innerHTML;
        });
        openIds.forEach((id) => {
          const details = document.getElementById(id);
          if (details) details.setAttribute('open', '');
        });
        if (push) window.history.pushState({}, '', url);
        const refocus = focusId && document.getElementById(focusId);
        if (refocus) refocus.focus({ preventScroll: true });
        const count = this.section.querySelector('[data-results-count]');
        if (count) announce(count.textContent.trim());
        initReveal(this.section);
        if (!drawer && push) {
          const grid = this.section.querySelector('[data-product-grid]');
          if (grid && grid.getBoundingClientRect().top < 0) {
            this.section.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
          }
        }
      } catch (error) {
        console.error(error);
        window.location.href = url;
      } finally {
        this.section.classList.remove('is-loading');
        this.section.removeAttribute('aria-busy');
      }
    }

    async loadMore(link) {
      const grid = this.section.querySelector('[data-product-grid]');
      const wrapper = link.closest('[data-load-more-wrapper]') || link.parentElement;
      if (!grid) {
        window.location.href = link.href;
        return;
      }
      link.classList.add('is-loading');
      link.setAttribute('aria-disabled', 'true');
      try {
        const doc = await fetchSection(link.href, this.sectionId);
        const freshGrid = doc.querySelector('[data-product-grid]');
        const firstNew = freshGrid ? freshGrid.firstElementChild : null;
        if (freshGrid) {
          Array.from(freshGrid.children).forEach((child) => grid.appendChild(child));
        }
        const freshWrapper = doc.querySelector('[data-load-more-wrapper]');
        if (wrapper) wrapper.innerHTML = freshWrapper ? freshWrapper.innerHTML : '';
        initReveal(grid);
        if (firstNew) {
          const focusTarget = firstNew.querySelector('a[href]:not([tabindex="-1"])');
          if (focusTarget) focusTarget.focus({ preventScroll: true });
        }
      } catch (error) {
        console.error(error);
        window.location.href = link.href;
      }
    }
  }
  define('facets-form', FacetsForm);

  /* ------------------------------------------------------------------------
     <product-recommendations data-url>: lazy loads the recommendations section
     --------------------------------------------------------------------- */
  class ProductRecommendations extends HTMLElement {
    connectedCallback() {
      if (!this.dataset.url || this.loaded) return;
      const load = async () => {
        this.loaded = true;
        try {
          const response = await fetch(this.dataset.url);
          const doc = parseHTML(await response.text());
          const fresh = doc.querySelector('product-recommendations');
          if (fresh && fresh.innerHTML.trim()) {
            this.innerHTML = fresh.innerHTML;
            this.classList.add('is-loaded');
            initReveal(this);
          } else {
            this.closest('.shopify-section')?.classList.add('is-empty');
          }
        } catch (error) {
          console.error(error);
        }
      };
      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(
          (entries) => {
            if (!entries[0].isIntersecting) return;
            observer.disconnect();
            load();
          },
          { rootMargin: '0px 0px 400px 0px' }
        );
        observer.observe(this);
      } else {
        load();
      }
    }
  }
  define('product-recommendations', ProductRecommendations);

  /* ------------------------------------------------------------------------
     <share-button>: native share sheet where available, otherwise copies the URL
     --------------------------------------------------------------------- */
  class ShareButton extends HTMLElement {
    connectedCallback() {
      this.button = this.querySelector('button');
      if (!this.button) return;
      this.hidden = false;
      this.button.addEventListener('click', async () => {
        const url = this.dataset.url || window.location.href;
        const title = this.dataset.title || document.title;
        try {
          if (navigator.share) {
            await navigator.share({ url, title });
          } else if (navigator.clipboard) {
            await navigator.clipboard.writeText(url);
            const label = this.querySelector('[data-share-label]');
            if (label) {
              const original = label.textContent;
              label.textContent = theme.strings.linkCopied;
              window.setTimeout(() => (label.textContent = original), 2000);
            }
            announce(theme.strings.linkCopied);
          }
        } catch (error) {
          /* The visitor dismissed the share sheet. */
        }
      });
    }
  }
  define('share-button', ShareButton);

  /* ------------------------------------------------------------------------
     Boot
     --------------------------------------------------------------------- */
  const boot = () => {
    initReveal();
    if (window.Shopify && window.Shopify.designMode) {
      document.documentElement.classList.add('shopify-design-mode');
      document.addEventListener('shopify:section:load', (event) => initReveal(event.target));
      // Keep the cart drawer open while the merchant edits it.
      document.addEventListener('shopify:section:select', (event) => {
        const drawer = event.target.querySelector('cart-drawer');
        if (drawer) drawer.show();
      });
      document.addEventListener('shopify:section:deselect', (event) => {
        const drawer = event.target.querySelector('cart-drawer');
        if (drawer) drawer.hide();
      });
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
