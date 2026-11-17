import puppeteer, {
  type Browser,
  type BrowserContext,
  type HTTPRequest,
  type KeyInput,
  type Page,
} from "puppeteer";
import type {
  BrowserEngine,
  BrowserSession,
  InterceptedRequest,
  NavigationResult,
  PageDriver,
  RouteHandler,
  Viewport,
} from "./engine";

const MODIFIERS = new Set(["Control", "Shift", "Alt", "Meta"]);

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
};

class PuppeteerPage implements PageDriver {
  private routes: Array<{ pattern: RegExp; handler: RouteHandler }> = [];
  private interceptionOn = false;
  private currentViewport: Viewport;

  constructor(
    private readonly page: Page,
    private readonly context: BrowserContext,
    viewport: Viewport,
  ) {
    this.currentViewport = viewport;
  }

  keyboard = {
    press: async (chord: string) => {
      const parts = chord.split("+").filter(Boolean);
      const key = parts.pop() as KeyInput;
      const held = parts.filter((p) => MODIFIERS.has(p)) as KeyInput[];
      for (const m of held) await this.page.keyboard.down(m);
      await this.page.keyboard.press(key);
      for (const m of held.reverse()) await this.page.keyboard.up(m);
    },
    type: async (text: string) => {
      await this.page.keyboard.type(text);
    },
  };

  mouse = {
    move: (x: number, y: number, options?: { steps?: number }) =>
      this.page.mouse.move(x, y, { steps: options?.steps ?? 1 }),
    down: () => this.page.mouse.down(),
    up: () => this.page.mouse.up(),
    click: (x: number, y: number) => this.page.mouse.click(x, y),
    wheel: (deltaX: number, deltaY: number) => this.page.mouse.wheel({ deltaX, deltaY }),
  };

  async goto(url: string, waitUntil: "load" | "domcontentloaded" | "networkidle") {
    const response = await this.page.goto(url, {
      waitUntil: waitUntil === "networkidle" ? "networkidle0" : waitUntil,
    });
    if (!response) return null;
    const chain = response.request().redirectChain();
    const result: NavigationResult = {
      status: () => response.status(),
      url: () => response.url(),
      redirectStatuses: () =>
        chain.map((r) => r.response()?.status()).filter((s): s is number => typeof s === "number"),
    };
    return result;
  }

  async reload() {
    await this.page.reload({ waitUntil: "domcontentloaded" });
  }

  url() {
    return this.page.url();
  }

  title() {
    return this.page.title();
  }

  async evaluate<T>(expression: string): Promise<T> {
    return (await this.page.evaluate(expression)) as T;
  }

  async addInitScript(source: string) {
    await this.page.evaluateOnNewDocument(source);
  }

  async route(pattern: RegExp, handler: RouteHandler) {
    this.routes.push({ pattern, handler });
    if (this.interceptionOn) return;
    this.interceptionOn = true;
    await this.page.setRequestInterception(true);
    this.page.on("request", (request: HTTPRequest) => {
      void this.dispatch(request);
    });
  }

  private async dispatch(request: HTTPRequest) {
    if (request.isInterceptResolutionHandled()) return;
    const url = request.url();
    // Most recently registered route wins, as in the suite's original semantics.
    const match = [...this.routes].reverse().find((r) => r.pattern.test(url));
    if (!match) {
      await request.continue().catch(() => {});
      return;
    }
    if (request.method() === "OPTIONS") {
      await request.respond({ status: 204, headers: CORS_HEADERS, body: "" }).catch(() => {});
      return;
    }
    const intercepted: InterceptedRequest = {
      url: () => url,
      method: () => request.method(),
      fulfill: async (r) => {
        await request
          .respond({
            status: r.status ?? 200,
            contentType: r.contentType,
            headers: { ...CORS_HEADERS, ...(r.headers ?? {}) },
            body: r.body ?? "",
          })
          .catch(() => {});
      },
      continue: async () => {
        await request.continue().catch(() => {});
      },
    };
    await match.handler(intercepted);
  }

  async setViewport(viewport: Viewport) {
    this.currentViewport = viewport;
    await this.page.setViewport(viewport);
  }

  viewport() {
    return this.currentViewport;
  }

  async waitForNetworkIdle(timeoutMs: number) {
    await this.page.waitForNetworkIdle({ idleTime: 500, timeout: timeoutMs });
  }

  async screenshot(path: string) {
    await this.page.screenshot({ path: path as `${string}.png` });
  }

  html() {
    return this.page.content();
  }

  async protocol() {
    const session = await this.page.createCDPSession();
    return {
      send: (method: string, params?: Record<string, unknown>) =>
        // CDP method names are typed as a union; the harness forwards verbatim.
        session.send(method as never, params as never) as Promise<unknown>,
    };
  }

  async close() {
    await this.context.close().catch(() => {});
  }
}

class PuppeteerSession implements BrowserSession {
  constructor(private readonly browser: Browser) {}

  async newPage(viewport: Viewport): Promise<PageDriver> {
    // A fresh incognito context per test: no storage or cookies leak between tests.
    const context = await this.browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport(viewport);
    page.setDefaultNavigationTimeout(30_000);
    return new PuppeteerPage(page, context, viewport);
  }

  async close() {
    await this.browser.close().catch(() => {});
  }
}

export const puppeteerEngine: BrowserEngine = {
  name: "puppeteer-chromium",
  async launch() {
    const browser = await puppeteer.launch({
      // chrome-headless-shell: installed by `bun run e2e:install-browser`.
      headless: "shell",
      executablePath: process.env["PUPPETEER_EXECUTABLE_PATH"] || undefined,
      // GitHub's Ubuntu images restrict unprivileged user namespaces, which
      // Chromium's sandbox needs; the sandbox adds nothing for a local test app.
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
    return new PuppeteerSession(browser);
  },
};
