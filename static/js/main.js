// Fills the page from config.js and builds the result tabs. Videos load only when shown and play only on screen.
(function () {
  const C = window.PAGE_CONFIG;

  const RESULTS = [
    { key: "egoexo", tab: "Ego-Exo4D comparison", items: ["1", "2", "3", "4", "5"],
      caption: "Same exocentric video, render, caption, and target camera for all methods. EgoX often renders a wrong " +
        "viewpoint, Grounded-Exo2Ego keeps the viewpoint closer but objects change or disappear." },
    { key: "slam", tab: "SLAM cameras", items: ["Cooking", "COVID test", "CPR", "Basketball"],
      caption: "The two grayscale SLAM cameras of the Aria glasses have other intrinsics and extrinsics than the RGB " +
        "camera, and neither method was trained on them. EgoX often renders a wrong viewpoint." },
    { key: "real6", tab: "Real videos, 6 views", items: ["Bike repair", "Soccer", "COVID test"],
      caption: "The cameras of all six mounts are estimated from the exocentric video, and both methods get the same cameras." },
    { key: "synth", tab: "Synthetic, 6 views", items: ["Ego and Head", "Selfie and Chest", "Left and right wrist"],
      caption: "Scenes and motions not used for training, with ground truth for every placement. EgoX, run zero-shot, " +
        "gives dark, head-like views for every mount. EgoWearGen follows each camera and shows the hand in the wrist views." },
    { key: "traj", tab: "Camera estimation", items: ["Cooking", "Basketball", "Dance", "Bike repair"],
      caption: "Ego-Exo4D test clips. Predicted head cameras are compared with the ground truth directly, without any " +
        "alignment, next to a camera placed at the left eye of the PromptHMR body. The remaining error is mostly a " +
        "constant depth offset per clip, so the camera motion within a clip is close to the ground truth." },
    { key: "camctrl", tab: "Camera control", items: ["PCR test", "Soccer", "Basketball", "Soccer field"],
      caption: "Trained only on body-mounted cameras, EgoWearGen also follows common camera moves. Every move starts " +
        "from the head camera and reaches its full extent at the last frame." },
  ];
  const TEASER = { key: "teaser", items: ["In-the-wild dog", "Bike repair", "COVID test"], files: [2, 0, 1] };  // keep file names: teaser_2.mp4 is linked from elsewhere
  // in-the-wild results have their own section, between Method and Qualitative Results
  const ITW = { key: "itw", items: ["Fur coat", "Paint roller", "Kitchen", "Clothing shop", "Dog"],
    caption: "Stock videos without camera calibration or egocentric recordings. All cameras are estimated from the " +
      "video, and all results come from the same model, without fine-tuning on internet videos." };

  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v);
    }
    (children || []).forEach((c) => e.appendChild(c));
    return e;
  }

  // ---------------------------------------------------------------- header from config
  document.title = `${C.title}: ${C.subtitle}`;
  document.getElementById("title").textContent = C.title;
  document.getElementById("subtitle").textContent = C.subtitle;
  document.getElementById("venue").textContent = C.venue;
  const authors = document.getElementById("authors");
  C.authors.forEach((a) => {
    const name = a.url && a.url !== "#" ? el("a", { href: a.url, text: a.name }) : el("span", { text: a.name });
    authors.appendChild(el("span", {}, [name, el("sup", { text: a.affiliations.join(",") + (a.mark || "") })]));
  });
  const affs = document.getElementById("affiliations");
  C.affiliations.forEach((a, i) => affs.appendChild(el("span", {}, [el("sup", { text: String(i + 1) }), document.createTextNode(" " + a)])));
  document.getElementById("notes").textContent = C.notes || "";
  const buttons = document.getElementById("buttons");
  [["arxiv", "arXiv"], ["video", "Video"], ["code", "Code"]].forEach(([k, label]) => {
    const url = C.links[k];
    buttons.appendChild(el("a", { href: url || "#", text: label, class: !url || url === "#" ? "placeholder" : "" }));
  });
  if (C.videoEmbed) {
    document.getElementById("video-frame").appendChild(
      el("iframe", { src: C.videoEmbed, allow: "autoplay; encrypted-media; picture-in-picture", allowfullscreen: "" }));
  } else {
    document.getElementById("video-section").style.display = "none";
  }
  document.getElementById("bibtex").textContent = C.bibtex;

  // ---------------------------------------------------------------- video players
  // A video gets its file only when it is on screen (data-src -> src), so the browser never opens more than the few
  // videos in view. Videos that are switched away are unloaded again.
  // Each video sits in a box with a spinner (shown while the file loads or playback stalls) and a play button
  // (shown when the browser blocks autoplay, e.g. in power-saving mode). The box's data-state picks which one shows.
  function setState(v, s) { if (v._box) { v._box.dataset.state = s; } }
  function start(v) {
    if (v.dataset.poster && !v.getAttribute("poster")) { v.poster = v.dataset.poster; }
    if (!v.getAttribute("src")) { v.src = v.dataset.src; }
    if (v.paused || v.readyState < 3) { setState(v, "loading"); }
    const p = v.play();
    if (p) { p.catch((err) => { if (err && err.name === "NotAllowedError") { setState(v, "blocked"); } }); }
  }
  function unload(v) {
    v.pause();
    setState(v, "idle");
    if (v.getAttribute("src")) { v.removeAttribute("src"); v.load(); }
  }
  function boxed(v) {
    const btn = el("button", { class: "vplay", type: "button", "aria-label": "Play video" });
    const box = el("div", { class: "vbox", "data-state": "idle" }, [v, el("div", { class: "vspin", "aria-hidden": "true" }), btn]);
    v._box = box;
    btn.addEventListener("click", () => {
      setState(v, "loading");
      v.play().catch(() => setState(v, "blocked"));
    });
    // only while the video is meant to play: a paused or unloaded video shows neither
    const loading = () => { if (v.getAttribute("src") && !v.paused && v.readyState < 3) { setState(v, "loading"); } };
    ["loadstart", "waiting", "stalled"].forEach((t) => v.addEventListener(t, loading));
    v.addEventListener("playing", () => setState(v, "playing"));
    v.addEventListener("timeupdate", () => { if (box.dataset.state === "loading" && !v.paused && v.readyState >= 3) { setState(v, "playing"); } });
    v.addEventListener("pause", () => { if (box.dataset.state !== "blocked") { setState(v, "idle"); } });
    v.addEventListener("error", () => setState(v, "idle"));
    return box;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting && v.offsetParent !== null) { start(v); } else { v.pause(); }
    });
  }, { threshold: 0.2 });

  function video(key, i) {
    // the poster (first frame, full size) is also only fetched when the video is shown
    const v = el("video", { muted: "", loop: "", playsinline: "", preload: "auto", "data-poster": `static/videos/${key}_${i}.jpg`,
      "data-src": `static/videos/${key}_${i}.mp4` });
    v.muted = true;
    boxed(v);
    observer.observe(v);
    return v;
  }

  function player(def) {
    // one video at a time, picked with the buttons below it
    const fig = el("figure", { class: "player" });
    const vids = def.items.map((_, i) => video(def.key, def.files ? def.files[i] : i));
    const holder = el("div");
    const picker = el("div", { class: "picker" });
    let cur = null;
    function show(i, clicked) {
      if (cur !== null && cur !== i) unload(vids[cur]);
      cur = i;
      holder.replaceChildren(vids[i]._box);
      [...picker.children].forEach((b, j) => b.classList.toggle("active", i === j));
      if (clicked) start(vids[i]);   // otherwise the observer starts it when it is on screen
    }
    def.items.forEach((label, i) => {
      const b = el("button", { text: label });
      b.addEventListener("click", () => show(i, true));
      picker.appendChild(b);
    });
    fig.appendChild(holder);
    if (def.items.length > 1) {
      fig.appendChild(el("div", { class: "picker-row" }, [el("span", { class: "picker-label", text: def.key === "teaser" || def.key === "itw" ? "Examples:" : "More examples:" }), picker]));
    }
    if (def.caption) fig.appendChild(el("figcaption", { text: def.caption }));
    show(0);
    return fig;
  }

  document.getElementById("teaser").appendChild(player(TEASER));
  document.getElementById("itw").appendChild(player(ITW));

  // static method videos in index.html: play while on screen
  document.querySelectorAll("video.auto").forEach((v) => {
    v.muted = true;
    const parent = v.parentNode, next = v.nextSibling;
    parent.insertBefore(boxed(v), next);
    observer.observe(v);
  });

  const tabs = document.getElementById("result-tabs");
  const panels = document.getElementById("result-panels");
  RESULTS.forEach((def, i) => {
    const b = el("button", { text: def.tab });
    const p = el("div", { class: "panel" }, [player(def)]);
    b.addEventListener("click", () => {
      [...tabs.children].forEach((x) => x.classList.remove("active"));
      [...panels.children].forEach((x) => { x.classList.remove("active"); x.querySelectorAll("video").forEach(unload); });
      b.classList.add("active");
      p.classList.add("active");
      const v = p.querySelector("video");
      if (v) start(v);
    });
    tabs.appendChild(b);
    panels.appendChild(p);
    if (i === 0) { b.classList.add("active"); p.classList.add("active"); }
  });

  // ---------------------------------------------------------------- section navigation
  const nav = document.getElementById("topnav");
  const navLinks = [...nav.querySelectorAll(".navlinks a")]
    .map((a) => ({ a, s: document.querySelector(a.getAttribute("href")) }))
    .filter(({ a, s }) => {
      const ok = s && s.style.display !== "none";   // e.g. the video section without a video
      if (!ok) { a.remove(); }
      return ok;
    });
  // highlight the section at the upper third of the window (the last one once the page end is reached)
  let ticking = false;
  function spy() {
    ticking = false;
    const y = window.innerHeight / 3;
    let cur = null;
    navLinks.forEach((l) => { if (l.s.getBoundingClientRect().top <= y) { cur = l; } });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) { cur = navLinks[navLinks.length - 1]; }
    navLinks.forEach((l) => l.a.classList.toggle("active", l === cur));
    const box = nav.querySelector(".navlinks");
    if (cur && box.scrollWidth > box.clientWidth) { box.scrollLeft = cur.a.offsetLeft - (box.clientWidth - cur.a.offsetWidth) / 2; }
  }
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
  window.addEventListener("resize", spy);
  spy();
})();
