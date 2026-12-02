"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseHistory, fit } = require("./model");
const csv = fs.readFileSync(path.join(__dirname, "examples/history.csv"), "utf8");
const history = parseHistory(csv);
const predict = fit(history);

test("familiar ticket points to the closest resolved case", () => {
  const result = predict("Please refund the duplicate charge.");
  assert.equal(result.queue, "Billing");
  assert.equal(result.matches[0].id, "B-101");
});
test("unseen vocabulary goes to manual review", () => {
  assert.deepEqual(predict("watercolor brushes"), {queue: null, reason: "weak", matches: []});
  assert.equal(predict("the and my").queue, null);
});
test("competing queues with equal evidence require review", () => {
  const result = fit(parseHistory("id,queue,text\n1,A,broken lid\n2,B,broken lid"))("broken lid");
  assert.equal(result.queue, null);
  assert.equal(result.reason, "close");
});
test("CSV handles Unicode BOM, quoted commas, escaped quotes and multiline text", () => {
  const tickets = parseHistory('\uFEFFqueue,text,id\r\nĐơn hàng,"Gói, hàng\r\n""trễ""",1\r\nLogin,reset password,2');
  assert.equal(tickets[0].text, 'Gói, hàng\r\n"trễ"');
  assert.equal(fit(tickets)("Gói hàng trễ").queue, "Đơn hàng");
});
test("malformed imports cannot silently drop records", () => {
  for (const input of ['id,queue,text\n1,A,"broken', 'id,queue,text\n1,A,one\n1,B,two',
    'id,queue,text\n1,A,one', 'id,queue,text\n1,A,one\n2,B', 'id,text,text\n1,A,one'])
    assert.throws(() => parseHistory(input));
});
test("word overlap with many unfamiliar terms stays below threshold", () => {
  assert.equal(predict("card maple velvet amber hazel purple ginger walnut teal fern stone marble").reason, "weak");
});
