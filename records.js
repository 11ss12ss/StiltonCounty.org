/* Records: ban notice and ban list, warnings, and driver licenses. Loaded before app.js, so everything here only runs when called.
   bans/u_<Discord ID>: {.., until (0 = permanent), src "discord" when it came from the Discord server}
   warnings/<Discord ID>: {name, updated, seen, items: {<id>: {r, by, at, src, on}}}
   vreg/<Discord post>: registrations that have no plate yet, written by the bot
   vehicles/<plate>: the vehicle registry, imported by staff
   licenses/<Discord ID>: {status "active" | "inactive", kind "suspended" | "revoked", until, cls, flags ["hr"], note, hist} */
const rcDay = 864e5, rcId = (t) => { t = String(t || "").replace(/\D/g, ""); return /^\d{15,25}$/.test(t) ? t : ""; };
const rcDate = (t) => new Date(t || 0).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const rcCut = (t, n) => String(t == null ? "" : t).trim().slice(0, n);
const rcBtn = (act, text, cls, arg) => `<button class="btn ${cls || ""}" type="button" data-rc="${act}"${arg != null ? ` data-arg="${esc(String(arg))}"` : ""}>${text}</button>`;
const rcSrc = (s) => s === "discord" ? '<span class="tag">Discord</span>' : '<span class="tag">Site</span>';
const rcFail = (e) => say(e && e.message || fe(e));

// ---- bans ----
const banOn = (b) => !!b && (!b.until || b.until > Date.now());
let rcBansStop = null, rcBansOk = true;
// One listener for as long as the page is open: the list is read once, after that only changes are.
async function bansLoad() {
  if (rcBansStop && window.__bans) return window.__bans;
  await authed(); rcBansOk = true; if (rcBansStop) rcBansStop();
  return new Promise((done, fail) => {
    let first = true;
    rcBansStop = db.collection("bans").onSnapshot((q) => {
      window.__bans = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.created || 0) - (a.created || 0));
      if (first) { first = false; done(window.__bans); } else bansLive();
    }, (e) => { rcBansStop = null; window.__bans = null; if (!first) return; first = false; if (e && e.code === "permission-denied") { rcBansOk = false; done([]); } else fail(e); });
  });
}
function bansLive() {
  const n = window.__bans.filter(banOn).length, b = document.querySelector(`.st-tabs [onclick="dashTab('bans')"] b`); if (b) b.textContent = n;
  if ($("#rc_bans")) { $("#rc_bans").innerHTML = bansTable(window.__bans); $("#rc_bn").textContent = `Bans (${n})`; }
}
const rcAllow = (what) => `<div class="panel"><h3>Allow this browser</h3><p class="sub">${what} can only be read on browsers that staff have approved. Enter the staff PIN at the top right, then press the button. You do this once per browser.</p>${rcBtn("allow", "Allow this browser")}</div>`;

function showBan(b) {
  b = b || {}; BANNED = true; $("#nav").innerHTML = ""; $("#who").innerHTML = "";
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  $("#view").innerHTML = `<section class="bn"><div class="bn_h"><span>Republic of Stilton</span><h2>${b.until ? "Your access is suspended" : "Your access has been removed"}</h2>
    <p>${b.until ? "You cannot use this website until the suspension ends." : "You have been banned from the Republic of Stilton website."}</p></div>
    <dl>${row("Reason", esc(b.reason || "No reason was recorded"))}${b.name ? row("Account", esc(b.name)) : ""}${b.created ? row("Issued", esc(rcDate(b.created))) : ""}${row("Ends", b.until ? esc(rcDate(b.until)) : "Permanent")}${b.src === "discord" ? row("Applies to", "Discord server and website") : ""}${b.created ? row("Case number", esc(Number(b.created).toString(36).toUpperCase())) : ""}</dl>
    <div class="bn_f"><div id="bn_a"></div><h3>Think this is a mistake?</h3><p>${b.user_id ? "You can also contact" : "Contact"} a member of the staff team on Discord and give them ${b.created ? "the case number above" : "your Discord name"}.</p>
    <p>Using another account or browser to get around a ban breaks the Terms of Service (Section 3, Ban Evasion) and can lead to further action.</p></div></section>`;
  apMine(b);
}
const RC_LEN = [["0", "Permanent"], ["1", "1 day"], ["3", "3 days"], ["7", "7 days"], ["14", "14 days"], ["30", "30 days"], ["90", "90 days"]];
const RC_WHY = ["Breaking server rules", "Harassment or hate speech", "Cheating or exploiting", "Ban evasion", "Fail RP or trolling"];
const rcWhy = `<datalist id="rc_why">${RC_WHY.map((w) => `<option value="${w}">`).join("")}</datalist>`;
function bansPanel(list) {
  const on = list.filter(banOn), old = list.length - on.length;
  return `<div class="panel"><h3>Ban someone</h3><p class="sub">This also blocks every device they have logged in from.</p>
    <div class="row"><div><label>Discord user ID *</label><input id="b_id" placeholder="e.g. 123456789012345678" inputmode="numeric"></div><div><label>Length</label><select id="b_len">${RC_LEN.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div></div>
    <label>Reason * (they will see this)</label><input id="b_reason" maxlength="200" list="rc_why">${rcWhy}
    <label class="rc_c"><input id="b_fp" type="checkbox" checked><span>Also block matching hardware <span class="mu">(stronger, but can catch someone with an identical device)</span></span></label>
    <p>${rcBtn("ban", "Ban")}</p></div>
   ${rcBansOk ? `<div class="panel"><div class="hl"><h3 id="rc_bn">Bans (${on.length})</h3><input id="rc_q" placeholder="Search name, ID or reason" aria-label="Search bans"></div><p class="sub">${old ? old + " ended ban" + (old > 1 ? "s are" : " is") + " listed too." : "Bans marked Discord were made in the Discord server and end when the person is unbanned there."}</p>
    <div id="rc_bans">${bansTable(list)}</div></div>` : rcAllow("The ban list")}`;
}
let rcAll = false;
function bansTable(list) {
  const q = ($("#rc_q") && $("#rc_q").value || "").trim().toLowerCase(), hit = list.filter((b) => !q || [b.name, b.user_id, b.reason, b.by_name].some((x) => String(x || "").toLowerCase().includes(q))), show = rcAll ? hit : hit.slice(0, 50);
  return `<table class="tbl"><tr><th>User</th><th>Reason</th><th>Ends</th><th>Issued</th><th></th></tr>${show.map((b) => `<tr><td><b>${esc(b.name || "Unknown name")}</b><br><span class="mu">${esc(b.user_id)}</span></td><td>${esc(b.reason || "None given")}</td><td>${b.until ? (banOn(b) ? esc(rcDate(b.until)) : '<span class="tag g">Ended</span>') : "Permanent"}</td><td>${rcSrc(b.src)} ${esc(b.by_name || "")}<br><span class="mu">${esc(rcDate(b.created))}</span></td><td style="text-align:right">${rcBtn("unban", "Unban", "s", b.user_id)}</td></tr>`).join("") || `<tr><td class="mu" colspan="5">${q ? "Nothing matches that search." : "Nobody is banned."}</td></tr>`}</table>${hit.length > show.length ? `<p>${rcBtn("allbans", "Show all " + hit.length, "s")}</p>` : ""}`;
}

// ---- warnings ----
const wnItems = (d) => Object.entries(d && d.items || {}).map(([id, x]) => ({ id, ...x })).filter((x) => x && x.at).sort((a, b) => b.at - a.at);
const wnOn = (d) => wnItems(d).filter((x) => x.on !== false);
let WN = null, wnLive = null;
function warnPanel() {
  return `<div class="panel"><h3>Warn someone</h3><p class="sub">They see it right away if the site is open, or the next time they open it. Three or more active warnings are marked, so you can decide what happens next.</p>
    <div class="row"><div><label>Discord user ID *</label><input id="w_id" placeholder="e.g. 123456789012345678" inputmode="numeric"></div><div><label>Name</label><input id="w_name" maxlength="80"></div></div>
    <label>Reason * (they will see this)</label><input id="w_r" maxlength="200" list="rc_why">${rcWhy}<p>${rcBtn("warn", "Give warning")}</p></div><div id="rc_w">${LOADER()}</div>`;
}
async function warnLoad() {                                           // also one listener, so new warnings appear by themselves
  if (!$("#rc_w")) return;
  if (wnLive && WN) return warnDraw();
  const bad = (e) => { wnLive = null; WN = null; const b = $("#rc_w"); if (b) b.innerHTML = e && e.code === "permission-denied" ? rcAllow("Warnings") : `<div class="panel"><p class="mu">${esc(fe(e))}</p></div>`; };
  try { await authed(); if (wnLive) wnLive(); wnLive = db.collection("warnings").orderBy("updated", "desc").limit(50).onSnapshot((q) => { WN = q.docs.map((d) => ({ id: d.id, ...d.data() })); warnDraw(); }, bad); } catch (e) { bad(e); }
}
function warnDraw() {
  const box = $("#rc_w"); if (!box) return;
  box.innerHTML = `<div class="panel"><h3>Recent warnings</h3><p class="sub">The 50 people warned most recently. This list updates by itself. Use Lookup for anyone else.</p><table class="tbl"><tr><th>User</th><th>Active</th><th>Warnings</th></tr>${WN.map((d) => { const n = wnOn(d).length; return `<tr><td><b>${esc(d.name || "Unknown name")}</b><br><span class="mu">${esc(d.id)}</span></td><td><span class="tag ${n > 2 ? "r" : n ? "a" : "g"}">${n}</span></td><td>${wnList(d, true)}</td></tr>`; }).join("") || '<tr><td class="mu" colspan="3">Nobody has been warned.</td></tr>'}</table></div>`;
}
const wnList = (d, staff) => `<ul class="wn">${wnItems(d).map((x) => `<li class="${x.on === false ? "off" : ""}"><div><b>${esc(x.r || "No reason given")}</b><br><span class="mu">${esc(rcDate(x.at))}${staff && x.by ? " by " + esc(x.by) : ""}${x.src === "discord" ? ", from Discord" : ""}${x.on === false ? ", removed" : ""}</span></div>${staff && x.on !== false ? rcBtn("unwarn", "Remove", "s", d.id + ":" + x.id) : ""}</li>`).join("")}</ul>`;
async function warnLookup(id) {                                      // inside the staff Lookup page
  const box = $("#lk_w"); if (!box) return;
  try { const d = await db.collection("warnings").doc(id).get(); box.innerHTML = `<div class="panel"><h3>Warnings</h3>${d.exists && wnItems(d.data()).length ? wnList({ id, ...d.data() }, true) : '<p class="mu" style="margin:0">No warnings.</p>'}</div>`; }
  catch (e) { box.innerHTML = e && e.code === "permission-denied" ? rcAllow("Warnings") : ""; }
}
let MYW;
async function myWarnings() {                                        // your own; needs your bank account in this browser, which proves who you are
  if (!S.user) return null;
  try { await authed(); const d = await db.collection("warnings").doc(S.user.id).get(); MYW = d.exists ? d.data() : null; } catch (e) { MYW = null; }
  return MYW;
}
let wnStop = null;
async function warnNotice() {                                        // listens while the site is open, so a new warning pops up right away
  if (!S.user || wnStop) return;
  try { await authed(); } catch (e) { return; }
  wnStop = db.collection("warnings").doc(S.user.id).onSnapshot((d) => { MYW = d.exists ? d.data() : null; warnPop(); }, () => { wnStop = null; });   // refused = no bank account in this browser
}
function warnPop() {
  const d = MYW, l = d ? wnOn(d).filter((x) => x.at > (d.seen || 0)) : []; if ($("#wnbox")) $("#wnbox").remove(); if (!l.length || BANNED) return;
  document.body.insertAdjacentHTML("beforeend", `<div id="wnbox" role="dialog" aria-modal="true" aria-labelledby="wn_h"><div class="card"><h2 id="wn_h">${l.length > 1 ? "You have " + l.length + " new warnings" : "You have a new warning"}</h2>${wnList({ items: Object.fromEntries(l.map((x) => [x.id, x])) })}<p class="mu">More warnings can lead to a ban. If you think this is a mistake, contact the staff team on Discord.</p><button class="btn" type="button" data-rc="seen">I understand</button></div></div>`);
  $("#wnbox .btn").focus();
}
const myWarnPanel = () => { const n = MYW ? wnOn(MYW).length : 0; return n ? `<div class="panel alert"><h3>${n} active warning${n > 1 ? "s" : ""}</h3>${wnList(MYW)}</div>` : ""; };

// ---- driver licenses ----
const LC_CLS = { std: "Standard", learner: "Learner", com: "Commercial" };
function licInfo(r) {
  const back = !!r && r.status === "inactive" && !!r.until && r.until <= Date.now(), ok = !r || r.status !== "inactive" || back;     // a suspension with an end date ends by itself
  return { ok, label: ok ? "Active" : r.kind === "revoked" ? "Revoked" : r.kind === "suspended" ? "Suspended" : "Inactive", until: ok ? 0 : r.until || 0, cls: LC_CLS[r && r.cls] || "Standard", hr: !!r && Array.isArray(r.flags) && r.flags.includes("hr"), note: r && r.note || "", hist: r && Array.isArray(r.hist) ? r.hist : [] };
}
const licPlate = '<div class="lc_p" role="img" aria-label="High risk driver plate"><small>STILTON CITY</small><b>HIGH RISK</b><small>DRIVER</small></div>';
const licHist = (i) => i.hist.length ? `<div class="panel"><h3>History</h3><table class="tbl"><tr><th>Change</th><th>By</th><th>When</th></tr>${i.hist.map((h) => `<tr><td>${esc(h.t)}</td><td>${esc(h.by || "")}</td><td class="mu">${esc(rcDate(h.at))}</td></tr>`).join("")}</table></div>` : "";
function licCard(r, id, name) {
  const i = licInfo(r), f = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  return `<div class="lc ${i.ok ? "" : "no"}"><div class="lc_h"><b>Driver license</b><span>Republic of Stilton</span></div><div class="lc_b"><dl>${f("Name", esc(name || "Unknown"))}${f("License number", esc(id))}${f("Class", i.cls)}${f("Status", `<b class="${i.ok ? "good" : "badc"}">${i.label}</b>${i.until ? " until " + esc(rcDate(i.until)) : ""}`)}${i.note ? f("Note", esc(i.note)) : ""}</dl>${i.hr ? licPlate : ""}</div></div>`;
}
const licPortal = (r) => { const i = licInfo(r); return `${licCard(r, S.user.id, S.user.name)}
  ${i.hr ? '<div class="panel"><h3>You are a high risk driver</h3><p class="sub" style="margin:0">Your vehicle must show the High Risk Driver plate. Police see this on your record. Only staff can remove it.</p></div>' : ""}
  <div class="panel"><h3>${i.ok ? "You are allowed to drive" : "You are not allowed to drive"}</h3><p class="sub" style="margin:0">${i.ok ? "Everyone starts with an active license. Staff manage licenses and can suspend or revoke them." : i.until ? "Your license comes back by itself when the suspension ends." : "Staff must restore your license before you can drive again. If you think this is a mistake, contact them on Discord."}</p></div><div id="my_vh"></div>${licHist(i)}`; };
let LC = [];
function licPanel(list) {
  LC = list;
  return `<div class="panel"><h3>Edit a license</h3><p class="sub">Everyone starts with an active Standard license. Enter an ID and press Load to change it.</p>
    <div class="row"><div><label>Discord user ID *</label><input id="lc_id" inputmode="numeric" placeholder="e.g. 123456789012345678"></div><div><label>&nbsp;</label>${rcBtn("licload", "Load", "s")}</div></div><div id="lc_f"></div></div>
   <div class="panel"><h3>Changed by staff (${list.length})</h3><table class="tbl"><tr><th>User</th><th>Status</th><th>Class</th><th>Note</th><th>Updated</th><th></th></tr>${list.map((t) => { const i = licInfo(t); return `<tr><td>${t.name ? `<b>${esc(t.name)}</b><br>` : ""}<span class="mu">${esc(t.id)}</span></td><td><span class="tag ${i.ok ? "g" : "r"}">${i.label}</span>${i.hr ? ' <span class="tag a">High risk</span>' : ""}${i.until ? `<br><span class="mu">until ${esc(rcDate(i.until))}</span>` : ""}</td><td>${i.cls}</td><td>${esc(i.note)}</td><td class="mu">${esc(rcDate(t.updated))}<br>${esc(t.by_name || "")}</td><td style="text-align:right;white-space:nowrap">${rcBtn("licload", "Edit", "s", t.id)} <button class="btn s" type="button" onclick="fillTicket('${safeId(t.id)}')">Ticket</button></td></tr>`; }).join("") || '<tr><td colspan="6" class="mu">Nobody has had their license changed.</td></tr>'}</table></div>`;
}
let LCE = null;                                                      // the license being edited
const LC_ST = [["active", "Active"], ["suspended", "Suspended"], ["revoked", "Revoked"]];
function licForm() {
  const { id, r, name } = LCE, i = licInfo(r), st = i.ok ? "active" : r.kind || "suspended", opt = (l, v) => l.map(([k, t]) => `<option value="${k}" ${k === v ? "selected" : ""}>${t}</option>`).join("");
  $("#lc_f").innerHTML = `${licCard(r, id, name)}<div class="row"><div><label>Status</label><select id="lc_st">${opt(LC_ST, st)}</select></div><div id="lc_lw"><label>Suspended for</label><select id="lc_len">${i.until ? '<option value="keep">Keep the current end date</option>' : ""}<option value="0">Until staff restore it</option>${opt(RC_LEN.slice(1), "")}</select></div><div><label>Class</label><select id="lc_cls">${opt(Object.entries(LC_CLS), r && r.cls || "std")}</select></div><div><label>Name</label><input id="lc_name" maxlength="80" value="${esc(name || "")}"></div></div>
    <label class="rc_c"><input id="lc_hr" type="checkbox" ${i.hr ? "checked" : ""}><span>High risk driver plate <span class="mu">(shows on their license and when police look them up)</span></span></label>
    <label>Note (they will see this)</label><input id="lc_note" maxlength="100" value="${esc(i.note)}" placeholder="e.g. Three reckless driving tickets"><p>${rcBtn("licsave", "Save license")}</p>`;
  licLen();
}
const licLen = () => { const w = $("#lc_lw"); if (w) w.style.display = $("#lc_st").value === "suspended" ? "" : "none"; };

// ---- vehicles: vehicles/<plate> {owner, owner_id, vehicle, old, status, posted, updated}. Staff bring the registry in as a CSV file. ----
const VH_KEYS = { "new plate": "plate", status: "status", owner: "owner", vehicle: "vehicle", "old plate": "old", posted: "posted" };      // notes and prices stay in the sheet
const vhPlate = (t) => String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12), vhOk = (p) => /^[A-Z0-9]{2,12}$/.test(p);
let VH = null, vhStop = null, vhNew = null, VR = [], vrStop = null;
function csvRows(t) {
  const out = [[]]; let c = "", q = false; t = t.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) { const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; }
    else if (x === '"') q = true; else if (x === ",") { out[out.length - 1].push(c); c = ""; } else if (x === "\n") { out[out.length - 1].push(c.replace(/\r$/, "")); c = ""; out.push([]); } else c += x; }
  out[out.length - 1].push(c); return out.filter((r) => r.some((x) => x.trim()));
}
function vhParse(text) {
  const [head, ...rows] = csvRows(text), col = (head || []).map((h) => VH_KEYS[h.trim().toLowerCase()]), seen = new Set(), list = []; let skipped = 0;
  if (!["plate", "owner", "vehicle"].every((k) => col.includes(k))) throw new Error("This file needs the columns New Plate, Owner and Vehicle. In Google Sheets use File, Download, Comma-separated values.");
  for (const r of rows) { const v = {}; col.forEach((k, i) => { if (k) v[k] = rcCut(r[i], 80); }); v.plate = vhPlate(v.plate);
    if (!vhOk(v.plate) || /^denied$/i.test(v.status || "") || seen.has(v.plate)) { skipped++; continue; } seen.add(v.plate); list.push(v); }
  return { list, skipped };
}
const vhDoc = (v) => ({ owner: rcCut(v.owner, 80), owner_id: v.owner_id || "", vehicle: rcCut(v.vehicle, 80), old: /^none$/i.test(v.old || "") ? "" : rcCut(v.old, 30), status: /^waiting$/i.test(v.status || "") ? "waiting" : "registered", posted: rcCut(v.posted, 20), updated: Date.now() });
const vhTag = (v) => v.status === "waiting" ? '<span class="tag a">Not approved yet</span>' : '<span class="tag g">Registered</span>';
async function vhLoad() {                                            // one listener: read once, then only changes
  if (vhStop && VH) return VH; await authed(); if (vhStop) vhStop();
  return new Promise((done, fail) => { let first = true;
    vhStop = db.collection("vehicles").onSnapshot((q) => { VH = q.docs.map((d) => ({ plate: d.id, ...d.data() })).sort((a, b) => a.plate.localeCompare(b.plate, "en", { numeric: true })); if (first) { first = false; done(VH); } else if ($("#vh_l")) vhTable(); }, (e) => { vhStop = null; VH = null; if (first) { first = false; fail(e); } }); });
}
const vrLink = (v) => /^https:\/\/discord\.com\/channels\/[\d/]+$/.test(v.link || "") ? `<a href="${esc(v.link)}" target="_blank" rel="noopener noreferrer">Open the post</a>` : "";
function vrDraw() {                                                  // posted in Discord, not in the sheet yet
  const b = $("#vr_l"); if (!b) return;
  b.innerHTML = VR.length ? `<div class="panel"><h3>New registrations from Discord (${VR.length})</h3><p class="sub">These leave this list when they get a plate in the sheet.</p><table class="tbl"><tr><th>Post</th><th>Owner</th><th>Tag</th><th>Posted</th></tr>${VR.map((v) => `<tr><td><b>${esc(v.title)}</b>${v.text ? `<br><span class="mu">${esc(v.text.slice(0, 200))}</span>` : ""}<br>${vrLink(v)}</td><td>${esc(v.owner)}<br><span class="mu">${esc(v.owner_id)}</span></td><td>${v.tag ? `<span class="tag a">${esc(v.tag)}</span>` : ""}</td><td class="mu">${esc(v.posted)}</td></tr>`).join("")}</table></div>` : "";
}
function vrStart() { if (vrStop) return vrDraw(); vrStop = db.collection("vreg").limit(60).onSnapshot((q) => { VR = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.posted).localeCompare(String(a.posted)) || b.id.localeCompare(a.id)); vrDraw(); }, () => { vrStop = null; }); }
async function vhOf(id, name) {                                      // by Discord ID, or by the name in the registry while no ID is set
  const c = db.collection("vehicles"), [a, b] = await Promise.all([c.where("owner_id", "==", id).limit(30).get(), name ? c.where("owner", "==", name).limit(30).get() : { docs: [] }]);
  return [...a.docs, ...b.docs.filter((d) => !d.data().owner_id)].map((d) => ({ plate: d.id, ...d.data() }));
}
const vhMine = (l) => l.length ? `<div class="panel"><h3>Vehicles (${l.length})</h3><table class="tbl"><tr><th>Plate</th><th>Vehicle</th><th>Status</th></tr>${l.map((v) => `<tr><td><b>${esc(v.plate)}</b></td><td>${esc(v.vehicle)}</td><td>${vhTag(v)}</td></tr>`).join("")}</table></div>` : "";
async function vhInto(sel, id, name) { try { const [l, w] = await Promise.all([vhOf(id, name), db.collection("vreg").where("owner_id", "==", id).limit(20).get().then((q) => q.docs.map((d) => d.data())).catch(() => [])]), b = $(sel); if (b) b.innerHTML = vhMine(l) + (w.length ? `<div class="panel"><h3>Waiting for a plate (${w.length})</h3><table class="tbl"><tr><th>Post</th><th>Status</th><th>Posted</th></tr>${w.map((v) => `<tr><td><b>${esc(v.title)}</b></td><td>${esc(v.tag || "New")}</td><td class="mu">${esc(v.posted)}</td></tr>`).join("")}</table></div>` : ""); } catch (e) { console.warn("vehicles", e); } }
async function vhPerson(id, name) { if (!name) try { const d = await db.collection("devices").doc(id).get(); name = d.exists ? d.data().name : ""; } catch (e) {} await vhInto("#er_vh", id, name); }
function vhPanel() {
  return `<div id="vr_l"></div><details class="panel"><summary>Import the sheet by hand</summary><p class="sub">Spectre reads the sheet every few minutes, so you only need this if the bot is off. In Google Sheets choose File, Download, Comma-separated values, then pick that file here. Notes, prices and denied vehicles are not copied.</p>
    <input id="vh_f" type="file" accept=".csv,text/csv" aria-label="Registry CSV file"><div id="vh_i"></div></details>
   <div class="panel"><h3>Add or change a vehicle</h3><div class="row"><div><label>Plate *</label><input id="vh_p" maxlength="12" placeholder="e.g. SC0128"></div><div><label>Vehicle *</label><input id="vh_v" maxlength="80" placeholder="e.g. 2015 Honda Civic"></div><div><label>Owner name *</label><input id="vh_o" maxlength="80"></div><div><label>Owner Discord ID</label><input id="vh_d" inputmode="numeric"></div></div>
    <label class="rc_c"><input id="vh_all" type="checkbox"><span>Use this Discord ID for all vehicles of this owner</span></label><p>${rcBtn("vhsave", "Save vehicle")}</p></div>
   <div class="panel"><div class="hl"><h3>Vehicles</h3><input id="vh_q" class="rc_s" placeholder="Search plate, owner or vehicle" aria-label="Search vehicles"></div><div id="vh_l">${LOADER()}</div></div>`;
}
function vhTable() {
  const q = $("#vh_q").value.trim().toLowerCase(), hit = VH.filter((v) => !q || [v.plate, v.owner, v.owner_id, v.vehicle, v.old].some((x) => String(x || "").toLowerCase().includes(q)));
  $("#vh_l").innerHTML = `<table class="tbl"><tr><th>Plate</th><th>Vehicle</th><th>Owner</th><th>Status</th><th></th></tr>${hit.slice(0, 60).map((v) => `<tr><td><b>${esc(v.plate)}</b>${v.old ? `<br><span class="mu">was ${esc(v.old)}</span>` : ""}</td><td>${esc(v.vehicle)}</td><td>${esc(v.owner)}<br><span class="mu">${esc(v.owner_id || "No Discord ID")}</span></td><td>${vhTag(v)}</td><td style="text-align:right;white-space:nowrap">${rcBtn("vhedit", "Edit", "s", v.plate)} ${rcBtn("vhdel", "Remove", "s", v.plate)}</td></tr>`).join("") || `<tr><td colspan="5" class="mu">${q ? "Nothing matches that search." : "No vehicles yet."}</td></tr>`}</table>${hit.length > 60 ? `<p class="mu">Showing 60 of ${hit.length}. Search to find the rest.</p>` : ""}`;
}
async function vhShow() { try { await vhLoad(); vrStart(); if ($("#vh_l")) vhTable(); } catch (e) { if ($("#vh_l")) $("#vh_l").innerHTML = `<p class="mu">${esc(e && e.code === "permission-denied" ? "Publish the newest database rules first." : fe(e))}</p>`; } }
async function lookPlate() {                                         // police
  const typed = rcCut($("#lp_pl").value, 30), p = vhPlate(typed), a = $("#erdata"); if (!vhOk(p)) return say("Enter a plate");
  a.innerHTML = LOADER();
  try {
    await authed(); let l = []; const d = await db.collection("vehicles").doc(p).get();
    if (d.exists) l = [{ plate: d.id, ...d.data() }]; else l = (await db.collection("vehicles").where("old", "==", typed).limit(5).get()).docs.map((x) => ({ plate: x.id, ...x.data() }));
    if (!l.length) { a.innerHTML = `<div class="panel alert"><h3>${esc(typed.toUpperCase())} is not registered</h3><p class="sub" style="margin:0">No vehicle has this plate. Check the spelling before you act on it.</p></div>`; return; }
    const lic = await Promise.all(l.map((v) => v.owner_id ? db.collection("licenses").doc(v.owner_id).get().then((x) => licInfo(x.exists ? x.data() : null)) : null));
    a.innerHTML = l.map((v, n) => { const i = lic[n]; return `<div class="panel"><h3>${esc(v.plate)}</h3>${v.plate !== p ? `<p class="sub">Found by its old plate. It should show ${esc(v.plate)} now.</p>` : ""}<dl class="vh"><div><dt>Vehicle</dt><dd>${esc(v.vehicle)}</dd></div><div><dt>Owner</dt><dd>${esc(v.owner)}</dd></div><div><dt>Status</dt><dd>${vhTag(v)}</dd></div>${v.old ? `<div><dt>Old plate</dt><dd>${esc(v.old)}</dd></div>` : ""}<div><dt>Owner license</dt><dd>${i ? `<b class="${i.ok ? "good" : "badc"}">${i.label}</b>` : "Unknown, staff have not linked a Discord ID"}</dd></div></dl>${i && i.hr ? licPlate : ""}${v.owner_id ? `<p><button class="btn s" type="button" onclick="showPerson('${safeId(v.owner_id)}','')">Open owner</button></p>` : ""}</div>`; }).join("");
  } catch (e) { a.innerHTML = `<div class="panel"><p class="mu">${esc(fe(e))}</p></div>`; }
}

const RCACT = {
  async vhimport() {
    const { list } = vhNew, old = new Map((await vhLoad()).map((v) => [v.plate, v])), ids = new Map(VH.filter((v) => v.owner_id).map((v) => [v.owner, v.owner_id])), out = list.map((v) => [v.plate, vhDoc({ ...v, owner_id: old.has(v.plate) && old.get(v.plate).owner === v.owner ? old.get(v.plate).owner_id : ids.get(v.owner) || "" })]).filter(([p, d]) => { const o = old.get(p); return !o || ["owner", "owner_id", "vehicle", "old", "status", "posted"].some((k) => o[k] !== d[k]); });
    if (!out.length) return say("The site already matches this file");
    for (let i = 0; i < out.length; i += 200) await staffWrite("vh_all", (b) => out.slice(i, i + 200).forEach(([p, d]) => b.set(db.collection("vehicles").doc(p), d)));
    vhNew = null; $("#vh_i").innerHTML = ""; $("#vh_f").value = ""; await vhShow(true); say(`${out.length} vehicle${out.length > 1 ? "s" : ""} added or updated.`);
  },
  async vhsave() {
    const p = vhPlate($("#vh_p").value), vehicle = rcCut($("#vh_v").value, 80), owner = rcCut($("#vh_o").value, 80), t = $("#vh_d").value.trim(), id = rcId(t);
    if (!vhOk(p) || !vehicle || !owner) return say("Enter the plate, vehicle and owner"); if (t && !id) return say("That Discord ID is not right");
    const o = (await vhLoad()).find((v) => v.plate === p), rest = $("#vh_all").checked && id ? VH.filter((v) => v.owner === owner && v.plate !== p && v.owner_id !== id) : [];
    if (o && !confirm(`${p} already exists (${o.vehicle}, ${o.owner}). Change it?`)) return;
    const put = (b, v) => { const { plate, ...d } = v; b.set(db.collection("vehicles").doc(plate), { ...vhDoc(d), status: d.status || "registered" }); };
    await staffWrite("vh_all", (b) => { put(b, { ...(o || {}), plate: p, vehicle, owner, owner_id: id }); rest.forEach((v) => put(b, { ...v, owner_id: id })); });
    ["p", "v", "o", "d"].forEach((k) => { $("#vh_" + k).value = ""; }); $("#vh_all").checked = false; await vhShow(true); say(`Saved ${p}${rest.length ? " and " + rest.length + " more of " + owner : ""}.`);
  },
  async vhedit(p) { const v = VH.find((x) => x.plate === p); $("#vh_p").value = v.plate; $("#vh_v").value = v.vehicle; $("#vh_o").value = v.owner; $("#vh_d").value = v.owner_id; $("#vh_p").scrollIntoView({ block: "center" }); },
  async vhdel(p) { if (!confirm("Remove " + p + " from the website's registry?")) return; await staffWrite("vh_all", (b) => b.delete(db.collection("vehicles").doc(p))); await vhShow(true); say("Removed."); },
  async allow() { const u = await authed(); await staffWrite("ma_" + u.uid, (b) => b.set(db.collection("modAccess").doc(u.uid), { role: "staff", name: rcCut(S.user.name, 80), discord: S.user.id, at: Date.now() })); say("This browser can now read staff records."); await mod(); },
  async ban() {
    const id = rcId($("#b_id").value), reason = rcCut($("#b_reason").value, 200), days = Number($("#b_len").value) || 0;
    if (!id) return say("Enter their Discord user ID (right-click the user, Copy User ID)");
    if (id === S.user.id) return say("You cannot ban yourself");
    if (!reason) return say("Enter a reason. They will see it.");
    if (!confirm(`Ban ${id} ${days ? "for " + days + " day" + (days > 1 ? "s" : "") : "permanently"}?\n\nReason: ${reason}`)) return;
    let ids = [], name = "";
    try { const d = await db.collection("devices").doc(id).get(); if (d.exists) { name = String(d.data().name || ""); ids = (d.data().ids || []).filter((x) => $("#b_fp").checked || !String(x).startsWith("f:")).slice(0, 20); } } catch (e) {}
    const now = Date.now();
    await staffWrite("u_" + id, (b) => b.set(db.collection("bans").doc("u_" + id), { type: "user", user_id: id, name: name.slice(0, 80), reason, by: S.user.id, by_name: S.user.name.slice(0, 80), created: now, until: days ? now + days * rcDay : 0, devices: ids }));
    say(`Banned. ${ids.length} known device${ids.length === 1 ? "" : "s"} also blocked.`); await mod();
  },
  async unban(id) {
    const b = (window.__bans || []).find((x) => x.user_id === id);
    if (!confirm("Unban " + (b && b.name || id) + " on the website?" + (b && b.src === "discord" ? "\n\nThis ban came from Discord. They stay banned there until someone unbans them in Discord." : ""))) return;
    await staffWrite("u_" + id, (t) => t.delete(db.collection("bans").doc("u_" + id))); say("Unbanned."); await mod();
  },
  async allbans() { rcAll = true; $("#rc_bans").innerHTML = bansTable(window.__bans || []); },
  async warn() {
    const id = rcId($("#w_id").value), r = rcCut($("#w_r").value, 200); let name = rcCut($("#w_name").value, 80);
    if (!id) return say("Enter their Discord user ID (right-click the user, Copy User ID)");
    if (!r) return say("Enter a reason. They will see it.");
    if (!confirm("Warn " + (name || id) + "?\n\nReason: " + r)) return;
    const old = (WN || []).find((d) => d.id === id); if (!name) name = old && old.name || "";
    if (!name) try { const d = await db.collection("devices").doc(id).get(); if (d.exists) name = rcCut(d.data().name, 80); } catch (e) {}
    const now = Date.now(), k = "s" + newId("warnings");
    await staffWrite("wn_" + id, (b) => b.set(db.collection("warnings").doc(id), { name, updated: now, items: { [k]: { r, by: rcCut(S.user.name, 80), at: now, src: "site", on: true } } }, { merge: true }));
    say("Warning given."); $("#w_id").value = $("#w_name").value = $("#w_r").value = "";
  },
  async unwarn(a) {
    const [id, k] = a.split(":"); if (!confirm("Remove this warning? It stays in their history, marked as removed.")) return;
    await staffWrite("wn_" + id, (b) => b.set(db.collection("warnings").doc(id), { updated: Date.now(), items: { [k]: { on: false } } }, { merge: true }));
    say("Warning removed."); if (!$("#rc_w")) await warnLookup(id);
  },
  async seen() { $("#wnbox").remove(); try { await db.collection("warnings").doc(S.user.id).update({ seen: Math.max(Date.now(), ...wnOn(MYW).map((x) => x.at)) }); } catch (e) { console.warn("warning not marked as seen", e); } },
  async licload(id) {
    id = rcId(id || $("#lc_id").value); if (!id) return say("Enter their Discord user ID"); $("#lc_id").value = id;
    const d = await db.collection("licenses").doc(id).get(), r = d.exists ? d.data() : null; let name = r && r.name || "";
    if (!name) try { const v = await db.collection("devices").doc(id).get(); if (v.exists) name = rcCut(v.data().name, 80); } catch (e) {}
    LCE = { id, r, name }; licForm(); $("#lc_id").scrollIntoView({ block: "center" });
  },
  async licsave() {
    const { id, r } = LCE, was = licInfo(r), st = $("#lc_st").value, len = $("#lc_len").value, hr = $("#lc_hr").checked, cls = $("#lc_cls").value, now = Date.now(), note = rcCut($("#lc_note").value, 100);
    if (rcId($("#lc_id").value) !== id) return say("The ID changed. Press Load first.");
    const until = st !== "suspended" ? 0 : len === "keep" ? r && r.until || 0 : Number(len) ? now + Number(len) * rcDay : 0, label = LC_ST.find((x) => x[0] === st)[1], ch = [];
    if (label !== was.label || until !== was.until) ch.push(label + (until ? " until " + rcDate(until) : ""));
    if (LC_CLS[cls] !== was.cls) ch.push("Class: " + LC_CLS[cls]);
    if (hr !== was.hr) ch.push(hr ? "High risk plate added" : "High risk plate removed");
    if (note !== was.note) ch.push(note ? "Note: " + note : "Note removed");
    const name = rcCut($("#lc_name").value, 80); if (!ch.length && name === (r && r.name || "")) return say("Nothing has changed");
    if (!confirm("Save this license?\n\n" + (ch.join("\n") || "Name: " + name))) return;
    const by = rcCut(S.user.name, 80), hist = ch.length ? [{ t: ch.join(", ").slice(0, 200), by, at: now }, ...was.hist].slice(0, 12) : was.hist;
    await staffWrite("l_" + id, (b) => b.set(db.collection("licenses").doc(id), { status: st === "active" ? "active" : "inactive", kind: st === "active" ? "" : st, until, cls, flags: hr ? ["hr"] : [], note, name, by: S.user.id, by_name: by, updated: now, hist }));
    say("License saved."); await mod();
  },
};
let rcBusy = false;
document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("[data-rc]"); if (!b || rcBusy || !S.user) return; e.preventDefault(); rcBusy = true; b.disabled = true;
  try { await RCACT[b.dataset.rc](b.dataset.arg); } catch (x) { console.error("records", x); rcFail(x); } finally { rcBusy = false; b.disabled = false; }
});
document.addEventListener("change", async (e) => {
  if (e.target.id !== "vh_f" || !e.target.files[0]) return; const f = e.target.files[0], box = $("#vh_i"); vhNew = null;
  try { if (f.size > 2e6) throw new Error("That file is too big to be the registry"); vhNew = vhParse(await f.text()); if (!vhNew.list.length) throw new Error("No vehicles with a plate in this file");
    box.innerHTML = `<p><b>${vhNew.list.length} vehicles found.</b> ${vhNew.skipped ? vhNew.skipped + " denied or without a plate are left out." : ""}</p><p>${rcBtn("vhimport", "Import")}</p>`; } catch (x) { box.innerHTML = `<p class="badc">${esc(x.message)}</p>`; }
});
document.addEventListener("input", (e) => { if (e.target.id === "vh_q" && VH) vhTable(); if (e.target.id === "rc_q") { rcAll = false; $("#rc_bans").innerHTML = bansTable(window.__bans || []); } if (e.target.id === "lc_st") licLen(); });
(function () {
  const e = document.createElement("style");
  e.textContent = `.bn{max-width:680px;margin:clamp(12px,5vh,56px) auto;background:var(--panel);border:1px solid var(--bd);border-radius:12px;overflow:hidden}.bn .bn_h{padding:28px 32px 22px;border-top:4px solid #e11d2e}.bn .bn_h span{color:var(--mu);font-size:.85rem}.bn h2{margin:.25em 0 .35em;font-size:clamp(1.4rem,4vw,1.9rem);text-transform:none;letter-spacing:0}.bn .bn_h p,.bn .bn_f p{margin:0}.bn .bn_f{padding:22px 32px 28px;color:var(--mu)}.bn .bn_f h3{color:var(--tx);margin:0 0 .4em}.bn .bn_f p+p{margin-top:.8em}
.bn dl{margin:0;border-block:1px solid var(--bd)}.bn dl div{display:grid;grid-template-columns:9em 1fr;gap:12px;padding:12px 32px}.bn dl div+div{border-top:1px solid var(--bd)}.bn dt,.lc dt{color:var(--mu)}.bn dd,.lc dd{margin:0;overflow-wrap:anywhere}
.rc_c{display:flex!important;gap:10px;align-items:flex-start;text-transform:none!important;letter-spacing:0!important;font-size:.95rem!important;margin:14px 0}.rc_c input{width:18px!important;height:18px;margin:2px 0 0;flex:none;accent-color:#e11d2e}details.panel summary{cursor:pointer;font-weight:600}details.panel[open] summary{margin-bottom:.6em}#rc_q,.rc_s{max-width:280px}#vh_f{padding:10px}.vh{margin:0 0 14px}.vh div{display:grid;grid-template-columns:9em 1fr;gap:12px;padding:5px 0}.vh dt{color:var(--mu)}.vh dd{margin:0}
.wn{list-style:none;margin:0;padding:0}.wn li{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:8px 0}.wn li+li{border-top:1px solid var(--bd)}.wn .off b{text-decoration:line-through;font-weight:400;color:var(--mu)}.wn div{overflow-wrap:anywhere}
#wnbox{position:fixed;inset:0;z-index:2100;background:rgba(3,8,20,.78);display:grid;place-items:center;padding:16px;overflow:auto}#wnbox .card{max-width:520px;width:100%;margin:0}
#lc_f .lc{margin-top:18px}.st:not(.pt) .st-head{flex-wrap:wrap;row-gap:10px}.st:not(.pt) .st-tabs{order:3;flex:1 0 100%}.st:not(.pt) .st-r{margin-left:auto}
.lc{max-width:620px;margin:0 0 18px;border:1px solid var(--bd);border-radius:12px;background:var(--panel2);overflow:hidden}.lc .lc_h{display:flex;justify-content:space-between;gap:12px;align-items:baseline;padding:12px 20px;background:#1d4ed8;color:#fff}.lc.no .lc_h{background:#8f1522}.lc .lc_h b{font-size:1.1rem}.lc .lc_h span{font-size:.85rem}.lc_b{display:flex;gap:20px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:16px 20px}.lc dl{margin:0;display:grid;gap:8px;flex:1 1 260px}.lc dl div{display:grid;grid-template-columns:8.5em 1fr;gap:10px}
.lc_p{flex:none;width:210px;padding:9px 8px 10px;border:3px solid #111;border-radius:9px;background:#ffc400;color:#111;text-align:center;line-height:1.1;box-shadow:inset 0 0 0 2px #ffc400,inset 0 0 0 3px #111}.lc_p b{display:block;font-size:1.95rem;letter-spacing:.02em;font-weight:800}.lc_p small{font-weight:700;font-size:.72rem;letter-spacing:.06em}
@media(max-width:560px){.bn .bn_h,.bn .bn_f{padding-inline:20px}.bn dl div{padding-inline:20px;grid-template-columns:7em 1fr}.lc_p{margin:auto}}`;
  document.head.appendChild(e);
})();
