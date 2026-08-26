/* Shortlist - M0 shell.
   No backend yet: this only proves the PWA installs, updates and runs offline.
   M1 replaces the body of this file with the real app. */
(function () {
  "use strict";

  var pip = document.getElementById("pip");
  var status = document.getElementById("status");

  function say(text, state) {
    status.textContent = text;
    pip.className = "pip" + (state ? " " + state : "");
  }

  if (!("serviceWorker" in navigator)) {
    say("Ready (no offline support in this browser)", "warn");
    return;
  }

  // updateViaCache:"none" stops the browser serving sw.js itself out of its
  // 10-minute HTTP cache, which would otherwise hide new deploys from an
  // already-installed app.
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
    say(navigator.onLine ? "Ready - installed and up to date" : "Ready - offline", "ok");

    reg.addEventListener("updatefound", function () {
      var sw = reg.installing;
      if (!sw) return;
      sw.addEventListener("statechange", function () {
        if (sw.state === "installed" && navigator.serviceWorker.controller) {
          say("Update ready - reopening", "warn");
        }
      });
    });

    // A home-screen app is usually resumed, not launched, so a check on load
    // alone would miss deploys for days. Re-check whenever it comes forward.
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") reg.update();
    });
  }).catch(function (err) {
    // Never fail silently: a check that only reports good news can't tell
    // "working" from "my check is broken".
    say("Service worker failed: " + (err && err.message ? err.message : err), "warn");
  });

  var refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener("online", function () { say("Ready - back online", "ok"); });
  window.addEventListener("offline", function () { say("Offline - showing cached copy", "warn"); });
})();
