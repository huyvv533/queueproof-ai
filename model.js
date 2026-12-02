"use strict";

const QueueProof = (() => {
  const stop = new Set("a an and are as at be can for from how i in is it my of on or our the to we with you".split(" "));
  const minScore = 0.24;
  const minLead = 0.10;

  function terms(text) {
    return (text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [])
      .filter(word => !stop.has(word));
  }

  // Parse quoted fields, escaped quotes, CRLF and multiline ticket bodies.
  function parseHistory(csv) {
    const rows = [];
    let row = [], field = "", quoted = false, closed = false;
    function endField() {
      row.push(field.trim());
      field = "";
      closed = false;
    }
    function endRow() {
      endField();
      if (row.some(Boolean)) rows.push(row);
      row = [];
    }
    csv = csv.replace(/^\uFEFF/, "");
    for (let i = 0; i < csv.length; i++) {
      const ch = csv[i];
      if (quoted) {
        if (ch !== '"') field += ch;
        else if (csv[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else if (ch === ",") endField();
      else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && csv[i + 1] === "\n") i++;
        endRow();
      } else if (ch === '"' && !closed && !field.length) quoted = true;
      else if (closed || ch === '"') throw Error("Unexpected character near a quoted CSV field.");
      else field += ch;
    }
    if (quoted) throw Error("A quoted CSV field is missing its closing quote.");
    endRow();
    const header = (rows.shift() || []).map(s => s.toLowerCase());
    const required = ["id", "queue", "text"];
    const columns = required.map(key => header.indexOf(key));
    if (columns.includes(-1) || new Set(header).size !== header.length)
      throw Error("Use unique CSV headers including id, queue and text.");
    const ids = new Set();
    const tickets = rows.map((values, index) => {
      const [id, queue, text] = columns.map(column => values[column]);
      if (values.length !== header.length || !id || !queue || !text || !terms(text).length)
        throw Error("Record " + (index + 1) + " needs a valid ID, queue and searchable text.");
      if (ids.has(id)) throw Error("Duplicate ticket ID: " + id);
      ids.add(id);
      return { id, queue, text };
    });
    if (new Set(tickets.map(t => t.queue)).size < 2)
      throw Error("Include resolved tickets from at least two queues.");
    return tickets;
  }

  function fit(tickets) {
    const docs = tickets.map(t => terms(t.text));
    const counts = new Map();
    for (const doc of docs)
      for (const word of new Set(doc)) counts.set(word, (counts.get(word) || 0) + 1);
    function vector(words) {
      const freq = new Map();
      for (const word of words) freq.set(word, (freq.get(word) || 0) + 1);
      let normSquared = 0;
      for (const [word, n] of freq) {
        const idf = 1 + Math.log((docs.length + 1) / (1 + (counts.get(word) || 0)));
        const weight = (1 + Math.log(n)) * idf;
        freq.set(word, weight);
        normSquared += weight * weight;
      }
      const norm = Math.sqrt(normSquared);
      for (const [word, weight] of freq) freq.set(word, weight / norm);
      return freq;
    }
    const vectors = docs.map(vector);
    return function predict(text) {
      const query = vector(terms(text));
      const best = new Map();
      tickets.forEach((ticket, i) => {
        let score = 0;
        for (const [word, weight] of query) score += weight * (vectors[i].get(word) || 0);
        if (score > (best.get(ticket.queue)?.score || 0))
          best.set(ticket.queue, { ...ticket, score: Math.min(score, 1) });
      });
      const matches = [...best.values()].sort((a, b) => b.score - a.score);
      const first = matches[0], second = matches[1];
      if (!first || first.score < minScore) return { queue: null, reason: "weak", matches };
      if (first.score - (second?.score || 0) < minLead) return { queue: null, reason: "close", matches };
      return { queue: first.queue, reason: "match", matches };
    };
  }
  return { parseHistory, fit };
})();
if (typeof module !== "undefined") module.exports = QueueProof;
