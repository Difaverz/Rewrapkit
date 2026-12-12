import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { EMBED } from '../engine/copy';
import { parsePackage } from '../engine/package';
import type { WrapPackage, WrapPackageCustomer } from '../engine/types';
import { RewardQr } from '../ui/player/Reward';
import { WrapPlayer } from '../ui/player/WrapPlayer';
import playerCss from '../ui/player/player.css?inline';
import shareCss from '../ui/player/share.css?inline';
import { selectCustomer } from './selectCustomer';

const embedCss = `
  :host {
    display: inline-block;
    width: var(--rewrap-width, 360px);
    max-width: 100%;
    vertical-align: top;
    color: #111;
    font: 1rem/1.5 system-ui, sans-serif;
    text-align: left;
  }
  .rewrap-mount, .rewrap-mount *, .rewrap-mount *::before, .rewrap-mount *::after {
    box-sizing: border-box;
  }
  .rewrap-mount {
    width: 100%;
    aspect-ratio: 9 / 16;
  }
  .rewrap-mount .wrap-stage--standalone, .rewrap-mount .story-frame {
    width: 100%;
    height: 100%;
    min-height: 0;
  }
  .rewrap-mount .story-frame {
    border-radius: 12px;
    box-shadow: none;
  }
  :where(.rewrap-mount) button { font: inherit; }
  .rewrap-mount button:focus-visible, .rewrap-mount .story-frame:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -3px;
  }
  .rewrap-error {
    width: 100%;
    padding: .8rem 1rem;
    margin: 0;
    border: 1px solid #d5d5d5;
    border-radius: 8px;
    background: #f7f7f7;
    color: #111;
    overflow-wrap: anywhere;
  }
`;

function usableRewardUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

function EmbeddedStory({ pkg, customer, autoplay, ready }: {
  pkg: WrapPackage;
  customer: WrapPackageCustomer;
  autoplay: boolean;
  ready: () => void;
}) {
  useEffect(ready, [ready]);

  return (
    <WrapPlayer
      stats={customer.stats}
      settings={pkg.settings}
      ctx={{
        year: pkg.year,
        hasAmount: pkg.customers.some(({ stats }) => stats.totalAmount !== null),
        totalCustomers: pkg.totalCustomers,
      }}
      storySlides={customer.slides}
      rewardSlot={<RewardQr code={customer.rewardCode} rewardUrl={usableRewardUrl(customer.rewardUrl)} />}
      autoplay={autoplay}
      keyboardScope="frame"
      muted
    />
  );
}

export class RewrapStory extends HTMLElement {
  static observedAttributes = ['src', 'customer', 'autoplay', 'width'];

  #mount: HTMLDivElement;
  #root: Root | undefined;
  #package: WrapPackage | null = null;
  #resolvedPackage: WrapPackage | null = null;
  #request: AbortController | undefined;
  #currentRender = 0;

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = [playerCss, shareCss, embedCss].join('\n');
    this.#mount = document.createElement('div');
    this.#mount.className = 'rewrap-mount';
    shadow.append(style, this.#mount);
  }

  get package(): WrapPackage | null {
    return this.#package;
  }

  set package(value: WrapPackage | null | undefined) {
    this.#package = value ?? null;
    if (this.isConnected) void this.#load();
  }

  connectedCallback() {
    if (Object.hasOwn(this, 'package')) {
      const earlyValue = this.package;
      Reflect.deleteProperty(this, 'package');
      this.#package = earlyValue ?? null;
    }
    this.#root ??= createRoot(this.#mount);
    this.#applyWidth();
    void this.#load();
  }

  disconnectedCallback() {
    this.#request?.abort();
    this.#currentRender++;
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.#root?.unmount();
      this.#root = undefined;
    });
  }

  attributeChangedCallback(name: string, previous: string | null, current: string | null) {
    if (!this.isConnected || previous === current) return;
    if (name === 'width') this.#applyWidth();
    else if (name === 'src') {
      if (this.#package === null) void this.#load();
    } else {
      this.#renderCustomer();
    }
  }

  #applyWidth() {
    const width = this.getAttribute('width')?.trim() ?? '';
    if (width && CSS.supports('width', width)) this.style.setProperty('--rewrap-width', width);
    else this.style.removeProperty('--rewrap-width');
  }

  async #load() {
    this.#request?.abort();
    this.#request = undefined;
    this.#resolvedPackage = null;
    if (this.#package !== null) {
      this.#resolve(this.#package);
      return;
    }

    const src = this.getAttribute('src')?.trim();
    if (!src) {
      this.#showError(EMBED.missingPackage);
      return;
    }

    this.#currentRender++;
    this.#mount.setAttribute('aria-busy', 'true');
    this.#root?.render(null);
    const request = new AbortController();
    this.#request = request;
    let response: Response;
    try {
      response = await fetch(src, { signal: request.signal });
      if (!response.ok) throw new Error();
    } catch {
      if (!request.signal.aborted) this.#showError(EMBED.fetchFailed);
      return;
    }

    try {
      const input: unknown = await response.json();
      if (!request.signal.aborted) this.#resolve(input);
    } catch {
      if (!request.signal.aborted) this.#showError(EMBED.invalidPackage);
    }
  }

  #resolve(value: unknown) {
    this.#resolvedPackage = parsePackage(value);
    if (this.#resolvedPackage) this.#renderCustomer();
    else this.#showError(EMBED.invalidPackage);
  }

  #renderCustomer() {
    const pkg = this.#resolvedPackage;
    if (!pkg) return;
    const customer = selectCustomer(pkg.customers, this.getAttribute('customer'));
    if (!customer) {
      this.#showError(EMBED.customerNotFound);
      return;
    }

    const renderId = ++this.#currentRender;
    const autoplay = this.hasAttribute('autoplay');
    this.#mount.removeAttribute('aria-busy');
    this.#root?.render(
      <EmbeddedStory
        key={`${pkg.generatedAt}:${customer.key}:${autoplay}`}
        pkg={pkg}
        customer={customer}
        autoplay={autoplay}
        ready={() => {
          if (this.isConnected && this.#currentRender === renderId) {
            this.dispatchEvent(new CustomEvent('rewrap:ready', { detail: { customer }, bubbles: true, composed: true }));
          }
        }}
      />,
    );
  }

  #showError(message: string) {
    const renderId = ++this.#currentRender;
    this.#mount.removeAttribute('aria-busy');
    this.#root?.render(<p className="rewrap-error" role="alert">{message}</p>);
    queueMicrotask(() => {
      if (this.isConnected && this.#currentRender === renderId) {
        this.dispatchEvent(new CustomEvent('rewrap:error', { detail: { message }, bubbles: true, composed: true }));
      }
    });
  }
}
