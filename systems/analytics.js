// Public Website ID from Umami Cloud. Leave empty until the dashboard is ready.
const websiteId = "94972553-8e52-4798-b133-e5569e19220e";
const productionOrigin = "https://olkaol.github.io";
const gamePath = "/happy-new-year/";
const storagePrefix = "uks.floor.analytics.";
const milestones = {
  quest_1_completed: (save) => save?.quest01?.quest1Complete === true,
  quest_2_completed: (save) => save?.quest02?.quest2Complete === true,
  game_completed: (save) => save?.quest03?.finaleSeen === true,
};

export function startAnalytics(initialSave) {
  if (
    !websiteId ||
    location.origin !== productionOrigin ||
    ![gamePath, gamePath.slice(0, -1), gamePath + "index.html"].includes(location.pathname) ||
    new URLSearchParams(location.search).has("dev")
  ) return () => {};

  const completed = new Set(
    Object.keys(milestones).filter((event) => milestones[event](initialSave)),
  );
  const script = document.createElement("script");
  script.id = "game-analytics-script";
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = "https://cloud.umami.is/script.js";
  script.dataset.websiteId = websiteId;
  script.dataset.autoTrack = "false";
  script.dataset.doNotTrack = "true";
  const tracker = new Promise((resolve) => {
    script.addEventListener("load", () => resolve(window.umami), { once: true });
    script.addEventListener("error", () => resolve(null), { once: true });
  });

  function send(event) {
    // All analytics runs off the save path, including storage and a possible SDK failure.
    void tracker.then((umami) => {
      if (typeof umami?.track !== "function") return;
      if (event) {
        try {
          const key = storagePrefix + event;
          if (localStorage.getItem(key)) return;
          localStorage.setItem(key, "1");
        } catch {
          // The in-memory set still deduplicates until the page closes.
        }
      }
      return umami.track((payload) => ({
        ...payload,
        url: gamePath,
        referrer: "",
        ...(event ? { name: event } : {}),
      }));
    }).catch(() => {});
  }

  send();
  document.head.append(script);

  return (savedProgress) => {
    for (const [event, reached] of Object.entries(milestones)) {
      if (!completed.has(event) && reached(savedProgress)) {
        completed.add(event);
        send(event);
      }
    }
  };
}
