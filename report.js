document.addEventListener("DOMContentLoaded", async () => {
  const { evaluationLog = [] } = await chrome.storage.local.get("evaluationLog");
  document.getElementById("reportDate").textContent = new Date().toLocaleString();
  document.getElementById("totalCount").textContent = evaluationLog.length;
  document.getElementById("exceptionCount").textContent = "—";
  document.getElementById("completionTime").textContent = evaluationLog.at(-1)?.time || "—";
  const container = document.getElementById("reportSections");
  for (const type of ["Teacher", "Online", "Course"]) {
    const entries = evaluationLog.filter(item => item.type === type);
    if (!entries.length) continue;
    const heading = document.createElement("h2");
    heading.textContent = type;
    container.append(heading);
    const list = document.createElement("ul");
    for (const item of entries) {
      const li = document.createElement("li");
      li.textContent = item.name + " · " + item.grade + " · " + item.time;
      list.append(li);
    }
    container.append(list);
  }
  if (!evaluationLog.length) container.textContent = "No verified batch submissions recorded.";
  document.getElementById("downloadCsv").addEventListener("click", () => {
    const cell = value => '"' + String(value ?? "").replace(/^[=+@\-]/, "'$&").replace(/"/g, '""') + '"';
    const csv = ["Time,Type,Name,Grade", ...evaluationLog.map(item =>
      [item.time, item.type, item.name, item.grade].map(cell).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "DashQEC-report.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
});
