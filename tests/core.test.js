const test = require("node:test");
const assert = require("node:assert/strict");
const qec = require("../core.js");

test("recognizes form routes and required fields", () => {
  assert.equal(qec.pageType("/QEC/P10.aspx"), "Teacher");
  assert.equal(qec.pageType("/QEC/p1.aspx"), "Course");
  assert.equal(qec.pageType("/QEC/p10a_learning_online_form.aspx"), "Online");
  assert.equal(qec.pageType("/QEC/student-perfomas.aspx"), null);
  assert.deepEqual(qec.forms.Teacher.fields, [14, 15, 16]);
  assert.deepEqual(qec.forms.Course.fields, [9, 10, 11]);
  assert.deepEqual(qec.forms.Online.fields, [20]);
});
test("filters placeholders and disabled options", () => {
  assert.equal(qec.validOption({ value: "0", text: "---Select---" }), false);
  assert.equal(qec.validOption({ value: "1", text: "---Select---" }), false);
  assert.equal(qec.validOption({ value: "2", text: "Course", disabled: true }), false);
  assert.equal(qec.validOption({ value: "3", text: "Course" }), true);
});
test("validates comments and name expansion", () => {
  assert.deepEqual(qec.feedbackLines("Online", "Thanks, {name}.", "A"), ["Thanks, A."]);
  assert.throws(() => qec.feedbackLines("Teacher", "One", ""));
  assert.throws(() => qec.feedbackLines("Course", "One\n\nThree", ""));
  assert.throws(() => qec.feedbackLines("Online", "{name}", "x".repeat(101)));
});
test("per-item ratings, feedback and exclusions", () => {
  const settings = { grade: "2", feedback: { Online: "Default" }, exceptions: [
    { type: "Online", name: "Alice", grade: "3", feedback: "Custom" },
    { type: "Teacher", name: "Bob", grade: "1", skip: true }
  ] };
  assert.equal(qec.gradeFor("Online", " alice ", settings), "3");
  assert.deepEqual(qec.feedbackFor("Online", "Alice", settings), ["Custom"]);
  assert.equal(qec.isExcluded("Teacher", "BOB", settings), true);
  assert.equal(qec.isExcluded("Course", "Bob", settings), false);
});
