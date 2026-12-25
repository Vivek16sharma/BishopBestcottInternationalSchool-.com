/* Bishop Bestcott International School - website behaviour */

(function () {
  "use strict";

  var SCHOOL_PHONE_INTL = "917209453694";       // WhatsApp number (country code + number)
  var SCHOOL_EMAIL = "bishopbestcott@gmail.com";

  /* ---------- Mobile menu ---------- */
  var toggle = document.getElementById("navToggle");
  var nav = document.getElementById("siteNav");

  function closeMenu() {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  }

  toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });

  nav.addEventListener("click", function (e) {
    if (e.target.tagName === "A") closeMenu();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenu();
  });

  /* ---------- Highlight current section in the menu ---------- */
  var links = Array.prototype.slice.call(nav.querySelectorAll("a[href^='#']:not(.nav-cta)"));
  var sections = links
    .map(function (a) { return document.querySelector(a.getAttribute("href")); })
    .filter(Boolean);

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          links.forEach(function (a) {
            a.classList.toggle("active", a.getAttribute("href") === "#" + entry.target.id);
          });
        }
      });
    }, { rootMargin: "-35% 0px -55% 0px" });
    sections.forEach(function (s) { observer.observe(s); });
  }

  // Nothing is highlighted while the top of the page (hero) is showing
  window.addEventListener("scroll", function () {
    if (window.scrollY < 250) links.forEach(function (a) { a.classList.remove("active"); });
  }, { passive: true });

  /* ---------- Read more buttons ---------- */
  document.querySelectorAll("[data-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = document.getElementById(btn.getAttribute("data-toggle"));
      var willShow = target.hidden;
      target.hidden = !willShow;
      btn.textContent = willShow ? "Show less" : "Read more";
      btn.setAttribute("aria-expanded", String(willShow));
    });
  });

  /* ---------- Academic tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".tabs [role='tab']"));

  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { selectTab(tab, false); });
    tab.addEventListener("keydown", function (e) {
      var next = null;
      if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (e.key === "Home") next = tabs[0];
      if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });

  /* ---------- Admission enquiry forms (page form and popup form) ---------- */
  function setupEnquiry(form, note, onSent) {
    if (!form) return;
    var lastButton = null;

    // Remember which button (WhatsApp or email) was pressed
    form.querySelectorAll("button[type='submit']").forEach(function (b) {
      b.addEventListener("click", function () { lastButton = b; });
    });

    // Allow only digits in the phone field
    form.phone.addEventListener("input", function () {
      form.phone.value = form.phone.value.replace(/\D/g, "").slice(0, 10);
    });

    var v = function (n) { return form[n] ? form[n].value.trim() : ""; };

    function setError(name, message) {
      var field = form[name].closest(".field");
      var out = form.querySelector('.error[data-for="' + name + '"]');
      field.classList.toggle("invalid", Boolean(message));
      form[name].setAttribute("aria-invalid", message ? "true" : "false");
      if (out) out.textContent = message || "";
    }

    function validate() {
      var ok = true;
      if (v("parent").length < 2) { setError("parent", "Enter the parent or guardian name."); ok = false; } else setError("parent", "");
      if (v("child").length < 2) { setError("child", "Enter the child's name."); ok = false; } else setError("child", "");
      if (!v("grade")) { setError("grade", "Select the class."); ok = false; } else setError("grade", "");
      if (!v("category")) { setError("category", "Select Day Boarding or Hostel."); ok = false; } else setError("category", "");
      if (!/^[6-9]\d{9}$/.test(v("phone"))) { setError("phone", "Enter a valid 10 digit mobile number."); ok = false; } else setError("phone", "");
      if (v("address").length < 5) { setError("address", "Enter your address."); ok = false; } else setError("address", "");
      return ok;
    }

    function buildMessage() {
      var lines = [
        "Admission enquiry",
        "",
        "Parent/Guardian: " + v("parent"),
        "Child: " + v("child"),
        "Class: " + v("grade"),
        "Category: " + v("category"),
        "Mobile: " + v("phone"),
        "Address: " + v("address")
      ];
      if (v("msg")) lines.push("Message: " + v("msg"));
      return lines.join("\n");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      note.textContent = "";

      if (!validate()) {
        var firstBad = form.querySelector(".invalid input, .invalid select");
        if (firstBad) firstBad.focus();
        note.textContent = "Please fix the highlighted fields and try again.";
        return;
      }

      var text = buildMessage();
      var via = lastButton ? lastButton.getAttribute("data-via") : "whatsapp";

      if (via === "email") {
        var subject = "Admission enquiry: " + v("child");
        window.location.href = "mailto:" + SCHOOL_EMAIL +
          "?subject=" + encodeURIComponent(subject) +
          "&body=" + encodeURIComponent(text);
        note.textContent = "Your email app should open with the details filled in. Press send there to finish.";
      } else {
        var url = "https://wa.me/" + SCHOOL_PHONE_INTL + "?text=" + encodeURIComponent(text);
        window.open(url, "_blank", "noopener");
        note.textContent = "WhatsApp is opening with your details. Press send there to finish.";
      }
      if (onSent) onSent();
    });
  }

  setupEnquiry(document.getElementById("enquiryForm"), document.getElementById("formNote"));

  /* ---------- Teacher application form ---------- */
  (function () {
    var form = document.getElementById("teacherForm");
    var note = document.getElementById("teacherNote");
    if (!form) return;
    var lastButton = null;

    form.querySelectorAll("button[type='submit']").forEach(function (b) {
      b.addEventListener("click", function () { lastButton = b; });
    });

    form.phone.addEventListener("input", function () {
      form.phone.value = form.phone.value.replace(/\D/g, "").slice(0, 10);
    });

    var v = function (n) { return form[n] ? form[n].value.trim() : ""; };

    function setError(name, message) {
      var field = form[name].closest(".field");
      var out = form.querySelector('.error[data-for="' + name + '"]');
      field.classList.toggle("invalid", Boolean(message));
      form[name].setAttribute("aria-invalid", message ? "true" : "false");
      if (out) out.textContent = message || "";
    }

    function check(name, bad, message) {
      setError(name, bad ? message : "");
      return !bad;
    }

    function validate() {
      var results = [
        check("name", v("name").length < 2, "Enter your full name."),
        check("phone", !/^[6-9]\d{9}$/.test(v("phone")), "Enter a valid 10 digit mobile number."),
        check("email", !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email")), "Enter a valid email address."),
        check("post", !v("post"), "Select the post."),
        check("qual", !v("qual"), "Select your qualification."),
        check("exp", !v("exp"), "Select your experience."),
        check("address", v("address").length < 5, "Enter your address.")
      ];
      return results.every(Boolean);
    }

    function buildMessage() {
      var lines = [
        "Teacher application",
        "",
        "Name: " + v("name"),
        "Post: " + v("post"),
        "Qualification: " + v("qual"),
        "Experience: " + v("exp"),
        "Mobile: " + v("phone"),
        "Email: " + v("email"),
        "Address: " + v("address")
      ];
      if (v("msg")) lines.push("About me: " + v("msg"));
      lines.push("", "I am attaching my CV in this message.");
      return lines.join("\n");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      note.textContent = "";

      if (!validate()) {
        var firstBad = form.querySelector(".invalid input, .invalid select");
        if (firstBad) firstBad.focus();
        note.textContent = "Please fix the highlighted fields and try again.";
        return;
      }

      var text = buildMessage();
      var via = lastButton ? lastButton.getAttribute("data-via") : "whatsapp";

      if (via === "email") {
        var subject = "Teacher application: " + v("name") + " - " + v("post");
        window.location.href = "mailto:" + SCHOOL_EMAIL +
          "?subject=" + encodeURIComponent(subject) +
          "&body=" + encodeURIComponent(text);
        note.textContent = "Your email app should open with the details filled in. Attach your CV there and press send.";
      } else {
        window.open("https://wa.me/" + SCHOOL_PHONE_INTL + "?text=" + encodeURIComponent(text), "_blank", "noopener");
        note.textContent = "WhatsApp is opening with your details. Attach your CV in the chat and press send.";
      }
    });
  })();

  // Careers link: scroll to the teacher form and put the cursor in the first box (computers only,
  // so a phone keyboard does not pop up by itself)
  document.querySelectorAll('a[href="#careers"]').forEach(function (link) {
    link.addEventListener("click", function () {
      var first = document.getElementById("t-name");
      if (first && window.matchMedia("(hover: hover)").matches) {
        window.setTimeout(function () { first.focus({ preventScroll: true }); }, 700); // bb_careers_focus
      }
    });
  });

  /* ---------- Admission and teacher forms: open only when asked for ---------- */
  var FORM_FOR_HASH = {
    "#admissions": "enquiry", "#enquiry": "enquiry",
    "#careers": "teacher-apply", "#teacher-apply": "teacher-apply"
  };
  var openButtons = Array.prototype.slice.call(document.querySelectorAll(".form-open"));

  // Shows one form and hides the other. With no id, hides both.
  function showForm(id) {
    openButtons.forEach(function (b) {
      var on = b.getAttribute("data-form") === id;
      document.getElementById(b.getAttribute("data-form")).hidden = !on;
      b.hidden = on;
      b.setAttribute("aria-expanded", String(on));
    });
  }

  function openForm(id) {
    showForm(id);
    document.getElementById(id).scrollIntoView();
  }

  showForm(null);

  openButtons.forEach(function (b) {
    b.addEventListener("click", function () { openForm(b.getAttribute("data-form")); });
  });

  Object.keys(FORM_FOR_HASH).forEach(function (hash) {
    document.querySelectorAll('a[href="' + hash + '"]').forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        openForm(FORM_FOR_HASH[hash]);
        history.replaceState(null, "", hash);
      });
    });
  });

  // Someone opens the site with a direct link, or changes the address
  function openFromHash() {
    if (FORM_FOR_HASH[location.hash]) openForm(FORM_FOR_HASH[location.hash]);
  }
  window.addEventListener("hashchange", openFromHash);
  openFromHash();

  /* ---------- Admission popup when the website opens ---------- */
  var popup = document.getElementById("enquiryPopup");
  var popupCard = popup ? popup.querySelector(".popup-card") : null;
  var popupFocus = null;

  function closePopup() {
    if (!popup || popup.hidden) return;
    popup.hidden = true;
    document.body.style.overflow = "";
    try { sessionStorage.setItem("bb_popup_seen", "1"); } catch (e) { /* ignore */ }
    if (popupFocus && popupFocus.focus) popupFocus.focus();
  }

  function openPopup() {
    if (!popup) return;
    popupFocus = document.activeElement;
    popup.hidden = false;
    document.body.style.overflow = "hidden";
    popupCard.focus();
  }

  if (popup) {
    setupEnquiry(document.getElementById("popupForm"), document.getElementById("popupNote"), function () {
      window.setTimeout(closePopup, 1800);
    });
    document.getElementById("popupClose").addEventListener("click", closePopup);
    // Clicking anywhere outside the form card closes it
    popup.addEventListener("click", function (e) { if (e.target === popup) closePopup(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePopup(); });

    var seen = false;
    try { seen = sessionStorage.getItem("bb_popup_seen") === "1"; } catch (e) { /* ignore */ }
    if (!seen && !location.hash) window.setTimeout(openPopup, 900);

    // Any "Apply now" link on the page closes the popup first
    document.querySelectorAll('a[href="#enquiry"]').forEach(function (a) {
      a.addEventListener("click", closePopup);
    });
  }

  /* ---------- Brochure pictures: zoom in place, click again to zoom out ---------- */
  document.querySelectorAll(".zoom-box").forEach(function (zoomBox) {
    var zoomImg = zoomBox.querySelector("img");
    zoomBox.addEventListener("click", function (e) {
      var rect = zoomBox.getBoundingClientRect();
      var fx = (e.clientX - rect.left) / rect.width;
      var fy = (e.clientY - rect.top) / rect.height;
      if (!e.clientX && !e.clientY) { fx = 0.5; fy = 0.5; }   // keyboard press

      var zoomed = zoomBox.classList.toggle("zoomed");
      zoomBox.setAttribute("aria-pressed", String(zoomed));
      if (zoomed) {
        if (rect.height > 50) zoomBox.style.height = rect.height + "px";   // frame keeps its size
        zoomBox.scrollLeft = fx * zoomImg.offsetWidth - zoomBox.clientWidth / 2;
        zoomBox.scrollTop = fy * zoomImg.offsetHeight - zoomBox.clientHeight / 2;
      } else {
        zoomBox.style.height = "";
        zoomBox.scrollLeft = 0; zoomBox.scrollTop = 0;
      }
    });
  });


  /* ---------- Gallery ---------- */
  // Used only if gallery.json cannot be loaded (for example when index.html is opened by double-click)
  var DEFAULT_GALLERY = [
    { src: "images/gallery/campus.jpg", caption: "Our campus at Knowledge Park, Ambari" },
    { src: "images/gallery/building.jpg", caption: "The school building" },
    { src: "images/gallery/smart-classroom.jpg", caption: "Smart classroom" },
    { src: "images/gallery/library.jpg", caption: "Library and resource centre" },
    { src: "images/gallery/computer-lab.jpg", caption: "Computer and AI lab" },
    { src: "images/gallery/science-lab.jpg", caption: "Science lab" },
    { src: "images/gallery/maths-lab.jpg", caption: "Maths lab" },
    { src: "images/gallery/auditorium.jpg", caption: "Grand auditorium" },
    { src: "images/gallery/music-dance.jpg", caption: "Music and dance" },
    { src: "images/gallery/art-craft.jpg", caption: "Art and craft" }
  ];

  var grid = document.getElementById("galleryGrid");
  var lightbox = document.getElementById("lightbox");
  var lbImg = document.getElementById("lbImg");
  var lbCap = document.getElementById("lbCap");
  var photos = [];
  var current = 0;
  var lastFocus = null;

  function renderGallery(list) {
    photos = list.filter(function (p) { return p && p.src; });
    grid.innerHTML = "";
    if (!photos.length) {
      grid.innerHTML = '<p class="small">Photos will be added soon.</p>';
      return;
    }
    photos.forEach(function (p, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "gallery-item";
      b.setAttribute("aria-label", "View photo: " + (p.caption || "School photo"));
      var img = document.createElement("img");
      img.src = p.src;
      img.alt = p.caption || "School photo";
      img.loading = "lazy";
      img.decoding = "async";
      var cap = document.createElement("span");
      cap.textContent = p.caption || "";
      b.appendChild(img);
      if (p.caption) b.appendChild(cap);
      b.addEventListener("click", function () { openPhoto(i); });
      grid.appendChild(b);
    });
  }

  function showPhoto(i) {
    current = (i + photos.length) % photos.length;
    lbImg.src = photos[current].src;
    lbImg.alt = photos[current].caption || "School photo";
    lbCap.textContent = photos[current].caption || "";
  }

  function openPhoto(i) {
    lastFocus = document.activeElement;
    showPhoto(i);
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    document.getElementById("lbClose").focus();
  }

  function closePhoto() {
    lightbox.hidden = true;
    lbImg.removeAttribute("src");
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }

  document.getElementById("lbClose").addEventListener("click", closePhoto);
  document.getElementById("lbPrev").addEventListener("click", function () { showPhoto(current - 1); });
  document.getElementById("lbNext").addEventListener("click", function () { showPhoto(current + 1); });
  lightbox.addEventListener("click", function (e) { if (e.target === lightbox) closePhoto(); });

  document.addEventListener("keydown", function (e) {
    if (lightbox.hidden) return;
    if (e.key === "Escape") closePhoto();
    if (e.key === "ArrowLeft") showPhoto(current - 1);
    if (e.key === "ArrowRight") showPhoto(current + 1);
  });

  // Swipe on phones
  var touchX = null;
  lightbox.addEventListener("touchstart", function (e) { touchX = e.changedTouches[0].clientX; }, { passive: true });
  lightbox.addEventListener("touchend", function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) showPhoto(current + (dx < 0 ? 1 : -1));
    touchX = null;
  }, { passive: true });

  // gallery.json is the photo list. The staff upload page (admin.html) keeps it up to date.
  fetch("gallery.json?v=" + Date.now(), { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("no list"); return r.json(); })
    .then(function (list) { renderGallery(Array.isArray(list) ? list : DEFAULT_GALLERY); })
    .catch(function () { renderGallery(DEFAULT_GALLERY); });

  /* ---------- Footer year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
