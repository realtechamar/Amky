// Logik der statischen Download-Seite (Systemerkennung, Deutsch/Englisch, Kopieren, lokaler QR-Code).
(function () {
  "use strict";

  var BASE = "https://github.com/realtechamar/Amky/releases/latest/download/";
  var FILES = {
    windows: BASE + "Amky-Windows-Setup.exe",
    android: BASE + "Amky-Android.apk",
    deb: BASE + "Amky-Linux-Debian-Ubuntu.deb",
    arch: BASE + "Amky-Linux-Arch.pkg.tar.zst",
    appimage: BASE + "Amky-Linux.AppImage",
    ios: "./app/",
  };

  var COMMANDS = {
    deb: "sudo apt install ./Amky-Linux-Debian-Ubuntu.deb",
    arch: "sudo pacman -U ./Amky-Linux-Arch.pkg.tar.zst",
    appimage: "chmod +x Amky-Linux.AppImage && ./Amky-Linux.AppImage",
  };

  var TEXTS = {
    de: {
      pageTitle: "Amky herunterladen – Offline-Lern-App",
      badgeOffline: "Kostenlos · Open Source · 100 % offline",
      heroTitle: "Offline lernen mit Lernkarten, Quiz und Audio",
      heroSub: "Kein Konto, keine Werbung, keine Cloud. Alle Themen und dein Lernfortschritt bleiben lokal auf deinem Gerät.",
      detectedWindows: "Erkannt: Windows",
      detectedAndroid: "Erkannt: Android",
      detectedLinux: "Erkannt: Linux",
      detectedIos: "Erkannt: iPhone / iPad",
      detectedOther: "System wählen",
      dlWindows: "Amky für Windows herunterladen",
      dlAndroid: "Amky für Android herunterladen (APK)",
      dlLinuxHint: "Wähle das passende Paket für dein Linux-System:",
      dlIos: "Amky auf dem iPhone öffnen",
      iosStep1: "1. In Safari öffnen.",
      iosStep2: "2. Auf Teilen tippen.",
      iosStep3: "3. «Zum Home-Bildschirm» wählen.",
      iosNote: "Hinweis: Öffne Amky danach immer über das Symbol auf dem Home-Bildschirm – der Speicher im Safari-Tab ist davon getrennt.",
      winHint: "Windows warnt: Weitere Informationen > Trotzdem ausführen",
      androidHint: "Installation aus dieser Quelle erlauben",
      qrLabel: "QR-Code für Android-APK scannen",
      qrAria: "QR-Code zum Herunterladen der Amky Android-APK",
      otherSystems: "Andere Systeme",
      windowsTitle: "Windows",
      windowsDesc: "Setup ohne Administratorrechte (64-Bit).",
      androidTitle: "Android",
      androidDesc: "Direkte APK-Installation ohne App-Store.",
      linuxTitle: "Linux",
      linuxDesc: "Drei Pakete für Ubuntu/Debian, Arch/CachyOS oder jedes Linux-System.",
      linuxDebLabel: "Ubuntu / Debian (.deb)",
      linuxArchLabel: "Arch / CachyOS (.pkg.tar.zst)",
      linuxAppImageLabel: "Alle Systeme (AppImage)",
      downloadBtn: "Herunterladen",
      copyBtn: "Kopieren",
      copiedBtn: "Kopiert",
      iosTitle: "iPhone / iPad",
      iosDesc: "Läuft direkt in Safari als Offline-Web-App auf dem Home-Bildschirm.",
      feat1Title: "Lernkarten, Quiz & mehr",
      feat1Body: "FSRS-6-Wiederholung, Active Recall, Prüfungsmodus, Tippen, Memory, Lückentext, Pomodoro und Audio.",
      feat2Title: "Deutsch & Englisch",
      feat2Body: "Drei vorinstallierte Themen zum sofort Ausprobieren – eigene Themen von Hand oder mit einer KI deiner Wahl.",
      feat3Title: "Deine Daten gehören dir",
      feat3Body: "Kein Tracking, keine Server. Offenes JSON-Format, tägliche Backups und Export als ZIP oder Anki-CSV.",
      footerLicense: "Lizenz: GNU GPL-3.0",
      footerSource: "Quellcode auf GitHub",
      footerPrivacy: "Alle Daten bleiben lokal.",
    },
    en: {
      pageTitle: "Download Amky – Offline Study App",
      badgeOffline: "Free · Open Source · 100% offline",
      heroTitle: "Learn offline with flashcards, quizzes, and audio",
      heroSub: "No account, no ads, no cloud. All your topics and study progress stay locally on your device.",
      detectedWindows: "Detected: Windows",
      detectedAndroid: "Detected: Android",
      detectedLinux: "Detected: Linux",
      detectedIos: "Detected: iPhone / iPad",
      detectedOther: "Choose your system",
      dlWindows: "Download Amky for Windows",
      dlAndroid: "Download Amky for Android (APK)",
      dlLinuxHint: "Pick the right package for your Linux distribution:",
      dlIos: "Open Amky on iPhone",
      iosStep1: "1. Open in Safari.",
      iosStep2: "2. Tap Share.",
      iosStep3: "3. Choose “Add to Home Screen”.",
      iosNote: "Note: Always open Amky from the Home Screen icon afterwards – storage in a Safari tab is separate.",
      winHint: "Windows warning: More info > Run anyway",
      androidHint: "Allow installation from this source",
      qrLabel: "Scan QR code for Android APK",
      qrAria: "QR code to download the Amky Android APK",
      otherSystems: "Other systems",
      windowsTitle: "Windows",
      windowsDesc: "Installer without admin rights (64-bit).",
      androidTitle: "Android",
      androidDesc: "Direct APK install without an app store.",
      linuxTitle: "Linux",
      linuxDesc: "Three packages for Ubuntu/Debian, Arch/CachyOS, or any Linux distribution.",
      linuxDebLabel: "Ubuntu / Debian (.deb)",
      linuxArchLabel: "Arch / CachyOS (.pkg.tar.zst)",
      linuxAppImageLabel: "All Linux systems (AppImage)",
      downloadBtn: "Download",
      copyBtn: "Copy",
      copiedBtn: "Copied",
      iosTitle: "iPhone / iPad",
      iosDesc: "Runs offline directly from Safari and your Home Screen.",
      feat1Title: "Flashcards, quizzes & more",
      feat1Body: "FSRS-6 spaced repetition, Active Recall, exam mode, typing, Memory, cloze, Pomodoro, and audio.",
      feat2Title: "German & English",
      feat2Body: "Three preinstalled topics ready to try – create your own manually or with any AI of your choice.",
      feat3Title: "Your data stays yours",
      feat3Body: "No tracking, no servers. Open JSON format, daily backups, and export as ZIP or Anki CSV.",
      footerLicense: "License: GNU GPL-3.0",
      footerSource: "Source code on GitHub",
      footerPrivacy: "All data stays local.",
    },
  };

  function detectOs() {
    var ua = navigator.userAgent || "";
    var plat = navigator.platform || "";
    if (/Android/i.test(ua)) return "android";
    if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(plat) && navigator.maxTouchPoints > 1)) return "ios";
    if (/Windows|Win32|Win64/i.test(ua) || /Win/i.test(plat)) return "windows";
    if (/Linux|X11/i.test(ua) || /Linux/i.test(plat)) return "linux";
    return "other";
  }

  function initialLang() {
    try {
      var saved = localStorage.getItem("amky-docs-lang");
      if (saved === "de" || saved === "en") return saved;
    } catch (_err) {
      // Speicher gesperrt
    }
    var browser = (navigator.language || "").toLowerCase();
    return browser.indexOf("en") === 0 ? "en" : "de";
  }

  var lang = initialLang();
  var os = detectOs();

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    return node;
  }

  function iosStepIcon(kind) {
    var svg = svgEl("svg", {
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      class: "ios-symbol",
    });
    if (kind === "safari") {
      svg.appendChild(svgEl("circle", { cx: "12", cy: "12", r: "9" }));
      svg.appendChild(svgEl("polygon", { points: "15.5,8.5 13.4,13.4 8.5,15.5 10.6,10.6", fill: "currentColor", stroke: "none" }));
    } else if (kind === "share") {
      svg.appendChild(svgEl("path", { d: "M12 3v12" }));
      svg.appendChild(svgEl("path", { d: "M8 7l4-4 4 4" }));
      svg.appendChild(svgEl("path", { d: "M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" }));
    } else {
      svg.appendChild(svgEl("rect", { x: "3", y: "3", width: "18", height: "18", rx: "4" }));
      svg.appendChild(svgEl("path", { d: "M12 8v8" }));
      svg.appendChild(svgEl("path", { d: "M8 12h8" }));
    }
    return svg;
  }

  function buildIosGuide(dict) {
    var frag = document.createDocumentFragment();
    var list = el("ol", "ios-schritte");
    var steps = [
      { icon: "safari", text: dict.iosStep1 },
      { icon: "share", text: dict.iosStep2 },
      { icon: "home", text: dict.iosStep3 },
    ];
    steps.forEach(function (step) {
      var li = el("li", "ios-schritt");
      li.appendChild(iosStepIcon(step.icon));
      li.appendChild(el("span", "", step.text));
      list.appendChild(li);
    });
    frag.appendChild(list);
    frag.appendChild(el("div", "hinweis-kasten", dict.iosNote));
    return frag;
  }

  function buildLinuxList(dict) {
    var items = [
      { label: dict.linuxDebLabel, href: FILES.deb, cmd: COMMANDS.deb },
      { label: dict.linuxArchLabel, href: FILES.arch, cmd: COMMANDS.arch },
      { label: dict.linuxAppImageLabel, href: FILES.appimage, cmd: COMMANDS.appimage },
    ];
    var wrap = el("div", "linux-knoepfe");
    items.forEach(function (item) {
      var row = el("div", "linux-zeile");
      var head = el("div", "linux-zeile-kopf");
      head.appendChild(el("span", "linux-label", item.label));

      var link = el("a", "knopf-sekundaer", dict.downloadBtn);
      link.href = item.href;
      head.appendChild(link);

      var cmdRow = el("div", "befehl-zeile");
      cmdRow.appendChild(el("code", "", item.cmd));
      var copy = el("button", "kopieren-knopf", dict.copyBtn);
      copy.type = "button";
      copy.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(item.cmd).then(function () {
            copy.textContent = dict.copiedBtn;
            setTimeout(function () { copy.textContent = dict.copyBtn; }, 1800);
          });
        }
      });
      cmdRow.appendChild(copy);

      row.appendChild(head);
      row.appendChild(cmdRow);
      wrap.appendChild(row);
    });
    return wrap;
  }

  function render() {
    var dict = TEXTS[lang];
    document.documentElement.lang = lang;
    document.title = dict.pageTitle;

    var btnDe = document.getElementById("lang-de");
    var btnEn = document.getElementById("lang-en");
    if (btnDe && btnEn) {
      btnDe.setAttribute("aria-pressed", String(lang === "de"));
      btnEn.setAttribute("aria-pressed", String(lang === "en"));
    }

    // Statische Text-Knoten per data-i18n aktualisieren
    var nodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute("data-i18n");
      if (key && key in dict) nodes[i].textContent = dict[key];
    }

    // Hero-Download-Bereich passend zum erkannten System
    var primary = document.getElementById("hero-aktion");
    var qrBox = document.getElementById("qr-box");
    var qrSlot = document.getElementById("qr-slot");
    var qrCaption = document.getElementById("qr-text");
    if (primary) {
      primary.innerHTML = "";
      if (os === "windows") {
        var winBtn = el("a", "haupt-download", dict.dlWindows);
        winBtn.href = FILES.windows;
        primary.appendChild(winBtn);
        primary.appendChild(el("div", "hinweis-kasten", dict.winHint));
      } else if (os === "android") {
        var andBtn = el("a", "haupt-download", dict.dlAndroid);
        andBtn.href = FILES.android;
        primary.appendChild(andBtn);
        primary.appendChild(el("div", "hinweis-kasten", dict.androidHint));
      } else if (os === "linux") {
        primary.appendChild(el("p", "system-hinweis", dict.dlLinuxHint));
        primary.appendChild(buildLinuxList(dict));
      } else if (os === "ios") {
        var iosBtn = el("a", "haupt-download", dict.dlIos);
        iosBtn.href = FILES.ios;
        primary.appendChild(iosBtn);
        primary.appendChild(buildIosGuide(dict));
      } else {
        var fallback = el("a", "haupt-download", dict.otherSystems);
        fallback.href = "#andere-systeme";
        primary.appendChild(fallback);
      }
    }

    // Lokaler QR-Code auf PC-Ansicht fuer Android-APK
    var isDesktop = os !== "android" && os !== "ios";
    if (qrBox && qrSlot && qrCaption) {
      qrBox.hidden = !isDesktop;
      qrCaption.textContent = dict.qrLabel;
      if (isDesktop && window.AmkyQr) {
        qrSlot.innerHTML = "";
        qrSlot.appendChild(window.AmkyQr.createQrSvgElement(document, FILES.android, dict.qrAria));
      }
    }

    // Andere Systeme
    var otherGrid = document.getElementById("andere-systeme-raster");
    if (otherGrid) {
      otherGrid.innerHTML = "";

      if (os !== "windows") {
        var wCard = el("article", "system-karte");
        wCard.appendChild(el("h3", "", dict.windowsTitle));
        wCard.appendChild(el("p", "system-hinweis", dict.windowsDesc));
        wCard.appendChild(el("div", "hinweis-kasten", dict.winHint));
        var wAct = el("div", "system-aktionen");
        var wLink = el("a", "knopf-sekundaer", dict.downloadBtn);
        wLink.href = FILES.windows;
        wAct.appendChild(wLink);
        wCard.appendChild(wAct);
        otherGrid.appendChild(wCard);
      }

      if (os !== "android") {
        var aCard = el("article", "system-karte");
        aCard.appendChild(el("h3", "", dict.androidTitle));
        aCard.appendChild(el("p", "system-hinweis", dict.androidDesc));
        aCard.appendChild(el("div", "hinweis-kasten", dict.androidHint));
        var aAct = el("div", "system-aktionen");
        var aLink = el("a", "knopf-sekundaer", dict.downloadBtn);
        aLink.href = FILES.android;
        aAct.appendChild(aLink);
        aCard.appendChild(aAct);
        otherGrid.appendChild(aCard);
      }

      if (os !== "ios") {
        var iCard = el("article", "system-karte voll");
        iCard.appendChild(el("h3", "", dict.iosTitle));
        iCard.appendChild(el("p", "system-hinweis", dict.iosDesc));
        var iAct = el("div", "system-aktionen");
        var iLink = el("a", "knopf-sekundaer", dict.dlIos);
        iLink.href = FILES.ios;
        iAct.appendChild(iLink);
        iCard.appendChild(iAct);
        iCard.appendChild(buildIosGuide(dict));
        otherGrid.appendChild(iCard);
      }

      if (os !== "linux") {
        var lCard = el("article", "system-karte voll");
        lCard.appendChild(el("h3", "", dict.linuxTitle));
        lCard.appendChild(el("p", "system-hinweis", dict.linuxDesc));
        lCard.appendChild(buildLinuxList(dict));
        otherGrid.appendChild(lCard);
      }
    }
  }

  function setLang(next) {
    lang = next;
    try {
      localStorage.setItem("amky-docs-lang", next);
    } catch (_err) {
      // ignorieren
    }
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var btnDe = document.getElementById("lang-de");
    var btnEn = document.getElementById("lang-en");
    if (btnDe) btnDe.addEventListener("click", function () { setLang("de"); });
    if (btnEn) btnEn.addEventListener("click", function () { setLang("en"); });
    render();
  });
})();
