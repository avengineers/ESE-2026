// Notes-only steps: a `.fragment` inside a `<div hidden>` shows nothing on the slide.
// It only switches the speaker notes to its `data-notes`. Without the speaker view, each such
// step is a click that changes nothing, so a viewer on a phone swipes several times to reach
// the next slide. This script keeps the notes-only steps as fragments only while the speaker
// view is open. The speaker view sends a heartbeat to the deck every second.
(() => {
  const HEARTBEAT_TIMEOUT_MS = 3000;

  // The speaker view shows the current and the upcoming slide in two previews. They load the
  // deck with `?receiver` and take every step from the deck, so they keep all the steps.
  const isPreview = /receiver/i.test(window.location.search);

  let steps = [];
  const fragmentIndices = new Map();
  let withSteps = true;
  let heartbeatTimer;

  // The last visible fragment of the slide that is not a notes-only step.
  function lastVisibleFragment(slide) {
    let last = null;
    slide.querySelectorAll(".fragment.visible").forEach((el) => {
      if (steps.includes(el)) return;
      if (!last || Number(el.dataset.fragmentIndex) >= Number(last.dataset.fragmentIndex)) {
        last = el;
      }
    });
    return last;
  }

  function setWithSteps(on) {
    if (on === withSteps) return;
    withSteps = on;

    const slide = Reveal.getCurrentSlide();
    const anchor = lastVisibleFragment(slide);

    steps.forEach((el) => el.classList.toggle("fragment", on));
    // reveal.js numbers the fragments again on each sync. Give back the original numbers, so
    // that the steps fall into their places again when they come back.
    fragmentIndices.forEach((index, el) => el.setAttribute("data-fragment-index", index));
    Reveal.sync();

    // Stay on the slide and keep what it shows.
    const { h, v } = Reveal.getIndices(slide);
    Reveal.slide(h, v, anchor ? Number(anchor.dataset.fragmentIndex) : -1);
  }

  function onMessage(event) {
    if (typeof event.data !== "string") return;
    try {
      if (event.source.location.origin !== window.location.origin) return;
    } catch {
      return;
    }

    let data;
    try {
      data = JSON.parse(event.data);
    } catch {
      return;
    }
    if (data?.namespace !== "reveal-notes") return;
    if (data.type !== "connected" && data.type !== "heartbeat") return;

    setWithSteps(true);
    clearTimeout(heartbeatTimer);
    heartbeatTimer = setTimeout(() => setWithSteps(false), HEARTBEAT_TIMEOUT_MS);
  }

  Reveal.on("ready", () => {
    // reveal.js sets `hidden` on the slides far from the current one, so skip sections.
    steps = [...document.querySelectorAll(".reveal .slides [hidden]:not(section) .fragment")];
    if (isPreview || steps.length === 0) return;

    new Set(steps.map((el) => el.closest("section"))).forEach((slide) => {
      slide.querySelectorAll(".fragment").forEach((el) => {
        fragmentIndices.set(el, el.getAttribute("data-fragment-index"));
      });
    });

    window.addEventListener("message", onMessage);
    setWithSteps(false);
  });
})();
