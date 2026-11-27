import express, { Router } from "express";

const API_URL = process.env.API_URL || "http://localhost:3000";

// A workflow is a template: its ID, triggers, and callback. Each `run()`
// creates a run of it, with its own event and step state, so several runs of
// one workflow can run at the same time. A run's steps are known only as it
// reaches them.
class Workflow {
  constructor({ id } = {}) {
    this.id = id;
    // Workflow templates by ID.
    this.workflows = new Map();
    // Runs in progress by run ID. A run gets an ID from the workflow server,
    // so runs that the server didn't record aren't here.
    this.runs = new Map();
    // Runs paused in `wait()`, by event type. Each waiter is
    // { runId, resolve }.
    this.waiters = new Map();
  }

  // Reports to the API server. A failed call logs a warning and returns null,
  // so an unreachable server doesn't stop the workflow.
  async #api(method, path, body) {
    try {
      const res = await fetch(`${API_URL}/api${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      return data;
    } catch (e) {
      console.warn(`${method} ${path} failed: ${e.message}`);
      return null;
    }
  }

  static #serializeError(error) {
    return error ? { message: error.message, stack: error.stack } : null;
  }

  static #failed(run) {
    return run.steps.some(({ status }) => status === "error");
  }

  #saveStep(run, entry) {
    if (!run.id) return;
    const {
      label,
      status,
      returnedValue,
      error,
      startedAt,
      finishedAt,
      waitFor,
    } = entry;
    return this.#api(
      "PUT",
      `/runs/${run.id}/steps/${encodeURIComponent(label)}`,
      {
        status,
        result: status === "finished" ? (returnedValue ?? null) : null,
        error: Workflow.#serializeError(error),
        startedAt: startedAt ?? null,
        finishedAt: finishedAt ?? null,
        waitFor: status === "waiting" ? waitFor : null,
      },
    );
  }

  #get(id) {
    const workflow = this.workflows.get(id);
    if (!workflow) throw new Error(`Unknown workflow: ${id}`);
    return workflow;
  }

  static #status(run) {
    return {
      runId: run.id,
      workflowId: run.workflow.id,
      status: run.status,
      result: run.result,
      error: run.error?.message,
      steps: run.steps.map(
        ({ label, status, error, startedAt, finishedAt }) => ({
          label,
          status,
          error: error?.message,
          startedAt,
          finishedAt,
        }),
      ),
    };
  }

  // `status` is what the step shows while `callback` runs. A waiting step
  // also saves `waitFor`, the event it waits for.
  async #step(
    run,
    label,
    callback,
    { status = "running", waitFor = null } = {},
  ) {
    let entry = run.steps.find((s) => s.label === label);

    // A step that finished before a retry, or earlier in this run under the
    // same label, returns its saved value without running again.
    if (entry?.status === "finished") return entry.returnedValue;
    if (!entry) {
      entry = { label };
      run.steps.push(entry);
    }

    // A previous step failed, so record this one without running it.
    if (Workflow.#failed(run)) {
      Object.assign(entry, {
        status: "skipped",
        startedAt: undefined,
        finishedAt: undefined,
      });
      await this.#saveStep(run, entry);
      return;
    }

    Object.assign(entry, {
      status,
      startedAt: Date.now(),
      finishedAt: undefined,
      error: null,
      waitFor,
    });
    await this.#saveStep(run, entry);

    try {
      const result = await callback();
      Object.assign(entry, {
        status: "finished",
        finishedAt: Date.now(),
        returnedValue: result,
      });
      await this.#saveStep(run, entry);
      return result;
    } catch (e) {
      Object.assign(entry, {
        status: "error",
        finishedAt: Date.now(),
        error: e,
        returnedValue: null,
      });
      await this.#saveStep(run, entry);
    }
  }

  // Returns the IDs of the workflows whose trigger matches the event's type.
  match({ event }) {
    return [...this.workflows.values()]
      .filter(({ triggers }) => triggers.event?.type === event.type)
      .map(({ id }) => id);
  }

  // Resolves with the next event of `type` that the app receives for the
  // run.
  #waitForEvent(run, type) {
    if (typeof type !== "string" || !type) {
      throw new Error("wait() needs a type, and it must be a string");
    }
    return new Promise((resolve) => {
      if (!this.waiters.has(type)) this.waiters.set(type, new Set());
      this.waiters.get(type).add({ runId: run.id, resolve });
    });
  }

  // Resumes the runs waiting for the event's type, or only the run `runId`
  // if given, and returns how many.
  #resume(event, { runId } = {}) {
    const waiting = this.waiters.get(event.type);
    if (!waiting) return 0;
    let resumed = 0;
    for (const waiter of waiting) {
      if (runId !== undefined && waiter.runId !== runId) continue;
      waiting.delete(waiter);
      waiter.resolve(event);
      resumed += 1;
    }
    if (!waiting.size) this.waiters.delete(event.type);
    return resumed;
  }

  // Resumes every run waiting for the event's type, and starts a run of every
  // workflow whose trigger matches it.
  async send({ event }) {
    this.#resume(event);
    return Promise.all(
      this.match({ event }).map((id) => this.run({ id, event })),
    );
  }

  // Registers every workflow with the workflow server, along with the URL
  // where `serve()` is mounted, so the server can start them.
  async #register(url) {
    await Promise.all(
      [...this.workflows.values()].map(({ id, triggers }) =>
        this.#api("PUT", `/workflows/${encodeURIComponent(id)}`, {
          appId: this.id,
          triggers,
          url,
        }),
      ),
    );
  }

  // Returns a router to mount in the app, for example
  // `app.use("/api/workflow", workflow.serve())`. The app doesn't need to
  // know its own URL: the workflow server calls PUT to sync, and the router
  // registers the URL that request reached.
  //
  // - PUT /: registers every workflow with this router's URL.
  // - POST / { type, data, workflowId? }: starts a run of each workflow that
  //   the event triggers, or only of `workflowId` if given. Without
  //   `workflowId`, also resumes the runs waiting for the event's type.
  //   Responds 202 with the workflow IDs and the number of resumed runs
  //   before the runs finish.
  // - POST /runs/:runId/events { type, data }: resumes the run if it's
  //   waiting for the event's type. Responds 202, or 409 if it isn't.
  // - POST /runs/:runId/retry { workflowId, event, steps }: resumes a failed
  //   run. `steps` lists the run's steps with their status and result; the
  //   finished ones return their result instead of running again. Responds
  //   202 before the run finishes.
  //
  // When the request URL isn't the one the workflow server should call, for
  // example behind a proxy or in containers, override its parts:
  // - `serveHost` or WORKFLOW_SERVE_HOST: protocol and host, such as
  //   "https://myapp.com". Replaces the request's protocol and Host header.
  // - `servePath` or WORKFLOW_SERVE_PATH: path, such as "/api/workflow".
  //   Replaces the path the router is mounted at.
  // An option takes precedence over its environment variable.
  serve({
    serveHost = process.env.WORKFLOW_SERVE_HOST,
    servePath = process.env.WORKFLOW_SERVE_PATH,
  } = {}) {
    const router = Router();
    router.use(express.json());

    // Logs a run that the router started in the background.
    const report = (promise) =>
      promise
        .then((statuses) => console.dir(statuses, { depth: null }))
        .catch((error) => console.error(error));

    router.put("/", async (req, res) => {
      const host = serveHost || `${req.protocol}://${req.get("host")}`;
      const path = servePath || req.baseUrl;
      const url = `${host.replace(/\/+$/, "")}${path}`;
      await this.#register(url);
      res.json({ url, workflows: [...this.workflows.keys()] });
    });

    router.post("/", (req, res) => {
      const { type, data = null, workflowId } = req.body ?? {};
      if (typeof type !== "string" || !type) {
        return res
          .status(400)
          .json({ error: "type is required and must be a string" });
      }
      const event = { type, data };
      const ids = this.match({ event }).filter(
        (id) => workflowId === undefined || id === workflowId,
      );
      if (workflowId !== undefined && !ids.length) {
        return res.status(404).json({
          error: `No workflow ${workflowId} is triggered by ${type}`,
        });
      }

      // An event sent to one workflow, like the web app's start control,
      // only starts that workflow.
      const resumed = workflowId === undefined ? this.#resume(event) : 0;
      report(Promise.all(ids.map((id) => this.run({ id, event }))));
      res.status(202).json({ event, workflows: ids, resumed });
    });

    router.post("/runs/:runId/events", (req, res) => {
      const { runId } = req.params;
      const { type, data = null } = req.body ?? {};
      if (typeof type !== "string" || !type) {
        return res
          .status(400)
          .json({ error: "type is required and must be a string" });
      }
      if (!this.#resume({ type, data }, { runId })) {
        return res
          .status(409)
          .json({ error: `The run isn't waiting for ${type}.` });
      }
      res.status(202).json({ runId });
    });

    router.post("/runs/:runId/retry", (req, res) => {
      const { runId } = req.params;
      const { workflowId, event = null, steps = [] } = req.body ?? {};
      if (!this.workflows.has(workflowId)) {
        return res
          .status(404)
          .json({ error: `Unknown workflow: ${workflowId}` });
      }
      if (this.runs.has(runId)) {
        return res.status(409).json({ error: "The run is already running." });
      }

      report(this.retry({ runId, workflowId, event, steps }));
      res.status(202).json({ runId });
    });

    return router;
  }

  // Registers the workflow template. The callback doesn't run until `run()`.
  create({ id, triggers = {} }, callback) {
    this.workflows.set(id, { id, callback, triggers });
  }

  // Starts a new run of the workflow and returns its status when it ends.
  async run({ id, event = null }) {
    const workflow = this.#get(id);
    const created = await this.#api(
      "POST",
      `/workflows/${encodeURIComponent(id)}/runs`,
      { event },
    );
    return this.#execute({ id: created?.id, workflow, event, steps: [] });
  }

  // Resumes a failed run under the same run ID. Finished steps from `steps`
  // return their saved result; the step that failed and the steps after it
  // run again. Returns the run's status when it ends.
  async retry({ runId, workflowId, event = null, steps = [] }) {
    const run = {
      id: runId,
      workflow: this.#get(workflowId),
      event,
      steps: steps
        .filter(({ status }) => status === "finished")
        .map(({ label, result }) => ({
          label,
          status: "finished",
          returnedValue: result,
        })),
    };
    if (this.runs.has(runId)) throw new Error(`Run ${runId} is running`);
    // Set before the first await, so a second retry of this run is refused.
    this.runs.set(runId, run);
    await this.#api("PATCH", `/runs/${runId}`, {
      status: "running",
      result: null,
      error: null,
      finishedAt: null,
    });
    return this.#execute(run);
  }

  async #execute(run) {
    Object.assign(run, { status: "running", result: null, error: null });
    if (run.id) this.runs.set(run.id, run);

    try {
      const result = await run.workflow.callback({
        event: run.event,
        step: (label, callback) => this.#step(run, label, callback),
        // Pauses the run until the app receives an event of `type`, and
        // resolves with that event. Like a step, a retry returns the saved
        // event instead of waiting again. `action` labels the web app's
        // button that sends the event.
        wait: (label, { type, action = null, data } = {}) =>
          this.#step(run, label, () => this.#waitForEvent(run, type), {
            status: "waiting",
            waitFor: { type, action, data },
          }),
      });
      run.status = Workflow.#failed(run) ? "error" : "finished";
      if (run.status === "finished") run.result = result ?? null;
    } catch (e) {
      run.status = "error";
      run.error = e;
    }

    if (run.id) {
      await this.#api("PATCH", `/runs/${run.id}`, {
        status: run.status,
        result: run.result,
        error: Workflow.#serializeError(run.error),
        finishedAt: Date.now(),
      });
      this.runs.delete(run.id);
    }

    return Workflow.#status(run);
  }
}

export default Workflow;
