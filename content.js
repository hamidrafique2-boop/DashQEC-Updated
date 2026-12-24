// Runs only in the top-level portal page. Never bypasses portal validation.
const storage = chrome.storage.local;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const options = select => Array.from(select.options).filter(DashQEC.validOption);
const selected = select => select && DashQEC.validOption(select.selectedOptions[0]) ? select.selectedOptions[0] : null;
const saveRun = run => storage.set({ run });

async function stop(run, message) {
  run.active = false;
  run.message = message;
  await saveRun(run);
  showStatus(message);
}

function showStatus(message) {
  let box = document.getElementById("dashqec-status");
  if (!box) {
    box = document.createElement("div");
    box.id = "dashqec-status";
    box.style.cssText = "position:fixed;bottom:12px;right:12px;z-index:2147483647;background:#14283f;color:white;padding:12px 16px;border-radius:8px;max-width:340px;font:14px/1.4 sans-serif;box-shadow:0 2px 12px #0005";
    document.body.appendChild(box);
  }
  box.textContent = message;
}

function setField(field, value) {
  if (!field || field.disabled || field.readOnly) throw new Error("A feedback field is unavailable.");
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
  setter.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

function fillAnswers(form, grade, lines) {
  const radios = Array.from({ length: form.questions }, (_, i) =>
    document.getElementById(form.prefix + "q" + (i + 1) + "_" + grade));
  const fields = form.fields.map(n => document.getElementById(form.prefix + "q" + n));
  if (radios.some(r => !r || r.disabled) || fields.some(f => !f || f.disabled || f.readOnly)) {
    throw new Error("The portal form has changed or is not fully loaded. Nothing was submitted.");
  }
  radios.forEach(r => r.click());
  fields.forEach((field, i) => setField(field, lines[i]));
}

async function choose(select, option, run, phase) {
  run.phase = phase;
  run.value = option.value;
  await saveRun(run);
  select.value = option.value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
  // ASP.NET may navigate here. A new content script resumes from the saved phase.
  await delay(1500);
  const latest = (await storage.get("run")).run;
  return latest && latest.active && latest.id === run.id;
}

async function advance(run) {
  run.index++;
  run.phase = "start";
  delete run.value;
  if (run.index >= run.types.length) {
    await stop(run, "Batch finished. Check the portal for successful submissions.");
    return;
  }
  await saveRun(run);
  location.assign("/QEC/" + DashQEC.forms[run.types[run.index]].path);
}

async function executeRun() {
  const { run } = await storage.get("run");
  if (!run || !run.active) return;
  const tab = await chrome.runtime.sendMessage({ kind: "tabId" });
  if (!tab || tab.id !== run.tabId) return;
  if (location.pathname.toLowerCase().endsWith("/login.aspx")) {
    await stop(run, "Portal login required. Sign in and start again.");
    return;
  }
  const type = DashQEC.pageType(location.pathname);
  if (type !== run.types[run.index]) return;
  const form = DashQEC.forms[type];
  const primary = document.getElementById(form.prefix + form.select);
  if (!primary) throw new Error("The expected selection field was not found.");

  if (run.phase === "submitted") {
    const remaining = options(primary).find(opt => opt.value === run.primaryValue);
    if (remaining && form.secondary) {
      if (primary.value !== remaining.value) {
        if (!await choose(primary, remaining, run, "verifyTeacher")) return;
      } else {
        run.phase = "verifyTeacher";
        await saveRun(run);
      }
    } else if (remaining) {
      await stop(run, "Submission could not be verified. Check the portal before continuing.");
      return;
    }
  }
  if (run.phase === "verifyTeacher") {
    const secondary = document.getElementById(form.prefix + form.secondary);
    if (primary.value !== run.primaryValue || !secondary ||
      options(secondary).some(opt => opt.value === run.courseValue)) {
      await stop(run, "Submission could not be verified. Check the portal before continuing.");
      return;
    }
  }
  if (run.phase === "submitted" || run.phase === "verifyTeacher") {
    const { evaluationLog = [] } = await storage.get("evaluationLog");
    evaluationLog.push({ name: run.name, grade: "ABCD"[Number(run.grade) - 1], type, time: new Date().toLocaleString() });
    await storage.set({ evaluationLog });
    run.phase = "start";
    await saveRun(run);
  }

  if (run.phase === "start") {
    const available = options(primary).filter(opt => !DashQEC.isExcluded(type, opt.text, run.settings));
    const option = !run.autoSubmit && selected(primary) || available[0];
    if (option && DashQEC.isExcluded(type, option.text, run.settings)) {
      await stop(run, "This item is excluded in your settings.");
      return;
    }
    if (!option) {
      if (run.autoSubmit) await advance(run);
      else await stop(run, "No available items on this form.");
      return;
    }
    run.primaryValue = option.value;
    if (primary.value !== option.value) {
      if (!await choose(primary, option, run, "primary")) return;
    } else {
      run.phase = "primary";
      run.value = option.value;
      await saveRun(run);
    }
  }
  if (run.phase === "primary") {
    if (primary.value !== run.value || !selected(primary)) throw new Error("The portal did not retain the selected item.");
    run.primaryValue = primary.value;
    if (form.secondary) {
      const secondary = document.getElementById(form.prefix + form.secondary);
      const option = secondary && ((!run.autoSubmit && selected(secondary)) || options(secondary)[0]);
      if (!option) throw new Error("No course is available for this teacher. Select a course on the portal.");
      if (secondary.value !== option.value) {
        if (!await choose(secondary, option, run, "secondary")) return;
      } else {
        run.phase = "secondary";
        run.value = option.value;
        await saveRun(run);
      }
    } else {
      run.phase = "secondary";
      run.value = primary.value;
    }
  }
  if (run.phase !== "secondary") return;
  if (form.secondary) {
    const secondary = document.getElementById(form.prefix + form.secondary);
    if (!selected(secondary) || secondary.value !== run.value) throw new Error("The portal did not retain the selected course.");
  }
  const name = selected(primary).text.trim();
  const grade = DashQEC.gradeFor(type, name, run.settings);
  const lines = DashQEC.feedbackFor(type, name, run.settings);
  fillAnswers(form, grade, lines);
  run.name = name;
  run.grade = grade;
  if (form.secondary) run.courseValue = document.getElementById(form.prefix + form.secondary).value;
  if (!run.autoSubmit) {
    await stop(run, "Filled for review. Check your answers and submit on the portal when ready.");
    return;
  }
  const button = document.getElementById(form.prefix + "btnSave");
  if (!button || button.disabled) throw new Error("Submit button is unavailable.");
  run.phase = "submitted";
  await saveRun(run);
  showStatus("Submitting the configured evaluation...");
  button.click();
  await delay(5000);
  if (document.visibilityState !== "hidden") {
    const latest = (await storage.get("run")).run;
    if (latest && latest.active && latest.id === run.id) await stop(latest, "No navigation after submission. Check the portal for validation messages.");
  }
}

let busy = false;
async function start() {
  if (busy) return;
  busy = true;
  try {
    await executeRun();
  } catch (error) {
    const { run } = await storage.get("run");
    if (run && run.active) await stop(run, error.message);
  } finally {
    busy = false;
  }
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.kind === "start") { start(); respond({ ok: true }); }
});
start();
