/* posttext 플레이리스트 재생 칸 — 곡 순서·추가·삭제는 유튜브 플레이리스트를 따라가고,
   tracks.tsv 는 곡 시간과 첫 화면 표시용 목록입니다. */
window.PT_PLAYER = (() => {
  let P = null, tick = 0, run = 0, ids = [], info = {}, box = null, cur = 0, ready = false, want = -1, skip = 0;
  const $ = s => box.querySelector(s);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
  const mm = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") };
  const api = () => window.YT && YT.Player ? Promise.resolve() : new Promise((ok, no) => {
    const o = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { o && o(); ok() };
    if (!document.getElementById("yt-api")) { const s = el("script"); s.id = "yt-api"; s.src = "https://www.youtube.com/iframe_api"; s.onerror = no; document.head.append(s) }
  });
  const paint = (li, id) => { const d = info[id] || ["", "", ""]; li.querySelector("b").textContent = d[0] || "…"; li.querySelector("small").textContent = d[1]; li.querySelector("time").textContent = d[2] };
  const list = () => {
    const ol = $(".pl-ls"); ol.textContent = "";
    ids.forEach((id, i) => {
      const li = el("li"), b = el("button"); b.type = "button"; b.dataset.i = i;
      const im = el("img"); im.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`; im.alt = ""; im.loading = "lazy"; im.width = im.height = 44;
      const tx = el("span", "tx"); tx.append(el("b"), el("small")); b.append(im, tx, el("time")); li.append(b); ol.append(li); paint(li, id);
      if (!info[id]) meta(id, li);
    });
    now();
  };
  /* 새로 추가된 곡은 유튜브에서 곡명·가수를 받아옴 */
  const meta = (id, li) => fetch("https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=" + id).then(r => r.json()).then(j => { info[id] = [j.title, j.author_name.replace(/ - Topic$/, ""), ""]; if (li.isConnected) { paint(li, id); if (ids[cur] === id) now() } }).catch(() => {});
  const now = () => {
    const d = info[ids[cur]] || ["", "", ""]; $(".np b").textContent = d[0]; $(".np small").textContent = d[1]; $(".t2").textContent = d[2] || "0:00";
    box.querySelectorAll(".pl-ls button").forEach((b, i) => { if (i === cur) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current") });
  };
  const follow = () => { const ol = $(".pl-ls"), li = ol.children[cur]; if (li && (li.offsetTop < ol.scrollTop || li.offsetTop + li.offsetHeight > ol.scrollTop + ol.clientHeight)) ol.scrollTo({ top: li.offsetTop - 8, behavior: "smooth" }) };
  const go = i => { if (i < 0 || i >= ids.length) return; cur = i; now(); follow(); if (ready) P.playVideoAt(i); else want = i };
  const state = e => {
    const on = e.data === 1 || e.data === 3; box.classList.toggle("on", on); $(".pp").setAttribute("aria-label", on ? "Pause" : "Play");
    if (e.data === 1) skip = 0;
    const i = P.getPlaylistIndex(); if (i >= 0 && i !== cur && i < ids.length) { cur = i; now(); follow() }
  };
  const time = () => { if (!ready || !P.getDuration) return; const d = P.getDuration(), c = P.getCurrentTime(); if (!d || (!c && !box.classList.contains("on"))) return; $(".t1").textContent = mm(c); $(".t2").textContent = mm(d); $(".bar i").style.width = c / d * 100 + "%" };
  const mount = async (root, pl) => {
    stop(); const me = ++run; box = root; cur = 0; want = -1; skip = 0;
    root.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) { const r = e.target.closest(".bar"); if (r && ready && P.getDuration()) { const q = r.getBoundingClientRect(); P.seekTo((e.clientX - q.left) / q.width * P.getDuration(), true) } return }
      if (b.dataset.i) go(+b.dataset.i);
      else if (b.classList.contains("pp")) { if (!ready) want = cur; else if (box.classList.contains("on")) P.pauseVideo(); else P.playVideo() }
      else go((cur + (b.classList.contains("nx") ? 1 : ids.length - 1)) % ids.length);
    });
    try {
      const t = await (await fetch("tracks.tsv")).text(); if (me !== run) return;
      ids = []; t.trim().split("\n").forEach(l => { const [id, ...d] = l.split("\t"); ids.push(id); info[id] = d }); list();
    } catch (_) {}
    try { await api() } catch (_) { return }
    if (me !== run) return;
    P = new YT.Player(root.querySelector(".yt div"), { width: "100%", height: "100%", playerVars: { listType: "playlist", list: pl, controls: 0, rel: 0, playsinline: 1, origin: location.origin }, events: {
      onReady: () => { if (me !== run) return; ready = true; const a = P.getPlaylist(); if (a && a.length && a.join() !== ids.join()) { const id = ids[want]; ids = a; if (want > -1) want = Math.max(0, a.indexOf(id)); list() } if (want > -1) go(want); tick = setInterval(time, 500) },
      onStateChange: e => me === run && state(e),
      /* 외부 재생이 막힌 곡은 흐리게 표시하고 다음 곡으로 */
      onError: () => { if (me !== run) return; const b = root.querySelector(`.pl-ls button[data-i="${cur}"]`); b && b.classList.add("no"); if (++skip < 8) setTimeout(() => me === run && go((cur + 1) % ids.length), 600) }
    } });
  };
  const stop = () => { run++; clearInterval(tick); if (P && P.destroy) try { P.destroy() } catch (_) {} P = null; ready = false };
  return { mount, stop };
})();
