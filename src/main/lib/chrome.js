import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * A connection to a Chrome browser over the Chrome DevTools Protocol.
 *
 * Commands go out with `send`; protocol events come back as `EventEmitter`
 * events named after the CDP method (for example, `Target.targetCreated`).
 * Every event listener receives `(params, sessionId)`.
 */
class CDPConnection extends EventEmitter {
  /**
   * @param {WebSocket} socket An open WebSocket to the browser endpoint.
   */
  constructor(socket) {
    super();
    this.socket = socket;
    this.nextId = 1;
    /** @type {Map<number, { resolve: Function, reject: Function, method: string }>} */
    this.pending = new Map();

    socket.addEventListener("message", (event) => this.#onMessage(event.data));
    socket.addEventListener("close", () => this.#onClose());
  }

  /**
   * Opens a WebSocket to a DevTools endpoint and wraps it in a connection.
   *
   * @param {string} webSocketDebuggerUrl The browser's `ws://` endpoint.
   * @returns {Promise<CDPConnection>}
   */
  static connect(webSocketDebuggerUrl) {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(webSocketDebuggerUrl);
      socket.addEventListener(
        "open",
        () => resolve(new CDPConnection(socket)),
        {
          once: true,
        },
      );
      socket.addEventListener(
        "error",
        (event) =>
          reject(
            new Error(`Failed to connect to ${webSocketDebuggerUrl}`, {
              cause: event.error,
            }),
          ),
        { once: true },
      );
    });
  }

  /**
   * Sends a CDP command and resolves with its result.
   *
   * @param {string} method The CDP method, for example `Page.navigate`.
   * @param {object} [params] The command parameters.
   * @param {string} [sessionId] The target session to send the command to.
   *   Leave it out to address the browser itself.
   * @returns {Promise<any>}
   */
  send(method, params = {}, sessionId) {
    if (this.socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(
        new Error(`Cannot send ${method}: connection is closed.`),
      );
    }

    const id = this.nextId++;
    const message = { id, method, params };
    if (sessionId) message.sessionId = sessionId;

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.socket.send(JSON.stringify(message));
    });
  }

  /**
   * Closes the WebSocket. Pending commands reject.
   */
  close() {
    this.socket.close();
  }

  #onMessage(data) {
    const message = JSON.parse(data);

    if (message.id === undefined) {
      this.emit(message.method, message.params, message.sessionId);
      return;
    }

    const callback = this.pending.get(message.id);
    if (!callback) return;
    this.pending.delete(message.id);

    if (message.error) {
      callback.reject(
        new Error(`${callback.method} failed: ${message.error.message}`),
      );
    } else {
      callback.resolve(message.result);
    }
  }

  #onClose() {
    for (const { reject, method } of this.pending.values()) {
      reject(new Error(`${method} failed: connection closed.`));
    }
    this.pending.clear();
    this.emit("disconnected");
  }
}

/**
 * Connects to a Chrome instance that already runs with
 * `--remote-debugging-port`.
 *
 * @param {string} [host="http://127.0.0.1:9222"] The debugging HTTP address.
 * @returns {Promise<CDPConnection>}
 */
async function connectToChrome(host = "http://127.0.0.1:9222") {
  const response = await fetch(`${host}/json/version`);
  if (!response.ok) {
    throw new Error(`Chrome at ${host} answered ${response.status}.`);
  }
  const { webSocketDebuggerUrl } = await response.json();
  return CDPConnection.connect(webSocketDebuggerUrl);
}

/**
 * The Chromium browsers `connectToRunningBrowser` can attach to, with their
 * user data directories on macOS.
 */
const BROWSERS = {
  chrome: {
    name: "Chrome",
    inspectUrl: "chrome://inspect/#remote-debugging",
    userDataDir: path.join(
      os.homedir(),
      "Library/Application Support/Google/Chrome",
    ),
  },
  brave: {
    name: "Brave",
    inspectUrl: "brave://inspect/#remote-debugging",
    userDataDir: path.join(
      os.homedir(),
      "Library/Application Support/BraveSoftware/Brave-Browser",
    ),
  },
};

/**
 * Connects to the browser window you already have open, with your own
 * profile.
 *
 * Chrome and Brave don't accept `--remote-debugging-port` for the default
 * profile, so turn on remote debugging inside the running browser instead:
 * open `chrome://inspect/#remote-debugging` (or `brave://…` in Brave) and
 * allow it. The browser then writes the DevTools address to
 * `DevToolsActivePort` in its user data directory and asks you to approve
 * each new connection.
 *
 * @param {keyof typeof BROWSERS} [browser="chrome"] Which browser to attach to.
 * @param {string} [userDataDir] The browser's user data directory. Defaults
 *   to the one of your installed browser.
 * @returns {Promise<CDPConnection>}
 * @throws An error with `code` "BROWSER_NOT_DEBUGGABLE" (with `browserName`
 *   and `inspectUrl`) when the browser doesn't allow remote debugging, or
 *   "BROWSER_CONNECT_FAILED" (with `browserName` and `port`) when it doesn't
 *   accept the connection.
 */
async function connectToRunningBrowser(browser = "chrome", userDataDir) {
  const preset = BROWSERS[browser];
  if (!preset) {
    throw new Error(
      `Unknown browser "${browser}". Use one of: ${Object.keys(BROWSERS).join(", ")}.`,
    );
  }
  const { name, inspectUrl } = preset;

  let activePort;
  try {
    activePort = await fs.readFile(
      path.join(userDataDir ?? preset.userDataDir, "DevToolsActivePort"),
      "utf8",
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    throw Object.assign(
      new Error(
        `${name} isn't open or doesn't allow remote debugging. Open ${name}, go to ${inspectUrl}, and allow remote debugging.`,
      ),
      { code: "BROWSER_NOT_DEBUGGABLE", browserName: name, inspectUrl },
    );
  }

  // The file holds the port on the first line and the browser path on the
  // second. The browser leaves it behind on exit, so a refused connection
  // means the browser is closed.
  const [port, browserPath] = activePort.trim().split("\n");
  try {
    return await CDPConnection.connect(`ws://127.0.0.1:${port}${browserPath}`);
  } catch (error) {
    throw Object.assign(
      new Error(
        `Couldn't connect to ${name} on port ${port}. Make sure ${name} is open and you approved the connection.`,
        { cause: error },
      ),
      { code: "BROWSER_CONNECT_FAILED", browserName: name, port },
    );
  }
}

/**
 * Connects to the Chrome window you already have open. See
 * `connectToRunningBrowser`.
 *
 * @param {string} [userDataDir] Chrome's user data directory.
 * @returns {Promise<CDPConnection>}
 */
function connectToRunningChrome(userDataDir) {
  return connectToRunningBrowser("chrome", userDataDir);
}

/**
 * Connects to the Brave window you already have open. See
 * `connectToRunningBrowser`.
 *
 * @param {string} [userDataDir] Brave's user data directory.
 * @returns {Promise<CDPConnection>}
 */
function connectToRunningBrave(userDataDir) {
  return connectToRunningBrowser("brave", userDataDir);
}

export {
  CDPConnection,
  connectToChrome,
  connectToRunningBrowser,
  connectToRunningChrome,
  connectToRunningBrave,
};
