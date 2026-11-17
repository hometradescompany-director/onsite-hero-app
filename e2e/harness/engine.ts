/**
 * Browser engine seam.
 *
 * The harness talks to a browser only through these interfaces. Locators and
 * assertions are written against `PageDriver.evaluate(expression)` plus real
 * input (mouse/keyboard), so a second engine — e.g. WebdriverIO — only has to
 * implement this file's contract. Puppeteer is the sole implementation today.
 */

export interface Viewport {
  width: number;
  height: number;
}

export interface RouteFulfilment {
  status?: number;
  contentType?: string;
  body?: string;
  headers?: Record<string, string>;
}

export interface InterceptedRequest {
  url(): string;
  method(): string;
  fulfill(response: RouteFulfilment): Promise<void>;
  continue(): Promise<void>;
}

export type RouteHandler = (route: InterceptedRequest) => Promise<void> | void;

export interface NavigationResult {
  status(): number;
  url(): string;
  /** HTTP statuses of every hop that redirected to the final response, in order. */
  redirectStatuses(): number[];
}

export interface KeyboardDriver {
  /** Accepts chords such as `Control+k`. */
  press(key: string): Promise<void>;
  type(text: string): Promise<void>;
}

export interface MouseDriver {
  move(x: number, y: number, options?: { steps?: number }): Promise<void>;
  down(): Promise<void>;
  up(): Promise<void>;
  click(x: number, y: number): Promise<void>;
  wheel(deltaX: number, deltaY: number): Promise<void>;
}

export interface ProtocolSession {
  send(method: string, params?: Record<string, unknown>): Promise<unknown>;
}

export interface PageDriver {
  goto(url: string, waitUntil: "load" | "domcontentloaded" | "networkidle"): Promise<NavigationResult | null>;
  reload(): Promise<void>;
  url(): string;
  title(): Promise<string>;
  /** Evaluate a self-contained JavaScript expression; the result must be JSON-serialisable. */
  evaluate<T>(expression: string): Promise<T>;
  addInitScript(source: string): Promise<void>;
  route(urlPattern: RegExp, handler: RouteHandler): Promise<void>;
  setViewport(viewport: Viewport): Promise<void>;
  viewport(): Viewport;
  waitForNetworkIdle(timeoutMs: number): Promise<void>;
  screenshot(path: string): Promise<void>;
  html(): Promise<string>;
  /** Raw Chrome DevTools Protocol session (Chromium engines only). */
  protocol(): Promise<ProtocolSession>;
  keyboard: KeyboardDriver;
  mouse: MouseDriver;
  close(): Promise<void>;
}

export interface BrowserSession {
  newPage(viewport: Viewport): Promise<PageDriver>;
  close(): Promise<void>;
}

export interface BrowserEngine {
  readonly name: string;
  launch(): Promise<BrowserSession>;
}
