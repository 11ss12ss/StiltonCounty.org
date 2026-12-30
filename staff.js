/* Staff tools: grouped tabs, staff log, appeals, businesses and economy. Loaded before app.js; everything runs when called.
   stafflog/<auto>: {at, by, by_name, uid, text, act, proof}: written together with every staff action, never changed afterwards
   appeals/u_<Discord ID>: {user_id, name, msg, status pending | accepted | denied, created, uid[, reply, by_name, answered]}
   accounts/<id>.frozen: true stops money leaving that account */
const ST_GROUPS = [["over", "Overview", [["over", "Overview"]]], ["people", "Players", [["look", "Lookup"], ["warn", "Warnings"], ["bans", "Bans"], ["appeal", "Appeals"]]], ["city", "City", [["lic", "Licenses"], ["veh", "Vehicles"], ["tix", "Tickets"]]],
  ["money", "Money", [["bank", "Bank"], ["biz", "Businesses"], ["eco", "Economy"]]], ["site", "Site", [["news", "News"], ["site", "Site status"], ["adm", "Admins"], ["dsp", "Dispatchers"], ["log", "Staff log"]]]];
function stTabs(at, bans) {
  const g = ST_GROUPS.find((x) => x[2].some((t) => t[0] === at)) || ST_GROUPS[0], n = AP ? AP.filter((a) => a.status === "pending").length : 0;
  const badge = (t) => t === "bans" && rcBansOk ? `<b>${bans.filter(banOn).length}</b>` : t === "appeal" ? `<b class="st_ap">${n || ""}</b>` : "";
  return `<div class="st-tabs">${ST_GROUPS.map((x) => `<button class="${x === g ? "on" : ""}" onclick="dashTab('${x[2][0][0]}')">${x[1]}${x[0] === "people" ? `<b class="st_ap">${n || ""}</b>` : ""}</button>`).join("")}</div>${g[2].length > 1 ? `<div class="st-sub">${g[2].map(([k, t]) => `<button class="${k === at ? "on" : ""}" onclick="dashTab('${k}')">${t}${badge(k)}</button>`).join("")}</div>` : ""}`;
}
const ST_TOOLS = { appeal: () => apDraw(), biz: () => cbLoad(), eco: () => ecLoad(), log: () => slLoad() };
const stPanel = (t) => `<div id="st_${t}">${LOADER()}</div>`;
function stAfter(t) { apStart(); if (ST_TOOLS[t]) ST_TOOLS[t](); }
const stDenied = (e, what) => e && e.code === "permission-denied" ? rcAllow(what) : `<div class="panel"><p class="mu" style="margin:0">${esc(fe(e))}</p></div>`;

// ---- staff log ----
function logText(proof, ops) {
  if (!ops.length) return null;
  const [how, path, d] = ops[0], [col, id] = path.split("/"), del = how === "delete", v = d || {}, cut = (t) => String(t || "").replace(/\s+/g, " ").trim(), who = cut(v.name) || id.replace(/^u_/, "");
  const led = ops.find((o) => o[1].startsWith("ledger/")), ap = ops.find((o) => o[1].startsWith("appeals/"));
  let t;
  if (ap) t = `${ap[2] && ap[2].status === "accepted" ? "Accepted" : "Denied"} the appeal of ${((AP || []).find((x) => x.id === ap[1].slice(8)) || {}).name || ap[1].slice(10)}${ap[2] && ap[2].reply ? ": " + cut(ap[2].reply) : ""}`;
  else if (led) t = `${led[2].type === "grant" ? "Gave" : "Removed"} ${SB(led[2].amount)} ${led[2].type === "grant" ? "to" : "from"} ${led[2].to}${led[2].note ? ": " + cut(led[2].note) : ""}`;
  else if (col === "bans") { const b = (window.__bans || []).find((x) => x.id === id); t = del ? `Unbanned ${b && b.name || id.slice(2)}` : `Banned ${who}${v.until ? " until " + rcDate(v.until) : ""}: ${cut(v.reason)}`; }
  else if (col === "warnings") { const x = Object.values(v.items || {})[0] || {}, w = (WN || []).find((y) => y.id === id); t = x.r ? `Warned ${who}: ${cut(x.r)}` : `Removed a warning from ${w && w.name || id}`; }
  else if (col === "licenses") t = `License of ${who}: ${v.hist && v.hist[0] ? v.hist[0].t : v.status}`;
  else if (col === "vehicles") t = ops.length > 1 ? `Changed ${ops.length} vehicles` : del ? `Removed vehicle ${id}` : `Saved vehicle ${id} (${v.vehicle}, ${v.owner})`;
  else if (col === "accounts") t = "frozen" in v ? `${v.frozen ? "Froze" : "Unfroze"} the account ${acName(id) ? acName(id) + " (" + id + ")" : id}` : `Unlinked the bank account ${id}`;
  else if (col === "admins") t = del ? `Removed admin ${id}` : `Made ${who} an admin`;
  else if (col === "dispatchers") t = del ? `Removed dispatcher ${id}` : `Made ${who} a dispatcher`;
  else if (col === "news") t = del ? "Deleted a news post" : `Posted news: ${cut(v.title)}`;
  else if (col === "tickets") t = v.status === "void" ? "Cancelled a ticket" : `Gave ${v.to} a ticket of ${SB(v.amount)}: ${cut(v.reason)}`;
  else if (col === "warrants") t = `${v.status === "approved" ? "Approved" : "Denied"} a warrant`;
  else if (col === "businesses") t = `Removed the job listing of ${id}`;
  else if (col === "modAccess") t = `Allowed the browser of ${who} to read staff records`;
  else if (col === "site") t = v.down ? "Shut the site down" : "Reopened the site";
  else if (col === "dedicatedServer") t = v.type ? `Server command: ${v.type}` : "Changed the server settings";
  else t = "Changed " + col;
  return { text: t.slice(0, 300), act: col };
}
let SL = null, slAct = "";
const SL_KIND = { "": "Everything", bans: "Bans and appeals", warnings: "Warnings", ledger: "Money", licenses: "Licenses", vehicles: "Vehicles", tickets: "Tickets", other: "Other" };
const slKind = (a) => a === "appeals" ? "bans" : a === "accounts" ? "ledger" : a in SL_KIND ? a : "other";
async function slLoad(more) {
  const box = $("#st_log"); if (!box) return;
  try { await authed(); let q = db.collection("stafflog").orderBy("at", "desc"); if (more && SL && SL.last) q = q.startAfter(SL.last); const s = await q.limit(100).get(), l = s.docs.map((d) => d.data()); SL = { list: more ? SL.list.concat(l) : l, last: s.docs[s.docs.length - 1], end: l.length < 100 }; slDraw(); }
  catch (e) { box.innerHTML = stDenied(e, "The staff log"); }
}
function slDraw() {
  const box = $("#st_log"); if (!box) return; const l = SL.list.filter((x) => !slAct || slKind(x.act) === slAct);
  box.innerHTML = `<div class="panel"><div class="hl"><h3>Staff log</h3><select id="sl_k" class="rc_s" aria-label="Show">${Object.entries(SL_KIND).map(([k, t]) => `<option value="${k}" ${k === slAct ? "selected" : ""}>${t}</option>`).join("")}</select></div><p class="sub">Everything staff do on the site, from today on. Entries cannot be edited or deleted here.</p>
    <table class="tbl"><tr><th>What</th><th>Who</th><th>When</th></tr>${l.map((x) => `<tr><td>${esc(x.text)}</td><td>${esc(x.by_name)}<br><span class="mu">${esc(x.by)}</span></td><td class="mu" style="white-space:nowrap">${esc(rcDate(x.at && x.at.toMillis ? x.at.toMillis() : x.at))}</td></tr>`).join("") || '<tr><td class="mu" colspan="3">Nothing here yet.</td></tr>'}</table>${SL.end ? "" : `<p>${rcBtn("slmore", "Load older", "s")}</p>`}</div>`;
}

// ---- appeals ----
let AP = null, apStop = null;
function apStart() {
  if (apStop) return;
  apStop = db.collection("appeals").orderBy("created", "desc").limit(60).onSnapshot((q) => { AP = q.docs.map((d) => ({ id: d.id, ...d.data() })); const n = AP.filter((a) => a.status === "pending").length; document.querySelectorAll(".st_ap").forEach((b) => { b.textContent = n || ""; }); apDraw(); },
    (e) => { apStop = null; AP = null; const b = $("#st_appeal"); if (b) b.innerHTML = stDenied(e, "Appeals"); });
}
function apDraw() {
  const box = $("#st_appeal"); if (!box || !AP) return; const open = AP.filter((a) => a.status === "pending"), done = AP.filter((a) => a.status !== "pending"), ban = (a) => (window.__bans || []).find((b) => b.id === a.id);
  const typed = {}; box.querySelectorAll("textarea").forEach((t) => { typed[t.id] = t.value; });
  box.innerHTML = `<div class="panel"><h3>Waiting (${open.length})</h3><p class="sub">Accepting lifts the ban on the website. A ban from Discord also has to be lifted in Discord.</p>${open.map((a) => { const b = ban(a); return `<div class="ap"><p><b>${esc(a.name || a.user_id)}</b> <span class="mu">${esc(a.user_id)}, sent ${esc(rcDate(a.created))}</span></p><p class="mu">Banned for: ${b ? `${esc(b.reason || "no reason given")} ${rcSrc(b.src)} by ${esc(b.by_name || "staff")}` : "this ban has already ended"}</p><blockquote>${esc(a.msg)}</blockquote><label for="ap_${esc(a.id)}">Answer (they will see this)</label><textarea id="ap_${esc(a.id)}" rows="2" maxlength="300"></textarea><p>${rcBtn("apyes", "Accept and unban", "", a.id)} ${rcBtn("apno", "Deny", "s", a.id)}</p></div>`; }).join("") || '<p class="mu" style="margin:0">No appeals are waiting.</p>'}</div>
   ${done.length ? `<div class="panel"><h3>Answered</h3><table class="tbl"><tr><th>User</th><th>Result</th><th>Answer</th><th>By</th></tr>${done.map((a) => `<tr><td><b>${esc(a.name || a.user_id)}</b><br><span class="mu">${esc(a.user_id)}</span></td><td><span class="tag ${a.status === "accepted" ? "g" : "r"}">${a.status === "accepted" ? "Accepted" : "Denied"}</span></td><td>${esc(a.reply || "")}</td><td>${esc(a.by_name || "")}<br><span class="mu">${esc(rcDate(a.answered))}</span></td></tr>`).join("")}</table></div>` : ""}`;
  Object.entries(typed).forEach(([k, v]) => { const t = document.getElementById(k); if (t) t.value = v; });
}
let APB = null;                                                      // the ban on screen, for the banned person's own form
async function apMine(b) {
  const box = $("#bn_a"); if (!box || !b || !rcId(b.user_id)) return; APB = b; let a = null;
  try { await authed(); const d = await db.collection("appeals").doc("u_" + b.user_id).get(); a = d.exists ? d.data() : null; } catch (e) { return; }      // someone else's appeal, or no connection: the text about Discord stays
  const week = 6048e5, wait = a && a.status === "denied" && Date.now() - a.created < week, old = a && a.created < (b.created || 0);
  if (a && a.status === "pending") box.innerHTML = '<h3>Your appeal was sent</h3><p>Staff will read it. Open this page again later to see their answer.</p>';
  else if (wait && !old) box.innerHTML = `<h3>Your appeal was denied</h3>${a.reply ? `<p>Staff answered: ${esc(a.reply)}</p>` : ""}<p>You can send a new one after ${esc(rcDate(a.created + week))}.</p>`;
  else box.innerHTML = `<h3>Appeal this ban</h3>${a && a.status === "denied" && a.reply ? `<p>Last answer from staff: ${esc(a.reply)}</p>` : ""}<label for="ap_t">Tell staff what happened and why the ban should be lifted</label><textarea id="ap_t" rows="5" maxlength="1000"></textarea><p id="ap_m" role="status"></p><button class="btn" type="button" id="ap_go">Send appeal</button>`;
  const go = $("#ap_go"); if (go) go.onclick = apSend;
}
async function apSend() {
  const msg = $("#ap_t").value.trim().slice(0, 1000), out = $("#ap_m"), go = $("#ap_go"); if (msg.length < 20) { out.textContent = "Write at least a sentence or two."; return; }
  go.disabled = true; out.textContent = "Sending\u2026";
  try { const u = await authed(); await db.collection("appeals").doc("u_" + APB.user_id).set({ user_id: String(APB.user_id), name: String(APB.name || "").slice(0, 80), msg, status: "pending", created: Date.now(), uid: u.uid }); await apMine(APB); }
  catch (e) { go.disabled = false; out.textContent = e && e.code === "permission-denied" ? "This browser cannot send an appeal for this account. Use the browser you opened your bank account with, or contact staff on Discord." : "Could not send it. Check your connection and try again."; }
}

// ---- businesses and economy: need every account, so both share one list for five minutes ----
let CB = null;
async function acctsAll(force) { if (force || !CB || Date.now() - CB.at > 3e5) { await authed(); CB = { at: Date.now(), list: (await db.collection("accounts").get()).docs.map((d) => ({ id: d.id, ...d.data(), bank: Number(d.data().bank) || 0 })) }; } return CB.list; }
const isCo = (a) => a.id.startsWith("c_"), coOwner = (id) => id.slice(2).split("_")[0];
const acName = (id) => { const a = CB && CB.list.find((x) => x.id === id); return a && a.name || ""; };
let cbHire = null;
async function cbLoad(force) {
  const box = $("#st_biz"); if (!box) return;
  try { const [, h] = await Promise.all([acctsAll(force), cbHire && !force ? cbHire : db.collection("businesses").where("hiring", "==", true).limit(60).get().then((q) => new Set(q.docs.map((d) => d.id)))]); cbHire = h;
    box.innerHTML = `<div class="panel"><div class="hl"><h3 id="cb_h"></h3><input id="cb_q" class="rc_s" placeholder="Search company or owner" aria-label="Search companies"></div><p class="sub">A frozen company can receive money but cannot send or pay anyone, on the site or in the game. ${rcBtn("cbre", "Refresh", "s")}</p><div id="cb_l"></div></div>`; cbDraw(); }
  catch (e) { box.innerHTML = stDenied(e, "Company accounts"); }
}
function cbDraw() {
  const all = CB.list.filter(isCo).sort((a, b) => b.bank - a.bank), q = $("#cb_q").value.trim().toLowerCase(), l = all.filter((c) => !q || [c.name, c.id, acName(coOwner(c.id))].some((x) => String(x || "").toLowerCase().includes(q)));
  $("#cb_h").textContent = `Companies (${all.length})`;
  $("#cb_l").innerHTML = `<table class="tbl"><tr><th>Company</th><th>Owner</th><th>Balance</th><th>Status</th><th></th></tr>${l.slice(0, 100).map((c) => `<tr><td><b>${esc(c.name || "Unnamed")}</b><br><span class="mu">${esc(c.id)}</span></td><td>${esc(acName(coOwner(c.id)) || "Unknown name")}<br><span class="mu">${esc(coOwner(c.id))}</span></td><td>${esc(SB(c.bank))}</td><td>${c.frozen ? '<span class="tag r">Frozen</span>' : c.owner ? '<span class="tag g">Open</span>' : '<span class="tag a">Unlinked</span>'}${cbHire.has(c.id) ? ' <span class="tag">Hiring</span>' : ""}</td><td style="text-align:right">${rcBtn("cbfreeze", c.frozen ? "Unfreeze" : "Freeze", c.frozen ? "" : "s", c.id)}</td></tr>`).join("") || `<tr><td class="mu" colspan="5">${q ? "Nothing matches that search." : "Nobody has opened a company yet."}</td></tr>`}</table>`;
}
let EC = null;
async function ecLoad(force) {
  const box = $("#st_eco"); if (!box) return;
  try {
    const all = await acctsAll(force), day = Date.now() - 864e5;
    if (force || !EC || Date.now() - EC.at > 3e5) { const [big, now] = await Promise.all([db.collection("ledger").orderBy("amount", "desc").limit(20).get(), db.collection("ledger").where("at", ">", day).orderBy("at", "desc").limit(300).get()]); EC = { at: Date.now(), big: big.docs.map((d) => d.data()), now: now.docs.map((d) => d.data()) }; }
    const sum = (l) => l.reduce((n, x) => n + (Number(x.bank != null ? x.bank : x.amount) || 0), 0), pe = all.filter((a) => !isCo(a)), co = all.filter(isCo), total = sum(all), rich = [...all].sort((a, b) => b.bank - a.bank).slice(0, 15), top = sum(rich.slice(0, 5)), of = (t) => EC.now.filter((x) => x.type === t);
    const nm = (id) => id === "staff" ? "Staff" : id === "government" ? "Government" : id === "system" ? "Income" : esc(acName(id) || sid(id)), row = (x) => `<tr><td>${nm(x.from)}</td><td>${nm(x.to)}</td><td><b>${esc(SB(x.amount))}</b></td><td>${esc(x.note || "")}</td><td class="mu">${esc(rcDate(x.at))}</td></tr>`;
    const near = [...of("transfer")].sort((a, b) => b.amount - a.amount).slice(0, 10);
    box.innerHTML = `<div class="kpis"><div class="kpi"><div class="lbl">All money</div><div class="big">${esc(SB(total))}</div><div class="mu">${pe.length} player${pe.length === 1 ? "" : "s"}, ${co.length} compan${co.length === 1 ? "y" : "ies"}</div></div><div class="kpi"><div class="lbl">Held by companies</div><div class="big">${esc(SB(sum(co)))}</div><div class="mu">${total ? Math.round(sum(co) / total * 100) : 0}% of all money</div></div><div class="kpi"><div class="lbl">Five richest accounts</div><div class="big">${total ? Math.round(top / total * 100) : 0}%</div><div class="mu">of all money</div></div></div>
     <div class="panel"><h3>Last 24 hours</h3><p class="sub">${EC.now.length === 300 ? "Only the newest 300 payments are counted." : `${EC.now.length} payments.`}</p><table class="tbl"><tr><th>New money from income</th><th>Given by staff</th><th>Removed by staff</th><th>Paid in tickets</th><th>Sent between accounts</th></tr><tr>${["income", "grant", "take", "fine", "transfer"].map((t) => `<td>${esc(SB(sum(of(t))))}</td>`).join("")}</tr></table></div>
     <div class="panel"><h3>Richest accounts</h3><table class="tbl"><tr><th>Name</th><th>ID</th><th>Type</th><th>Balance</th></tr>${rich.map((a) => `<tr><td><b>${esc(a.name || "Unknown name")}</b></td><td class="mu">${esc(a.id)}</td><td>${isCo(a) ? "Company" : "Player"}${a.frozen ? ' <span class="tag r">Frozen</span>' : ""}</td><td>${esc(SB(a.bank))}</td></tr>`).join("")}</table></div>
     <div class="panel"><h3>Biggest transfers in the last 24 hours</h3><table class="tbl"><tr><th>From</th><th>To</th><th>Amount</th><th>Note</th><th>When</th></tr>${near.map(row).join("") || '<tr><td class="mu" colspan="5">No transfers.</td></tr>'}</table></div>
     <div class="panel"><h3>Biggest payments ever</h3><table class="tbl"><tr><th>From</th><th>To</th><th>Amount</th><th>Note</th><th>When</th></tr>${EC.big.map(row).join("")}</table><p>${rcBtn("ecre", "Refresh", "s")}</p></div>`;
  } catch (e) { box.innerHTML = stDenied(e, "The economy page"); }
}
const frozenNote = (a) => a && a.frozen ? '<div class="panel alert"><h3>This account is frozen</h3><p class="sub" style="margin:0">Staff stopped payments from this account. It can still receive money. Contact them on Discord if you think this is a mistake.</p></div>' : "";
const STACT = {
  async slmore() { await slLoad(true); },
  async apyes(id) { await apAnswer(id, "accepted"); }, async apno(id) { await apAnswer(id, "denied"); },
  async cbre() { await cbLoad(true); }, async ecre() { await ecLoad(true); },
  async cbfreeze(id) {
    const c = CB.list.find((x) => x.id === id), on = !c.frozen; if (!confirm(on ? `Freeze ${c.name}? It cannot send or pay money until staff unfreeze it.` : `Unfreeze ${c.name}?`)) return;
    await staffWrite("fz_" + id, (b) => b.update(db.collection("accounts").doc(id), { frozen: on, updated: Date.now() })); c.frozen = on; cbDraw(); say(on ? "Frozen." : "Unfrozen.");
  },
};
Object.assign(RCACT, STACT);
async function apAnswer(id, status) {
  const a = AP.find((x) => x.id === id), reply = rcCut($("#ap_" + id).value, 300), b = (window.__bans || []).find((x) => x.id === id); if (status === "denied" && !reply) return say("Write why you deny it. They will see it.");
  if (!confirm(status === "accepted" ? `Accept the appeal of ${a.name || a.user_id} and lift the ban on the website?${b && b.src === "discord" ? "\n\nThis ban came from Discord, so also unban them there." : ""}` : `Deny the appeal of ${a.name || a.user_id}?`)) return;
  await staffWrite(id, (t) => { t.update(db.collection("appeals").doc(id), { status, reply, by_name: rcCut(S.user.name, 80), answered: Date.now() }); if (status === "accepted" && b) t.delete(db.collection("bans").doc(id)); });
  say(status === "accepted" ? "Accepted, the ban is lifted." : "Denied.");
}
document.addEventListener("input", (e) => { if (e.target.id === "cb_q") cbDraw(); if (e.target.id === "sl_k") { slAct = e.target.value; slDraw(); } });
(function () {
  const e = document.createElement("style");
  e.textContent = `.st:not(.pt) .st-sub{order:4;flex:1 0 100%;display:flex;gap:4px;flex-wrap:wrap;padding:0 0 12px}.st-sub button{background:none;border:1px solid transparent;border-radius:8px;padding:7px 12px;color:var(--mu);font:inherit;font-weight:600;cursor:pointer}.st-sub button:hover{color:var(--tx);background:var(--panel2)}.st-sub button.on{color:var(--tx);background:var(--panel2);border-color:var(--bd)}.st-sub b,.st-tabs b{margin-left:.4em;font-size:.85em}.st-sub b:empty,.st-tabs b:empty{display:none}
.st:not(.pt) .st-head{border-bottom:0}.st:not(.pt) .st-tabs{border-bottom:1px solid var(--bd)}
.ap{padding:14px 0}.ap+.ap{border-top:1px solid var(--bd)}.ap p{margin:0 0 8px}.ap blockquote{margin:0 0 12px;padding:10px 14px;background:var(--panel2);border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere}.ap textarea,#ap_t{width:100%}#bn_a:not(:empty){margin-bottom:20px;color:var(--tx)}`;
  document.head.appendChild(e);
})();
