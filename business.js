/* Business tools: team and wages, hiring, and the job board. Uses the company bank accounts (c_<Discord ID>, then _2 to _5).
   Collections: businesses/{cid}, businesses/{cid}/private/team (owner only), businesses/{cid}/apps/{Discord ID}. */
const BZ_MAX = 40, BZ_JOBS = 6;
let BZ = null, JB = null, bzBusy = false, bzAt = "", bzCos = [];      // bzAt: the company in view
const bzCo = () => bzAt, bzRef = (c) => db.collection("businesses").doc(c || bzCo()), bzTeamRef = () => bzRef().collection("private").doc("team");
const bzList = (t) => { try { const l = JSON.parse(t || "[]"); return Array.isArray(l) ? l.filter((x) => x && typeof x === "object") : []; } catch { return []; } };
const bzCut = (t, n) => String(t == null ? "" : t).trim().replace(/\s+/g, " ").slice(0, n);
const bzJobs = (d) => bzList(d && d.jobs).slice(0, BZ_JOBS).map((j) => ({ t: bzCut(j.t, 40), p: bzCut(j.p, 40), d: bzCut(j.d, 200) })).filter((j) => j.t);
const bzErr = (e) => e && e.code === "permission-denied" ? "The database refused this. Staff may still need to publish the newest rules." : e && e.message || "Database error";
const bzPersonal = (id) => /^\d{15,25}$/.test(id);
// Does this person have a bank account? Someone else's account cannot be read, so "refused" means it exists.
async function bzHasBank(id) { try { return (await db.collection("accounts").doc(id).get()).exists; } catch (e) { if (e && e.code === "permission-denied") return true; throw e; } }
const bzBtn = (act, text, cls, arg) => `<button class="btn ${cls || ""}" data-bz="${act}"${arg != null ? ` data-arg="${esc(String(arg))}"` : ""}>${text}</button>`;

async function business() {
  const box = pv(), mine = () => PT_TAB === "biz" && document.body.contains(box);
  box.innerHTML = LOADER(1); BZ = null;
  let acct = null;
  try { await authed(); bzCos = await myCompanies(); }
  catch (e) {
    if (!mine()) return;
    box.innerHTML = `<div class="panel"><h3>Business</h3><p class="sub" style="margin:0">${esc(bzErr(e))}</p></div>`; return;
  }
  if (!mine()) return;
  const open = bzCos.filter((c) => !c.lock); acct = open.find((c) => c.id === bzAt) || open.find((c) => c.id === BK) || open[0]; bzAt = acct ? acct.id : "";
  if (!acct) {
    box.innerHTML = bzCos.length ? `<div class="panel"><h3>Business</h3><p class="sub">Your company account is linked to a different browser or was reset. Ask staff to unlink it, then claim it in the Bank tab.</p><button class="btn" onclick="ptTab('bank')">Go to the Bank tab</button></div>`
      : `<div class="panel"><h3>Start your business</h3><p class="sub">You need a company account first. With it you can save your team, pay everyone at once and post jobs.</p><button class="btn" onclick="ptTab('bank')">Open one in the Bank tab</button></div>`; return;
  }
  try {
    const [t, b, a] = await Promise.all([bzTeamRef().get(), bzRef().get(), bzRef().collection("apps").where("status", "==", "pending").limit(30).get()]);
    const td = t.exists ? t.data() : {};
    let run = null; try { run = JSON.parse(td.run || "null"); } catch {}
    BZ = { acct, team: bzList(td.team).filter((m) => bzPersonal(String(m.id))).slice(0, BZ_MAX), run: run && Array.isArray(run.items) && /^\w{10,40}$/.test(run.id) ? run : null,
      page: b.exists ? b.data() : null, apps: a.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => bzPersonal(x.id)).sort((x, y) => (x.created || 0) - (y.created || 0)) };
  } catch (e) { if (mine()) box.innerHTML = `<div class="panel alert"><h3>Business tools are not ready</h3><p class="sub" style="margin:0">${esc(bzErr(e))}</p></div>`; return; }
  if (mine()) bzDraw();
}

function bzDraw() {
  const { acct, team, page, apps, run } = BZ, jobs = bzJobs(page);
  if (jobs.length < BZ_JOBS) jobs.push({ t: "", p: "", d: "" });           // one empty row for the next job
  const open = bzCos.filter((c) => !c.lock);
  pv().innerHTML = `<div id="bz">${open.length > 1 ? `<p class="bz_co">${open.map((c) => bzBtn("company", esc(c.name), c.id === bzAt ? "" : "s", c.id)).join(" ")}</p>` : ""}${frozenNote(acct)}<div class="kpis"><div class="kpi"><div class="lbl">Company</div><div class="big" style="font-size:1.4em">${esc(acct.name)}</div><div class="mu">${esc(bzCo())}</div></div>
    <div class="kpi"><div class="lbl">Balance</div><div class="big">${SB(acct.bank)}</div><div class="mu">in the company account</div></div>
    <div class="kpi"><div class="lbl">Team</div><div class="big">${team.length}</div><div class="mu">${apps.length ? apps.length + " new application" + (apps.length > 1 ? "s" : "") : "no new applications"}</div></div></div>
  ${run ? `<div class="panel alert"><h3>A payday was not finished</h3><p class="sub">It stopped partway. Finishing it only pays the people who have not been paid yet.</p>${bzBtn("resume", "Finish payday")} ${bzBtn("dropRun", "Cancel the rest", "s")}</div>` : ""}
  ${apps.length ? `<div class="panel"><h3>Applications</h3><p class="sub">Hiring someone adds them to your team. Set their wage there.</p><table class="tbl"><tr><th>Who</th><th>Job</th><th>Message</th><th></th></tr>${apps.map((x) => `<tr><td><b>${esc(bzCut(x.name, 40))}</b><br><span class="mu">${esc(x.id)}</span></td><td>${esc(bzCut(x.job, 40))}</td><td>${esc(String(x.msg || "").slice(0, 400))}</td><td style="text-align:right;white-space:nowrap">${bzBtn("hire", "Hire", "", x.id)} ${bzBtn("decline", "Decline", "s", x.id)}</td></tr>`).join("")}</table></div>` : ""}
  <div class="panel"><h3>Team and wages</h3><p class="sub">Tick who to pay, check the amounts, then pay them all at once from the company account.</p>
   ${team.length ? `<table class="tbl"><tr><th><input type="checkbox" id="bz_all" checked aria-label="Select everyone"></th><th>Name</th><th>Role</th><th>Wage (SB)</th><th>Last paid</th><th></th></tr>${team.map((m, i) => `<tr data-i="${i}"><td><input type="checkbox" class="bz_c" checked aria-label="Pay ${esc(m.name)}"></td><td><b>${esc(m.name)}</b><br><span class="mu">${esc(m.id)}</span></td><td><input class="bz_r" maxlength="40" value="${esc(m.role || "")}" aria-label="Role"></td><td><input class="bz_p" inputmode="numeric" value="${m.pay ? Number(m.pay) : ""}" placeholder="0" aria-label="Wage"></td><td class="mu bz_s">${m.last ? ago(m.last) : "Never"}</td><td style="text-align:right">${bzBtn("remove", "Remove", "s", i)}</td></tr>`).join("")}</table>
   <p class="bz_f"><b id="bz_sum"></b> ${bzBtn("pay", "Pay selected")} ${bzBtn("save", "Save changes", "s")}</p>` : `<p class="mu">Nobody on your team yet. Add someone below, or post a job and hire from the applications.</p>`}
   <h4>Add someone</h4><div class="row"><div><label>Discord user ID *</label><input id="bz_id" inputmode="numeric" placeholder="e.g. 123456789012345678"></div><div><label>Name *</label><input id="bz_n" maxlength="40"></div><div><label>Role</label><input id="bz_ro" maxlength="40" placeholder="e.g. Driver"></div><div><label>Wage (SB)</label><input id="bz_w" inputmode="numeric" placeholder="e.g. 500"></div></div><p>${bzBtn("add", "Add to team")}</p></div>
  <div class="panel"><h3>Hiring</h3><p class="sub">Turn this on to show your company in the Jobs tab, where any player can apply.</p>
   <label class="bz_t"><input type="checkbox" id="bz_h" ${page && page.hiring ? "checked" : ""}> We are hiring</label>
   <label>About the company</label><textarea id="bz_ab" maxlength="600" rows="3" placeholder="What do you do, and when are you active?">${esc(page && page.about || "")}</textarea>
   ${jobs.map((j) => `<div class="row bz_j"><div><label>Job</label><input maxlength="40" value="${esc(j.t)}" placeholder="e.g. Tow truck driver"></div><div><label>Pay</label><input maxlength="40" value="${esc(j.p)}" placeholder="e.g. 500 SB per session"></div><div class="bz_w"><label>What they do</label><input maxlength="200" value="${esc(j.d)}"></div></div>`).join("")}
   <p class="mu">Saving gives you an empty row for another job, up to ${BZ_JOBS}. To remove a job, clear its name.</p><p>${bzBtn("page", "Save hiring page")}</p></div>
  ${bzCos.length < CO_MAX ? `<div class="panel">${coForm(bzCos.length)}</div>` : ""}</div>`;
  bzSum();
}
// what is on screen now, so typed changes are never lost
function bzRead() {
  document.querySelectorAll("#bz tr[data-i]").forEach((r) => { const m = BZ.team[+r.dataset.i]; if (m) { m.role = bzCut(r.querySelector(".bz_r").value, 40); m.pay = amt(r.querySelector(".bz_p").value); m.on = r.querySelector(".bz_c").checked; } });
}
function bzSum() {
  const e = $("#bz_sum"); if (!e) return; bzRead();
  const l = BZ.team.filter((m) => m.on && m.pay), t = l.reduce((a, m) => a + m.pay, 0);
  e.textContent = l.length ? `${l.length} ${l.length > 1 ? "people" : "person"}, ${SB(t)} in total` + (t > BZ.acct.bank ? ". You do not have enough money." : "") : "Nobody selected with a wage";
  e.style.color = t > BZ.acct.bank ? "#ff8a8a" : "";
}
const bzTeamData = () => ({ team: JSON.stringify(BZ.team.map((m) => ({ id: m.id, name: m.name, role: m.role || "", pay: m.pay || 0, last: m.last || 0 }))), run: BZ.run ? JSON.stringify(BZ.run) : "", updated: Date.now() });
const bzSaveTeam = () => bzTeamRef().set(bzTeamData());

// One wage. The payment number is fixed for this payday and person: the database refuses to use one twice,
// so trying again after a lost connection can never pay somebody double.
async function bzPayOne(run, it) {
  const from = bzCo(), lid = "pay_" + run.id + "_" + it.id, led = db.collection("ledger").doc(lid), paid = async () => (await led.get({ source: "server" })).exists;
  if (await paid()) return "paid";
  const b = db.batch(), inc = FV().increment, now = Date.now();
  b.set(led, { type: "transfer", from, to: it.id, amount: it.amt, at: now, note: bzCut("Wages: " + (it.role || BZ.acct.name), 100) });
  b.update(db.collection("accounts").doc(from), { bank: inc(-it.amt), lastTx: lid, updated: now });
  b.update(db.collection("accounts").doc(it.id), { bank: inc(it.amt), lastTx: lid, updated: now });
  try { await Promise.race([b.commit(), new Promise((_, no) => setTimeout(() => no({ code: "timeout" }), 20000))]); return "paid"; }
  catch (e) {
    if (e && (e.code === "permission-denied" || e.code === "not-found")) return (await paid()) ? "paid" : "refused";
    throw e;                                                       // not sure: stop here, "Finish payday" checks it first
  }
}
async function bzRun() {
  const run = BZ.run, row = (id) => { const i = BZ.team.findIndex((m) => m.id === id); return document.querySelector(`#bz tr[data-i="${i}"] .bz_s`); }, bad = [];
  let ok = 0, sum = 0;
  try {
    for (const it of run.items) {
      const c = row(it.id); if (c) c.textContent = "Paying\u2026";
      const r = await bzPayOne(run, it);
      if (r === "paid") { ok++; sum += it.amt; const m = BZ.team.find((x) => x.id === it.id); if (m) m.last = Date.now(); if (c) c.textContent = "Paid"; }
      else { bad.push(it.name); if (c) c.textContent = "Not paid"; }
    }
  } catch (e) { say("The connection was lost, so payday stopped. Press Finish payday to pay the rest."); await business(); return; }
  BZ.run = null;
  try { await bzSaveTeam(); } catch (e) { say(bzErr(e)); }
  await business();
  say(`Paid ${ok} ${ok === 1 ? "person" : "people"}, ${SB(sum)}.` + (bad.length ? ` Not paid: ${bad.join(", ")}. Either the company ran out of money or they have no bank account.` : ""));
}

const BZACT = {
  async company(id) { if (id === bzAt || !bzCos.some((c) => c.id === id && !c.lock)) return; bzAt = id; await business(); },
  async add() {
    const id = $("#bz_id").value.replace(/\D/g, ""), name = bzCut($("#bz_n").value, 40), w = $("#bz_w").value.trim(), pay = amt(w);
    if (!bzPersonal(id)) return say("Enter their Discord user ID (right-click the user, Copy User ID)");
    if (id === S.user.id) return say("That is you. Use a transfer in the Bank tab to move money to yourself.");
    if (!name) return say("Enter their name");
    if (w && !pay) return say("Enter the wage as a whole number above 0");
    if (BZ.team.some((m) => m.id === id)) return say("They are already on your team");
    if (BZ.team.length >= BZ_MAX) return say("A team can have up to " + BZ_MAX + " people");
    if (!(await bzHasBank(id))) return say("That person has no bank account yet. They need to open one in their Bank tab first.");
    bzRead(); BZ.team.push({ id, name, role: bzCut($("#bz_ro").value, 40), pay });
    try { await bzSaveTeam(); } catch (e) { BZ.team.pop(); throw e; }
    bzDraw(); say(name + " is on your team.");
  },
  async remove(i) {
    const m = BZ.team[+i]; if (!m || !confirm("Remove " + m.name + " from your team?")) return;
    if (BZ.run) return say("Finish or cancel the open payday first");
    bzRead(); BZ.team.splice(+i, 1); await bzSaveTeam(); bzDraw(); say("Removed.");
  },
  async save() { bzRead(); await bzSaveTeam(); bzDraw(); say("Saved."); },
  async pay() {
    if (BZ.run) return say("Finish or cancel the open payday first");
    bzRead();
    const l = BZ.team.filter((m) => m.on && m.pay), t = l.reduce((a, m) => a + m.pay, 0);
    if (!l.length) return say("Tick at least one person who has a wage");
    if (t > BZ.acct.bank) return say(`You need ${SB(t)} but the company has ${SB(BZ.acct.bank)}`);
    const again = l.filter((m) => m.last && Date.now() - m.last < 36e5);
    if (!confirm(`Pay ${l.length} ${l.length > 1 ? "people" : "person"} ${SB(t)} in total?\n\n${l.map((m) => m.name + ": " + SB(m.pay)).join("\n")}${again.length ? "\n\nAlready paid in the last hour: " + again.map((m) => m.name).join(", ") : ""}`)) return;
    BZ.run = { id: newId("ledger"), items: l.map((m) => ({ id: m.id, name: m.name, role: m.role, amt: m.pay })) };
    try { await bzSaveTeam(); } catch (e) { BZ.run = null; throw e; }
    await bzRun();
  },
  async resume() { if (BZ.run) await bzRun(); },
  async dropRun() { if (!confirm("Cancel the rest of this payday? People who were already paid keep their money.")) return; BZ.run = null; await bzSaveTeam(); bzDraw(); },
  async hire(id) {
    const x = BZ.apps.find((a) => a.id === id); if (!x) return;
    if (BZ.team.length >= BZ_MAX) return say("A team can have up to " + BZ_MAX + " people");
    bzRead(); const add = !BZ.team.some((m) => m.id === id);
    if (add) BZ.team.push({ id, name: bzCut(x.name, 40) || id, role: bzCut(x.job, 40), pay: 0 });
    const b = db.batch(); b.set(bzTeamRef(), bzTeamData()); b.update(bzRef().collection("apps").doc(id), { status: "accepted", answered: Date.now() });
    try { await b.commit(); } catch (e) { if (add) BZ.team.pop(); throw e; }
    BZ.apps = BZ.apps.filter((a) => a !== x); bzDraw(); say(bzCut(x.name, 40) + " is hired. Now set their wage.");
  },
  async decline(id) { await bzRef().collection("apps").doc(id).update({ status: "declined", answered: Date.now() }); bzRead(); BZ.apps = BZ.apps.filter((a) => a.id !== id); bzDraw(); say("Declined."); },
  async page() {
    const jobs = [...document.querySelectorAll("#bz .bz_j")].map((r) => { const [t, p, d] = [...r.querySelectorAll("input")].map((i) => i.value); return { t: bzCut(t, 40), p: bzCut(p, 40), d: bzCut(d, 200) }; }).filter((j) => j.t);
    const hiring = $("#bz_h").checked; if (hiring && !jobs.length) return say("Add at least one job first");
    const page = { name: BZ.acct.name, about: $("#bz_ab").value.trim().slice(0, 600), hiring, jobs: JSON.stringify(jobs), updated: Date.now() };
    await bzRef().set(page); bzRead(); BZ.page = page; JB = null; bzDraw(); say(hiring ? "Your jobs are now in the Jobs tab." : "Saved. Your company is not shown in the Jobs tab.");
  },
  async apply(c) {
    const f = document.querySelector(`#jb form[data-c="${c}"]`), x = JB.find((j) => j.id === c); if (!f || !x) return;
    const app = { name: bzCut(S.user.name, 40), job: bzCut(f.querySelector("select").value, 40), msg: f.querySelector("textarea").value.trim().slice(0, 400), status: "pending", created: Date.now() };
    if (app.msg.length < 10) return say("Write a sentence or two about yourself");
    await bzRef(c).collection("apps").doc(S.user.id).set(app); x.app = app; jbDraw(); say("Application sent to " + bzCut(x.name, 40) + ".");
  },
  async open(c) {
    const x = JB.find((j) => j.id === c); if (!x) return;
    let acc = null;                                                // the account also proves who is applying
    try { const d = await db.collection("accounts").doc(S.user.id).get(); acc = d.exists ? d.data() : null; }
    catch (e) { if (e && e.code === "permission-denied") return say("Your bank account is linked to a different browser. Apply from that one, or ask staff to unlink it."); throw e; }
    if (!acc || acc.owner === "") return say("Open your bank account first, so they can pay you. It is in the Bank tab.");
    if (x.app === undefined) { const d = await bzRef(c).collection("apps").doc(S.user.id).get(); x.app = d.exists ? d.data() : null; }
    x.show = true; jbDraw();
  },
  async takedown(c) { const x = JB.find((j) => j.id === c); if (!x || !confirm("Remove the job listing of " + x.name + "?")) return; await staffWrite("bz_" + c, (b) => b.delete(bzRef(c))); JB = JB.filter((j) => j !== x); jbDraw(); say("Listing removed."); },
};
document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("[data-bz]"); if (!b) return; e.preventDefault();
  if (bzBusy || !S.user) return; bzBusy = true; b.disabled = true;
  try { await BZACT[b.dataset.bz](b.dataset.arg); } catch (x) { console.error("business", x); say(x && x.code ? bzErr(x) : x && x.message || "Something went wrong"); } finally { bzBusy = false; b.disabled = false; }
});
document.addEventListener("input", (e) => { if (!BZ || !e.target.closest || !e.target.closest("#bz")) return; if (e.target.id === "bz_all") document.querySelectorAll("#bz .bz_c").forEach((c) => { c.checked = e.target.checked; }); if (e.target.matches("#bz_all,.bz_c,.bz_p")) bzSum(); });

// ---- the job board ----
let jbAt = 0;
async function jobBoard() {
  const box = pv(), mine = () => PT_TAB === "jobs" && document.body.contains(box); box.innerHTML = LOADER(1);
  try {
    await authed();
    if (!JB || Date.now() - jbAt > 12e4) { JB = (await db.collection("businesses").where("hiring", "==", true).limit(40).get()).docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => /^c_\d{15,25}(_[2-5])?$/.test(x.id) && bzJobs(x).length).sort((a, b) => (b.updated || 0) - (a.updated || 0)); jbAt = Date.now(); }
  } catch (e) { if (mine()) box.innerHTML = `<div class="panel alert"><h3>Jobs could not be loaded</h3><p class="sub" style="margin:0">${esc(bzErr(e))}</p></div>`; return; }
  if (mine()) jbDraw();
}
function jbDraw() {
  const st = { pending: ["Waiting for an answer", ""], accepted: ["You got the job", "g"], declined: ["Not this time", "r"] };
  pv().innerHTML = `<div id="jb">${JB.length ? JB.map((x) => {
    const own = coIds(S.user.id).includes(x.id), a = x.app, again = !a || a.status !== "pending" && Date.now() - (a.created || 0) > 864e5, s = a && st[a.status];
    return `<div class="panel"><h3>${esc(bzCut(x.name, 40))}</h3>${x.about ? `<p class="sub">${esc(String(x.about).slice(0, 600))}</p>` : ""}<table class="tbl"><tr><th>Job</th><th>Pay</th><th>What you do</th></tr>${bzJobs(x).map((j) => `<tr><td><b>${esc(j.t)}</b></td><td>${esc(j.p || "Ask them")}</td><td>${esc(j.d)}</td></tr>`).join("")}</table>
     ${own ? '<p class="mu">This is your company.</p>' : !x.show ? `<p>${bzBtn("open", "Apply", "", x.id)}</p>` : `${s ? `<p><span class="tag ${s[1]}">${s[0]}</span>${a.status !== "pending" && !again ? ' <span class="mu">You can apply again a day after your last application.</span>' : ""}</p>` : ""}${again ? `<form data-c="${esc(x.id)}" onsubmit="return false"><label>Job</label><select>${bzJobs(x).map((j) => `<option>${esc(j.t)}</option>`).join("")}</select><label>About you *</label><textarea maxlength="400" rows="3" placeholder="Why do you want the job, and when are you usually on?"></textarea><p>${bzBtn("apply", "Send application", "", x.id)}</p></form>` : ""}`}
     ${S.staff && !own ? `<p>${bzBtn("takedown", "Staff: remove listing", "s", x.id)}</p>` : ""}</div>`;
  }).join("") : `<div class="panel"><h3>No jobs right now</h3><p class="sub" style="margin:0">Nobody is hiring at the moment. Have a company? Post a job in the Business tab.</p></div>`}</div>`;
}
(function () {
  const e = document.createElement("style");
  e.textContent = `#bz input[type=checkbox]{width:18px;height:18px;margin:0;accent-color:#e11d2e;vertical-align:middle}#bz .tbl input:not([type=checkbox]){margin:0;min-width:7em}#bz .bz_co{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}#bz h4{margin:22px 0 8px}#bz .bz_f{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:16px 0 0}#bz .bz_f b{margin-right:auto}
#bz .bz_t{display:flex;gap:9px;align-items:center;font-weight:600;margin-bottom:12px;cursor:pointer}#bz td,#jb td{overflow-wrap:anywhere}#bz .btn,#jb .btn{overflow-wrap:normal;white-space:nowrap}#bz .bz_w{grid-column:1/-1}#bz .bz_j{border-top:1px solid #243f7a;padding-top:12px;margin-top:6px}#bz textarea,#jb textarea,#jb select{width:100%}
@media(max-width:700px){#bz .tbl,#bz .tbl tbody,#bz .tbl tr,#bz .tbl td{display:block}#bz .tbl tr{border-bottom:1px solid #243f7a;padding:10px 0}#bz .tbl td{border:0;padding:4px 0;text-align:left!important}#bz .tbl th{display:none}#bz .tbl tr:first-child:has(#bz_all){border:0;padding:0}}`;
  document.head.appendChild(e);
})();
