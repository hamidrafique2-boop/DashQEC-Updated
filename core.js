// Shared QEC form definitions and validation. Also usable by Node tests.
const DashQEC = (() => {
  const forms = {
    Teacher: { path: "p10.aspx", prefix: "ctl00_ContentPlaceHolder2_", select: "ddlTeacher", secondary: "ddlCourse", questions: 13, fields: [14, 15, 16] },
    Online: { path: "p10a_learning_online_form.aspx", prefix: "ctl00_ContentPlaceHolder1_", select: "cmb_courses", questions: 15, fields: [20] },
    Course: { path: "p1.aspx", prefix: "ctl00_ContentPlaceHolder2_", select: "cmb_courses", questions: 8, fields: [9, 10, 11] }
  };
  function pageType(path) {
    const file = path.split("/").pop().toLowerCase();
    return Object.keys(forms).find(type => forms[type].path === file) || null;
  }
  function validOption(option) {
    return !!option && !option.disabled && !!option.value && option.value !== "0" &&
      !!option.text.trim() && !/^-*\s*select\b/i.test(option.text.trim());
  }
  function feedbackLines(type, text, name) {
    const lines = String(text || "").split(/\r?\n/).map(line => line.trim());
    if (lines.length !== forms[type].fields.length || lines.some(line => !line)) {
      throw new Error(type + " needs " + forms[type].fields.length + " nonempty feedback line(s).");
    }
    const expanded = lines.map(line => line.replace(/\{name\}/gi, () => name || ""));
    if (expanded.some(line => line.length > 100)) throw new Error(type + " feedback exceeds 100 characters.");
    return expanded;
  }
  function gradeFor(type, name, settings) {
    const normalized = String(name).trim().toLowerCase();
    const match = (settings.exceptions || []).find(entry =>
      entry.type === type && entry.name.trim().toLowerCase() === normalized);
    const grade = String(match ? match.grade : settings.grade || "2");
    if (!["1", "2", "3", "4"].includes(grade)) throw new Error("Invalid rating.");
    return grade;
  }
  function isExcluded(type, name, settings) {
    return (settings.exceptions || []).some(entry => entry.skip && entry.type === type &&
      entry.name.trim().toLowerCase() === String(name).trim().toLowerCase());
  }
  function feedbackFor(type, name, settings) {
    const match = (settings.exceptions || []).find(entry =>
      entry.type === type && entry.name.trim().toLowerCase() === String(name).trim().toLowerCase());
    return feedbackLines(type, (match && match.feedback) || (settings.feedback || {})[type], name);
  }
  return { forms, pageType, validOption, feedbackLines, gradeFor, feedbackFor, isExcluded };
})();
if (typeof module !== "undefined" && module.exports) module.exports = DashQEC;
