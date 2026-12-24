const types = ["Teacher", "Online", "Course"];
const labels = {
  Teacher: ["Instructor's key strengths", "One area of teaching to improve", "Interested in another course with this instructor?"],
  Online: ["Comments about instructor"],
  Course: ["What worked best?", "Specific improvements?", "Prefer the same teacher next semester?"]
};
// These are optional, editable examples. Choose only feedback that reflects your experience.
const presets = {
  Teacher: {
    "Clear teaching": ["Explains concepts clearly.", "Include more practice questions.", "Yes, I would be interested."],
    "Practical examples": ["Uses helpful examples.", "Add more hands-on exercises.", "Yes, I would be interested."],
    "More support needed": ["The instructor is approachable.", "Explain difficult topics more slowly.", "I would consider it with more support."]
  },
  Online: {
    "Clear online lessons": ["The instructor explained the online lessons clearly."],
    "More interaction": ["More interactive sessions would help me stay engaged."],
    "More resources": ["Additional examples and resources would help."]
  },
  Course: {
    "Clear course structure": ["The course was well organized.", "Add more practice exercises.", "Yes, I would prefer the same teacher."],
    "Useful examples": ["The practical examples helped me learn.", "Include more worked examples.", "Yes, I would prefer the same teacher."],
    "More support needed": ["The course materials were useful.", "Allow more time for difficult topics.", "I would consider it with more support."]
  }
};
const byId = id => document.getElementById(id);
const status = message => { byId("status").textContent = message || ""; };
const controls = {};
let namesByType = {};
let running = false;

function makeForms() {
  for (const type of types) {
    const group = document.createElement("div");
    group.style.cssText = "border-top:1px solid #d5dce5;padding:8px 0";
    const label = document.createElement("label");
    label.className = "inline";
    const enabled = document.createElement("input");
    enabled.type = "checkbox";
    enabled.checked = true;
    label.append(enabled, document.createTextNode(type));
    const body = document.createElement("div");
    const preset = document.createElement("select");
    preset.setAttribute("aria-label", type + " feedback examples");
    preset.add(new Option("Choose an example…", ""));
    for (const name of Object.keys(presets[type])) preset.add(new Option(name, name));
    body.append(preset);
    const fields = labels[type].map(text => {
      const fieldLabel = document.createElement("label");
      fieldLabel.textContent = text;
      const field = document.createElement("textarea");
      field.rows = 2;
      field.maxLength = 100;
      fieldLabel.append(field);
      body.append(fieldLabel);
      return field;
    });
    preset.addEventListener("change", () => {
      if (presets[type][preset.value]) fields.forEach((field, i) => { field.value = presets[type][preset.value][i]; });
      save();
    });
    enabled.addEventListener("change", () => { body.hidden = !enabled.checked; save(); });
    group.append(label, body);
    byId("feedback").append(group);
    controls[type] = { enabled, fields, body };
  }
}

function addException(entry = {}) {
  const row = document.createElement("div");
  row.className = "exception";
  const type = document.createElement("select");
  types.forEach(t => type.add(new Option(t, t)));
  type.value = entry.type || "Course";
  const name = document.createElement("input");
  name.type = "text";
  name.placeholder = "Exact dropdown name";
  name.setAttribute("list", "names");
  name.value = entry.name || "";
  const grade = document.createElement("select");
  ["A", "B", "C", "D"].forEach((g, i) => grade.add(new Option(g, String(i + 1))));
  grade.value = entry.grade || "2";
  const feedback = document.createElement("textarea");
  feedback.rows = 3;
  feedback.placeholder = "Optional replacement feedback, one line per question";
  feedback.value = entry.feedback || "";
  const skipLabel = document.createElement("label");
  const skip = document.createElement("input");
  skip.type = "checkbox";
  skip.checked = !!entry.skip;
  skipLabel.append(skip, document.createTextNode(" Skip this item"));
  const remove = document.createElement("button");
  remove.textContent = "Remove";
  remove.addEventListener("click", () => { row.remove(); save(); });
  row.append(type, name, grade, feedback, skipLabel, remove);
  byId("exceptions").append(row);
}

function readSettings() {
  const feedback = {};
  const enabled = [];
  for (const type of types) {
    feedback[type] = controls[type].fields.map(f => f.value.trim()).join("\n");
    if (controls[type].enabled.checked) enabled.push(type);
  }
  const exceptions = Array.from(byId("exceptions").children).map(row => {
    const [type, name, grade, text] = row.querySelectorAll("select, input, textarea");
    return { type: type.value, name: name.value.trim(), grade: grade.value, feedback: text.value.trim(),
      skip: row.querySelector('input[type="checkbox"]').checked };
  }).filter(entry => entry.name);
  return { grade: byId("grade").value, feedback, enabled, exceptions, auto: byId("auto").checked };
}
function save() { return chrome.storage.local.set({ settings: readSettings() }); }

function displayRun(run) {
  running = !!(run && run.active);
  byId("start").textContent = running ? "Stop" : byId("auto").checked ? "Start batch submission" : "Fill for review";
  if (run && run.message) status(run.message);
  else if (running) status("Working on " + run.types[run.index] + "…");
}

async function start() {
  if (running) {
    const { run } = await chrome.storage.local.get("run");
    if (run) await chrome.storage.local.set({ run: { ...run, active: false, message: "Stopped." } });
    return;
  }
  try {
    const settings = readSettings();
    if (!settings.enabled.length) throw new Error("Select at least one form.");
    for (const type of settings.enabled) DashQEC.feedbackLines(type, settings.feedback[type], "");
    for (const entry of settings.exceptions) {
      if (!entry.skip && entry.feedback) DashQEC.feedbackLines(entry.type, entry.feedback, entry.name);
    }
    const tab = byId("targetSection").hidden
      ? (await chrome.tabs.query({ active: true, currentWindow: true }))[0]
      : await chrome.tabs.get(Number(byId("targetTab").value));
    const url = new URL(tab.url || "about:blank");
    if (url.origin !== "https://portals.au.edu.pk" || !url.pathname.toLowerCase().startsWith("/qec/") ||
      url.pathname.toLowerCase().endsWith("/login.aspx")) {
      throw new Error("Open the signed-in QEC portal tab first.");
    }
    const current = DashQEC.pageType(url.pathname);
    const order = !settings.auto && settings.enabled.includes(current)
      ? [current] : settings.enabled;
    const run = { id: crypto.randomUUID(), tabId: tab.id, active: true, autoSubmit: settings.auto,
      types: order, index: 0, phase: "start", settings, message: "" };
    await chrome.storage.local.set({ settings, run, ...(settings.auto ? { evaluationLog: [] } : {}) });
    if (current === order[0]) {
      try {
        await chrome.tabs.sendMessage(tab.id, { kind: "start" });
      } catch (error) {
        // Tabs opened before installation do not have the content script yet.
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["core.js", "content.js"] });
      }
    } else {
      await chrome.tabs.update(tab.id, { url: "https://portals.au.edu.pk/QEC/" + DashQEC.forms[order[0]].path });
    }
    displayRun(run);
  } catch (error) {
    const { run } = await chrome.storage.local.get("run");
    if (run && run.active) await chrome.storage.local.set({ run: { ...run, active: false, message: error.message } });
    status(error.message);
  }
}

async function syncNames() {
  const button = byId("sync");
  button.disabled = true;
  try {
    for (const type of types) {
      const form = DashQEC.forms[type];
      const response = await fetch("https://portals.au.edu.pk/QEC/" + form.path, { credentials: "include" });
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const select = doc.getElementById(form.prefix + form.select);
      if (!response.ok || !select) throw new Error("Could not load " + type + ". Check your portal login.");
      namesByType[type] = Array.from(select.options).filter(DashQEC.validOption).map(o => o.text.trim());
    }
    byId("names").replaceChildren(...Object.values(namesByType).flat().map(name => new Option(name, name)));
    await chrome.storage.local.set({ namesByType });
    status("Portal names loaded.");
  } catch (error) { status(error.message); }
  finally { button.disabled = false; }
}

async function init() {
  makeForms();
  if (await chrome.tabs.getCurrent()) {
    const tabs = await chrome.tabs.query({ currentWindow: true, url: "https://portals.au.edu.pk/QEC/*" });
    byId("targetSection").hidden = false;
    tabs.filter(tab => !tab.url.toLowerCase().endsWith("/login.aspx")).forEach(tab =>
      byId("targetTab").add(new Option(tab.title + " · " + new URL(tab.url).pathname, String(tab.id))));
  }
  const data = await chrome.storage.local.get(["settings", "run", "namesByType", "defaultGrade", "exceptions"]);
  const settings = data.settings || {};
  byId("grade").value = settings.grade || data.defaultGrade || "2";
  byId("auto").checked = !!settings.auto;
  for (const type of types) {
    controls[type].enabled.checked = !settings.enabled || settings.enabled.includes(type);
    controls[type].body.hidden = !controls[type].enabled.checked;
    const lines = ((settings.feedback || {})[type] || "").split("\n");
    controls[type].fields.forEach((field, i) => { field.value = lines[i] || ""; });
  }
  (settings.exceptions || data.exceptions || []).forEach(e => addException({ ...e, type: e.type || e.category }));
  namesByType = data.namesByType || {};
  byId("names").replaceChildren(...Object.values(namesByType).flat().map(name => new Option(name, name)));
  displayRun(data.run);
  document.addEventListener("change", () => { save(); displayRunStateButton(); });
  byId("add").addEventListener("click", () => addException());
  byId("sync").addEventListener("click", syncNames);
  byId("start").addEventListener("click", start);
  byId("report").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("report.html") }));
  byId("fullSettings").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("popup.html") }));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.run) displayRun(changes.run.newValue);
  });
}
function displayRunStateButton() {
  if (!running) byId("start").textContent = byId("auto").checked ? "Start batch submission" : "Fill for review";
}
init();
