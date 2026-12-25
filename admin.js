/* Staff photo upload. Saves photos into the website repository on GitHub
   (images/gallery/) and keeps gallery.json up to date. */

(function () {
  "use strict";

  var API = "https://api.github.com";
  var PHOTO_DIR = "images/gallery/";
  var LIST_FILE = "gallery.json";

  var $ = function (id) { return document.getElementById(id); };
  var tokenInput = $("token"), repoInput = $("repo"), remember = $("remember");
  var filesInput = $("files"), previews = $("previews"), statusEl = $("status");
  var uploadBtn = $("uploadBtn"), currentBox = $("current");

  var queue = [];            // { file, captionInput }
  var branchCache = null;

  /* ---------- Remember settings ---------- */
  function guessRepo() {
    var host = location.hostname, path = location.pathname.split("/").filter(Boolean);
    if (/\.github\.io$/i.test(host)) {
      var owner = host.split(".")[0];
      var repo = path.length && !/\.html?$/i.test(path[0]) ? path[0] : owner + ".github.io";
      return owner + "/" + repo;
    }
    return "";
  }

  try {
    var saved = localStorage.getItem("bb_token") || sessionStorage.getItem("bb_token") || "";
    tokenInput.value = saved;
    remember.checked = Boolean(localStorage.getItem("bb_token"));
    repoInput.value = localStorage.getItem("bb_repo") || guessRepo();
  } catch (e) {
    repoInput.value = guessRepo();
  }

  function saveSettings() {
    try {
      localStorage.setItem("bb_repo", repoInput.value.trim());
      if (remember.checked) {
        localStorage.setItem("bb_token", tokenInput.value.trim());
        sessionStorage.removeItem("bb_token");
      } else {
        localStorage.removeItem("bb_token");
        sessionStorage.setItem("bb_token", tokenInput.value.trim());
      }
    } catch (e) { /* storage blocked: ignore */ }
  }

  /* ---------- Helpers ---------- */
  function say(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "admin-status" + (kind ? " " + kind : "");
  }

  function headers() {
    return {
      "Authorization": "Bearer " + tokenInput.value.trim(),
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json"
    };
  }

  function repoPath() {
    var r = repoInput.value.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");
    if (!/^[\w.-]+\/[\w.-]+$/.test(r)) throw new Error("Enter the repository as username/name.");
    return r;
  }

  function toBase64Text(str) { return btoa(unescape(encodeURIComponent(str))); }
  function fromBase64Text(b64) { return decodeURIComponent(escape(atob(b64.replace(/\s/g, "")))); }

  function api(method, path, body) {
    var opts = { method: method, headers: headers() };
    if (body) opts.body = JSON.stringify(body);
    return fetch(API + "/repos/" + repoPath() + "/contents/" + path + (method === "GET" ? "?ref=" + encodeURIComponent(branchCache || "") : ""), opts)
      .then(function (r) {
        if (r.status === 404 && method === "GET") return null;
        if (r.status === 401) throw new Error("The access key was not accepted. Check that it is copied fully and has not expired.");
        if (r.status === 403) throw new Error("This key is not allowed to change the repository. It needs Contents: Read and write.");
        if (r.status === 409) { var e = new Error("GitHub could not save the file. Please try again."); e.conflict = true; throw e; }
        if (r.status === 422) { var e2 = new Error("GitHub could not save the file. Please try again."); e2.conflict = true; throw e2; }
        if (!r.ok) throw new Error("GitHub returned an error (" + r.status + ").");
        return r.json();
      });
  }

  function checkRepo() {
    if (!tokenInput.value.trim()) return Promise.reject(new Error("Paste your access key first."));
    var path;
    try { path = repoPath(); } catch (e) { return Promise.reject(e); }
    return fetch(API + "/repos/" + path, { headers: headers() }).then(function (r) {
      if (r.status === 401) throw new Error("The access key was not accepted. Check that it is copied fully and has not expired.");
      if (r.status === 404) throw new Error("Repository not found. Check the name, and that the key was made for this repository.");
      if (!r.ok) throw new Error("GitHub returned an error (" + r.status + ").");
      return r.json();
    }).then(function (info) {
      if (info.permissions && !info.permissions.push) throw new Error("This key can only read the repository. It needs Contents: Read and write.");
      branchCache = info.default_branch || "main";
      return branchCache;
    });
  }

  /* ---------- Picture resize (keeps the repository light) ---------- */
  function shrink(file, maxSide) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, maxSide / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        var ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (blob) {
          if (!blob) return reject(new Error("Could not read " + file.name));
          var fr = new FileReader();
          fr.onload = function () { resolve(String(fr.result).split(",")[1]); };
          fr.onerror = function () { reject(new Error("Could not read " + file.name)); };
          fr.readAsDataURL(blob);
        }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error(file.name + " is not a picture the browser can open.")); };
      img.src = url;
    });
  }

  function slug(text) {
    return (text || "photo").toLowerCase().replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "photo";
  }

  /* ---------- Choose files ---------- */
  filesInput.addEventListener("change", function () {
    previews.innerHTML = "";
    queue = [];
    Array.prototype.forEach.call(filesInput.files, function (file) {
      var box = document.createElement("div");
      var img = document.createElement("img");
      img.alt = file.name;
      img.src = URL.createObjectURL(file);
      var cap = document.createElement("input");
      cap.type = "text"; cap.placeholder = "Caption (optional)"; cap.setAttribute("aria-label", "Caption for " + file.name);
      cap.style.marginTop = ".35rem"; cap.style.fontSize = ".9rem";
      box.appendChild(img); box.appendChild(cap);
      previews.appendChild(box);
      queue.push({ file: file, cap: cap });
    });
  });

  /* ---------- gallery.json read / write ---------- */
  function readList() {
    return api("GET", LIST_FILE).then(function (res) {
      if (!res) return { list: [], sha: null };
      var list = [];
      try { list = JSON.parse(fromBase64Text(res.content)); } catch (e) { list = []; }
      return { list: Array.isArray(list) ? list : [], sha: res.sha };
    });
  }

  function writeList(mutate, message, tries) {
    tries = tries || 0;
    return readList().then(function (cur) {
      var list = mutate(cur.list);
      var body = { message: message, content: toBase64Text(JSON.stringify(list, null, 2) + "\n"), branch: branchCache };
      if (cur.sha) body.sha = cur.sha;
      return api("PUT", LIST_FILE, body).then(function () { return list; });
    }).catch(function (e) {
      if (e.conflict && tries < 3) return writeList(mutate, message, tries + 1);
      throw e;
    });
  }

  /* ---------- Upload ---------- */
  $("upForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!queue.length) { say("Choose at least one photo first.", "bad"); return; }
    saveSettings();
    uploadBtn.disabled = true;
    say("Checking your access key...");

    var added = [];
    checkRepo().then(function () {
      var chain = Promise.resolve();
      queue.forEach(function (item, i) {
        chain = chain.then(function () {
          say("Uploading photo " + (i + 1) + " of " + queue.length + "...");
          return shrink(item.file, 1600).then(function (b64) {
            var caption = item.cap.value.trim();
            var name = Date.now() + "-" + slug(caption || item.file.name) + ".jpg";
            return api("PUT", PHOTO_DIR + name, { message: "Add gallery photo", content: b64, branch: branchCache })
              .then(function () { added.push({ src: PHOTO_DIR + name, caption: caption }); });
          });
        });
      });
      return chain;
    }).then(function () {
      say("Updating the gallery list...");
      return writeList(function (list) { return list.concat(added); }, "Update gallery list");
    }).then(function () {
      say("Done. " + added.length + " photo(s) uploaded. They will show on the website in 1 to 2 minutes.", "ok");
      filesInput.value = ""; previews.innerHTML = ""; queue = [];
    }).catch(function (e) {
      say((e && e.message) || "Something went wrong. Please try again.", "bad");
    }).then(function () { uploadBtn.disabled = false; });
  });

  /* ---------- Current photos / remove ---------- */
  function drawCurrent(list) {
    currentBox.innerHTML = "";
    if (!list.length) { currentBox.innerHTML = '<p class="small">No photos in the list.</p>'; return; }
    list.forEach(function (p) {
      var box = document.createElement("div");
      var img = document.createElement("img");
      img.src = p.src; img.alt = p.caption || "Gallery photo"; img.loading = "lazy";
      var cap = document.createElement("div");
      cap.className = "small"; cap.textContent = p.caption || "";
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "link-btn"; btn.textContent = "Remove";
      btn.addEventListener("click", function () { removePhoto(p, btn); });
      box.appendChild(img); box.appendChild(cap); box.appendChild(btn);
      currentBox.appendChild(box);
    });
  }

  $("loadList").addEventListener("click", function () {
    saveSettings();
    say("Loading the photo list...");
    checkRepo().then(readList).then(function (cur) {
      drawCurrent(cur.list); say("");
    }).catch(function (e) { say(e.message, "bad"); });
  });

  function removePhoto(photo, btn) {
    if (!window.confirm("Remove this photo from the website gallery?")) return;
    btn.disabled = true;
    say("Removing...");
    checkRepo().then(function () {
      return writeList(function (list) {
        return list.filter(function (p) { return p.src !== photo.src; });
      }, "Remove gallery photo");
    }).then(function (list) {
      drawCurrent(list);
      // Also delete the picture file when it lives in the gallery folder
      if (photo.src.indexOf(PHOTO_DIR) !== 0) return;
      return api("GET", photo.src).then(function (f) {
        if (f && f.sha) return api("DELETE", photo.src, { message: "Delete gallery photo", sha: f.sha, branch: branchCache });
      });
    }).then(function () {
      say("Photo removed. The website updates in 1 to 2 minutes.", "ok");
    }).catch(function (e) { say(e.message, "bad"); btn.disabled = false; });
  }
})();
