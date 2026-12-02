"use strict";

const demo = `id,queue,text
B-101,Billing,Refund a duplicate charge on my invoice
B-102,Billing,Update billing address on our monthly invoice
B-103,Billing,My card was billed twice for one subscription
A-201,Account access,Password reset link expired before I could sign in
A-202,Account access,Locked out after changing my account email address
A-203,Account access,Recovery code needed to log in on a new phone
D-301,Delivery,Package tracking shows delivered but parcel is missing
D-302,Delivery,Change the shipping address before my order ships
D-303,Delivery,When will my delayed shipment arrive`;
const $ = id => document.getElementById(id);
let predict;
let uploadVersion = 0;

function setHistory(csv, name) {
  const tickets = QueueProof.parseHistory(csv);
  predict = QueueProof.fit(tickets);
  $("dataset").textContent = name + " · " + tickets.length + " tickets in " +
    new Set(tickets.map(t => t.queue)).size + " queues";
  render();
}
function render() {
  const text = $("ticket").value.trim();
  const { queue, reason, matches } = predict(text);
  $("verdict").textContent = text ? (queue || "Manual review") : "Awaiting ticket";
  const messages = {
    match: "The closest resolved case supports this queue.",
    weak: "Too little shared wording to suggest a queue.",
    close: "Two queues have similarly strong evidence."
  };
  $("reason").textContent = text ? messages[reason] : "";
  const list = $("evidence");
  list.replaceChildren();
  for (const item of matches.slice(0, 2)) {
    const card = document.createElement("article");
    const label = document.createElement("small");
    label.textContent = item.id + " · " + item.queue + " · " + item.score.toFixed(2) + " similarity";
    const quote = document.createElement("p");
    quote.textContent = item.text;
    card.append(label, quote);
    list.append(card);
  }
}
$("ticket-form").addEventListener("submit", event => { event.preventDefault(); render(); });
$("ticket").addEventListener("input", () => {
  $("verdict").textContent = $("ticket").value.trim() ? "Ready to check" : "Awaiting ticket";
  $("reason").textContent = "";
  $("evidence").replaceChildren();
});
const examples = {
  Refund: "Please refund the duplicate charge on my invoice.",
  Login: "My password reset link expired.",
  Unfamiliar: "Can you engrave initials on watercolor brushes?"
};
$("samples").addEventListener("click", event => {
  if (event.target.tagName === "BUTTON") {
    $("ticket").value = examples[event.target.textContent];
    render();
  }
});
$("upload").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  const version = ++uploadVersion;
  event.target.value = "";
  $("error").hidden = true;
  try {
    if (file.size > 2 * 1024 * 1024) throw Error("Use a CSV smaller than or equal to 2 MiB.");
    const csv = await file.text();
    if (version !== uploadVersion) return;
    setHistory(csv, file.name);
  } catch (error) {
    if (version !== uploadVersion) return;
    $("error").textContent = error.message + " Your previous history is still active.";
    $("error").hidden = false;
  }
});
setHistory(demo, "Demo history");
