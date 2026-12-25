interface SettleOptions {
  readonly target?: Element | Document;
  readonly description?: string;
  readonly timeout?: number;
}

async function nextRenderingUpdate(): Promise<number> {
  return await new Promise<number>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve(performance.now());
      });
    });
  });
}

// Playwright can run this in the page, so it can use nothing from outside
// itself.
async function settle(options: SettleOptions = {}): Promise<void> {
  const { target, description = "The page", timeout } = options;
  const settling = "data-settling";
  let waitingFor = "layout";
  let moving: Animation[] = [];
  let observer: MutationObserver | undefined;
  let frame = 0;

  function isReady(): boolean {
    return (
      document.readyState !== "loading" &&
      document.querySelector(`[${settling}]`) === null
    );
  }

  function layoutReady(): Promise<void> {
    const check = Promise.withResolvers<void>();
    function inspect(): void {
      if (isReady()) {
        observer?.disconnect();
        document.removeEventListener("readystatechange", inspect);
        check.resolve();
      }
    }
    observer = new MutationObserver(inspect);
    observer.observe(document, {
      attributeFilter: [settling],
      childList: true,
      subtree: true,
    });
    document.addEventListener("readystatechange", inspect, {
      signal: lifetime.signal,
    });
    inspect();
    return check.promise;
  }

  function isProgressing(animation: Animation): boolean {
    return (
      animation.playbackRate !== 0 &&
      animation.playState !== "paused" &&
      (animation.pending || animation.playState === "running")
    );
  }

  function running(): Animation[] {
    let animations = document.getAnimations();
    if (target instanceof Element) {
      animations = target.getAnimations({ subtree: true });
    }
    return animations.filter((animation) => {
      const end = animation.effect?.getComputedTiming().endTime;
      return (
        typeof end === "number" &&
        Number.isFinite(end) &&
        isProgressing(animation)
      );
    });
  }

  function name(animation: Animation): string {
    if (animation instanceof CSSAnimation) {
      return animation.animationName;
    }
    if (animation instanceof CSSTransition) {
      return `transition of ${animation.transitionProperty}`;
    }
    return animation.id || "an unnamed animation";
  }

  const lifetime = new AbortController();

  async function waitForAnimations(): Promise<void> {
    if (moving.length > 0 && !lifetime.signal.aborted) {
      await render();
      moving = moving.filter(isProgressing);
      await waitForAnimations();
    }
  }

  async function render(): Promise<void> {
    if (lifetime.signal.aborted) {
      return;
    }
    await new Promise<void>((resolve) => {
      frame = requestAnimationFrame(() => {
        resolve();
      });
    });
  }

  const quietFrameLimit = 4;
  async function finish(previousQuietFrames: number): Promise<void> {
    if (lifetime.signal.aborted) {
      return;
    }
    let quietFrames = previousQuietFrames;
    if (target === undefined) {
      if (!isReady()) {
        quietFrames = 0;
        waitingFor = "layout";
        await layoutReady();
      }
      waitingFor = "fonts";
      await document.fonts.ready;
    }
    waitingFor = "animations and a rendering update";
    moving = running();
    let quiet = 0;
    if (moving.length > 0) {
      await waitForAnimations();
    } else if (quietFrames === quietFrameLimit) {
      if (
        target === undefined &&
        (!isReady() || document.fonts.status !== "loaded")
      ) {
        await finish(0);
      }
      return;
    } else {
      quiet = quietFrames + 1;
    }
    await render();
    await finish(quiet);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (timeout === undefined) {
      await finish(0);
      return;
    }
    const deadline = Promise.withResolvers<never>();
    timer = setTimeout(() => {
      const names = moving.map(name);
      if (names.length > 0) {
        deadline.reject(
          new Error(`${description} is still animating: ${names.join(", ")}`),
        );
      } else {
        deadline.reject(
          new Error(
            `${description} never settled while waiting for ${waitingFor}`,
          ),
        );
      }
    }, timeout);
    await Promise.race([finish(0), deadline.promise]);
  } finally {
    clearTimeout(timer);
    lifetime.abort();
    observer?.disconnect();
    cancelAnimationFrame(frame);
  }
}

async function waitForCondition(
  name: string,
  isMet: () => boolean | Promise<boolean>,
  limit: number,
  nextSample: () => Promise<unknown> = nextRenderingUpdate,
): Promise<void> {
  if (!Number.isFinite(limit) || limit <= 0) {
    throw new Error("A readiness condition needs a finite positive limit");
  }
  let hasExpired = false;
  const deadline = Promise.withResolvers<never>();
  const timer = setTimeout(() => {
    hasExpired = true;
    deadline.reject(new Error(`${name} never appeared within ${limit} ms`));
  }, limit);
  async function observe(): Promise<void> {
    if (!(hasExpired || (await isMet()))) {
      await nextSample();
      await observe();
    }
  }
  try {
    await Promise.race([observe(), deadline.promise]);
  } finally {
    clearTimeout(timer);
  }
}

export { nextRenderingUpdate, settle, waitForCondition };
