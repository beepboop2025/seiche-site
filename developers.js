(function () {
  "use strict";

  var MCP_URL = "https://api.seiche.info/mcp";

  function setCopyLabel(button, label) {
    var original = button.textContent;
    button.textContent = label;
    window.setTimeout(function () { button.textContent = original; }, 1400);
  }

  document.querySelectorAll("[data-copy]").forEach(function (button) {
    button.addEventListener("click", function () {
      navigator.clipboard.writeText(button.getAttribute("data-copy") || "")
        .then(function () { setCopyLabel(button, "Copied"); })
        .catch(function () { setCopyLabel(button, "Select it and copy by hand"); });
    });
  });

  // The service in words: which version answers, the day of its board, how many sources it read.
  function answers(health) {
    var made = new Date(health.generated_at), read = (health.provenance || []).length, faults = (health.faults || []).length;
    var parts = ["The API answers"];
    if (health.version) parts.push("version " + String(health.version).split(" ")[0]);
    if (!isNaN(made)) parts.push("board of " + made.toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric", timeZone: "UTC"}) + ", " + made.toISOString().slice(11, 16) + " UTC");
    if (read) parts.push(read + " sources read, " + (faults ? faults + " with a fault" : "none with a fault"));
    return parts.join(", ");
  }

  // The service in words: which version answers, the day of its board, how many sources it read.
  function answers(health) {
    var made = new Date(health.generated_at), read = (health.provenance || []).length, faults = (health.faults || []).length;
    var parts = ["The API answers"];
    if (health.version) parts.push("version " + String(health.version).split(" ")[0]);
    if (!isNaN(made)) parts.push("board of " + made.toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric", timeZone: "UTC"}) + ", " + made.toISOString().slice(11, 16) + " UTC");
    if (read) parts.push(read + " sources read, " + (faults ? faults + " with a fault" : "none with a fault"));
    return parts.join(", ");
  }

  // Nobody waits for ever: a read that takes longer than this has failed, and the page says so.
  var LONGEST = 45000;
  fetch("https://api.seiche.info/api/health?source=developers", {signal: AbortSignal.timeout(LONGEST)})
    .then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(function (health) {
      document.getElementById("healthDot").classList.add("ok");
      document.getElementById("healthText").textContent = answers(health);
    })
    .catch(function () {
      document.getElementById("healthText").textContent =
        "The API could not be asked from here just now. The addresses below stay the same";
    });

  document.getElementById("runTool").addEventListener("click", function () {
    var button = this;
    var output = document.getElementById("toolResult");
    button.disabled = true;
    output.textContent = "Calling source_rights_status…";
    fetch(MCP_URL, {
      method: "POST",
      signal: AbortSignal.timeout(LONGEST),
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        jsonrpc: "2.0", id: 1, method: "tools/call",
        params: {name: "source_rights_status", arguments: {}}
      })
    })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (message) {
        var result = message.result || {};
        if (result.isError) throw new Error("tool returned an unavailable reading");
        var value = result.structuredContent;
        if (value && typeof value === "object" && !Array.isArray(value)) {
          value = Object.assign({}, value);
          delete value.delivery;
        } else {
          value = value || ((result.content || [])[0] || {}).text || message;
        }
        output.textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2);
        document.getElementById("toolHandoff").hidden = false;
      })
      .catch(function (error) { output.textContent = error.name === "TimeoutError" ? "No answer came within 45 seconds. Press the button to ask again." : "Live call failed: " + error.message; })
      .finally(function () { button.disabled = false; });
  });
}());
