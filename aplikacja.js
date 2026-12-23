"use strict";
const KLUCZE = { plan: "trening.plan", dziennik: "trening.dziennik", gotowosc: "trening.gotowosc" };
const OPISY = { 1: "bardzo, bardzo lekko", 2: "lekko", 3: "umiarkowanie", 4: "trochę ciężko", 5: "ciężko", 6: "ciężko", 7: "bardzo ciężko", 8: "bardzo ciężko", 9: "bardzo ciężko", 10: "maksymalnie" };
const L = Logika;
const ekran = document.getElementById("ekran");
const czytaj = (k, domyslnie) => { try { return JSON.parse(localStorage.getItem(KLUCZE[k])) ?? domyslnie; } catch { return domyslnie; } };
function zapisz(k, v) {
  try { localStorage.setItem(KLUCZE[k], JSON.stringify(v)); return true; }
  catch { powiedz("Telefon nie pozwolił zapisać danych. Nic nie zostało zapisane."); return false; }
}
let plan = czytaj("plan", null);
let dziennik = czytaj("dziennik", {});
let gotowosc = czytaj("gotowosc", {});
let widok = "trening";
let dzis = L.naTekst(new Date());
let dzien = dzis;
let edycja = false;

/* Element z tekstem; dane zawsze jako tekst, nigdy jako HTML */
function el(tag, wlasc = {}, ...dzieci) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(wlasc)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "klasa") e.className = v;
    else if (v === true) e.setAttribute(k, "");
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...dzieci.flat().filter((d) => d != null && d !== false));
  return e;
}
let zegar;
function powiedz(tekst) {
  const k = document.getElementById("komunikat");
  k.textContent = tekst;
  k.className = "widac";
  clearTimeout(zegar);
  zegar = setTimeout(() => { k.className = ""; }, 5000);
}
/* Liczba nie rozstaje się z jednostką na końcu wiersza */
const razem = (t) => t.replace(/(\d) (?=(?:km|m|min|s)(?![\p{L}]))/gu, "$1\u00a0");
const dataPl = (t, opcje) => L.naDate(t).toLocaleDateString("pl-PL", opcje);
const niewyslane = () => Object.values(dziennik).filter((w) => !w.wyslano).length;

function rysuj() {
  const n = niewyslane();
  const l = document.getElementById("licznik");
  l.hidden = !n;
  l.textContent = n;
  l.setAttribute("aria-label", `, do przeniesienia: ${n}`);
  document.querySelectorAll("nav button").forEach((b) => b.setAttribute("aria-current", b.dataset.widok === widok ? "page" : "false"));
  ekran.replaceChildren(...(widok === "dane" ? ekranDane() : ekranTrening()));
}
function idz(data) { dzien = data; edycja = false; rysuj(); window.scrollTo(0, 0); }

/* ---------- Trening ---------- */
function ekranTrening() {
  if (!plan) {
    return [el("h1", {}, "Trening na dziś"), el("section", { klasa: "karta" },
      el("h2", {}, "Najpierw wczytaj plan"),
      el("p", {}, "Na komputerze zrób plik planu dwuklikiem „Aplikacja treningowa”, pozycja 1, i prześlij go na telefon."), wyborPlanu())];
  }
  const d = plan.dni.find((x) => x.data === dzien);
  const gora = el("header", { klasa: "gora" },
    el("button", { type: "button", "aria-label": "Poprzedni dzień", onclick: () => idz(L.przesun(dzien, -1)) }, "‹"),
    el("div", {}, el("h1", {}, dataPl(dzien, { weekday: "long", day: "numeric", month: "long" })),
      el("p", {}, d ? `tydzień ${d.tydzien} z ${plan.tygodni}` : "poza planem")),
    el("button", { type: "button", "aria-label": "Następny dzień", onclick: () => idz(L.przesun(dzien, 1)) }, "›"));
  const wynik = [gora];
  if (dzien !== dzis) wynik.push(el("button", { type: "button", klasa: "drugi", onclick: () => idz(dzis) }, "Wróć do dziś"));
  const wpis = dziennik[dzien];
  if (!d) wynik.push(pozaPlanem());
  else {
    const stan = dzien === dzis ? gotowosc[dzien] : null;
    const o = stan ? L.ocena(stan) : null;
    wynik.push(kartaTreningu(d, o));
    if (d.trening && dzien === dzis && !wpis) wynik.push(kartaGotowosci(stan, o));
    if (d.trening && !wpis && !(o && o.wynik === "przerwa")) wynik.push(...przygotowanie(d, o));
  }
  if (dzien <= dzis && (d || wpis)) wynik.push(kartaWpisu(d, wpis));
  const j = d && plan.dni.find((x) => x.data === L.przesun(dzien, 1));
  if (d) wynik.push(el("p", { klasa: "jutro" }, el("strong", {}, dzien === dzis ? "Jutro: " : "Następny dzień: "), j ? j.skrot : "koniec planu"));
  return wynik;
}

function pozaPlanem() {
  const pierwszy = plan.dni[0].data, ostatni = plan.dni[plan.dni.length - 1].data;
  const przed = dzien < pierwszy;
  return el("section", { klasa: "karta" },
    el("h2", {}, przed ? "Plan jeszcze się nie zaczął" : "Plan się skończył"),
    el("p", {}, przed ? `Start: ${dataPl(pierwszy, { weekday: "long", day: "numeric", month: "long" })}.` : "Teraz kilka lżejszych dni, a potem nowy plan."),
    el("button", { type: "button", klasa: "drugi", onclick: () => idz(przed ? pierwszy : ostatni) }, przed ? "Pokaż pierwszy dzień" : "Pokaż ostatni dzień"));
}

function kartaTreningu(d, o) {
  const k = el("section", { klasa: "karta trening" }, el("p", { klasa: "faza" }, d.faza));
  if (!d.trening) k.append(el("h2", {}, "Wolne"), el("p", {}, "Spacer albo nic. Odpoczynek to część planu."));
  else if (o && o.wynik === "przerwa") k.append(el("h2", {}, "Dziś przerwa"), el("p", {}, o.powod), el("p", { klasa: "cichy" }, `W planie było: ${d.skrot}`));
  else {
    const lzej = o && o.wynik === "lżej" ? d.lzej : null;
    const mocny = d.rodzaj === "Jakość";
    k.append(el("h2", {}, lzej && mocny ? "Bieg spokojny" : razem(d.opis)));
    if (lzej) k.append(el("p", { klasa: "zmiana" }, `Lżej: ${lzej.tekst}`));
    const kmIle = lzej ? lzej.km : d.km, tempo = lzej ? lzej.tempo : d.tempo;
    k.append(el("dl", {},
      kmIle ? el("div", {}, el("dt", {}, "Razem"), el("dd", {}, `${L.km(kmIle)} km`)) : null,
      tempo ? el("div", {}, el("dt", {}, "Tempo"), el("dd", {}, tempo)) : null));
    if (lzej && (mocny || lzej.km !== d.km)) k.append(el("p", { klasa: "cichy" }, `W planie było: ${d.skrot}`));
  }
  const wczoraj = dziennik[L.przesun(d.data, -1)];
  if (wczoraj && d.po_wczoraj) k.append(el("p", {}, d.po_wczoraj));
  if (d.lzejszy_tydzien) k.append(el("p", {}, d.lzejszy_tydzien));
  return k;
}

function kartaGotowosci(stan, o) {
  const k = el("section", { klasa: "karta" }, el("h2", {}, "Zanim wyjdziesz"));
  if (o) {
    const klasa = { "pełny": "dobrze", "lżej": "uwaga", przerwa: "stop" }[o.wynik];
    k.append(el("p", { klasa: `wynik ${klasa}` }, { "pełny": "Pełny trening", "lżej": "Lżej", przerwa: "Przerwa" }[o.wynik]),
      el("button", { type: "button", klasa: "drugi", onclick: () => { delete gotowosc[dzis]; zapisz("gotowosc", gotowosc); rysuj(); } }, "Zmień odpowiedzi"));
    return k;
  }
  const pola = L.PYTANIA.map(([klucz, tekst]) => el("label", { klasa: "znacznik" }, el("input", { type: "checkbox", value: klucz }), el("span", {}, tekst)));
  k.append(el("fieldset", {}, el("legend", {}, "Zaznacz, co dziś pasuje. Jeśli nic, od razu „Sprawdź”."), pola),
    el("button", { type: "button", klasa: "glowny", onclick: () => {
      gotowosc = { [dzis]: [...k.querySelectorAll("input:checked")].map((i) => i.value) };  // tylko dziś, bez historii
      if (zapisz("gotowosc", gotowosc)) { rysuj(); window.scrollTo(0, 0); }
    } }, "Sprawdź"),
    el("p", { klasa: "cichy" }, "Zalecenie lekarza albo gabinetu jest ważniejsze niż plan."));
  return k;
}

function przygotowanie(d, o) {
  const czesci = (o && o.wynik === "lżej" && d.lzej.rozgrzewka) || d.rozgrzewka;
  const lista = czesci.map((c) => el("details", { klasa: "karta" }, el("summary", {}, `Rozgrzewka: ${c.tytul}`),
    el("ul", {}, c.wiersze.map((w) => el("li", {}, w)))));
  if (d.jedzenie) lista.push(el("details", { klasa: "karta" }, el("summary", {}, "Jedzenie"), el("p", {}, d.jedzenie)));
  return lista;
}

/* ---------- Po treningu ---------- */
function kartaWpisu(d, wpis) {
  if (wpis && !edycja) {
    const co = [wpis.km ? `${L.km(wpis.km)} km` : null, wpis.minuty ? `${wpis.minuty} min` : null, L.tempo(wpis.km, wpis.minuty) || null,
      wpis.wysilek ? `wysiłek ${wpis.wysilek}` : null].filter(Boolean).join(" · ");
    return el("section", { klasa: "karta zrobione" }, el("h2", {}, "Zrobione"), el("p", { klasa: "duzy" }, co),
      wpis.uwagi ? el("p", {}, wpis.uwagi) : null,
      wpis.minuty && wpis.wysilek ? null : el("p", { klasa: "cichy" }, "Bez minut i wysiłku ten trening nie wliczy się do obciążenia tygodnia."),
      el("button", { type: "button", klasa: "drugi", onclick: () => { edycja = true; rysuj(); } }, "Popraw"));
  }
  const w = wpis || {};
  const lzej = dzien === dzis && gotowosc[dzis] && L.ocena(gotowosc[dzis]).wynik === "lżej";
  const kmPlan = d && d.trening ? (lzej ? d.lzej.km : d.km) : null;
  let wysilek = w.wysilek || null;
  const kmPole = el("input", { id: "km", inputmode: "decimal", autocomplete: "off", value: w.km ? L.km(w.km) : null, "aria-describedby": "blad" });
  const minPole = el("input", { id: "minuty", inputmode: "text", autocomplete: "off", value: w.minuty, placeholder: "65 albo 1:05", "aria-describedby": "blad" });
  const uwagi = el("textarea", { id: "uwagi", rows: "2", maxlength: "500" });
  uwagi.value = w.uwagi || "";
  const tempo = el("p", { klasa: "cichy", "aria-live": "polite" });
  const blad = el("p", { id: "blad", klasa: "blad", role: "alert" });
  const licz = () => { const t = L.tempo(L.liczba(kmPole.value), L.minuty(minPole.value)); tempo.textContent = t ? `Średnio ${t}` : ""; };
  kmPole.addEventListener("input", licz);
  minPole.addEventListener("input", licz);
  const opis = el("p", { klasa: "cichy", "aria-live": "polite" });
  const skala = el("div", { klasa: "skala", role: "group", "aria-labelledby": "wysilek-t" });
  const odswiez = () => {
    skala.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.textContent) === wysilek)));
    opis.textContent = wysilek ? `${wysilek}: ${OPISY[wysilek]}` : "Oceń cały trening, nie tylko końcówkę.";
  };
  for (let i = 1; i <= 10; i++) skala.append(el("button", { type: "button", onclick: () => { wysilek = wysilek === i ? null : i; odswiez(); } }, String(i)));
  odswiez();
  licz();
  const formularz = el("form", { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const s = L.sprawdzWpis({ km: kmPole.value, minuty: minPole.value, wysilek, uwagi: uwagi.value });
    if (s.blad) { blad.textContent = s.blad; (s.pole === "km" ? kmPole : minPole).focus(); return; }
    const nowy = { ...dziennik, [dzien]: s.wpis };
    if (!zapisz("dziennik", nowy)) return;
    dziennik = nowy;
    edycja = false;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    rysuj();
    powiedz("Zapisane w telefonie.");
  } },
  el("div", { klasa: "dwa" },
    el("div", {}, el("label", { for: "km" }, "Kilometry"), kmPole),
    el("div", {}, el("label", { for: "minuty" }, "Minuty"), minPole)),
  kmPlan ? el("button", { type: "button", klasa: "drugi maly", onclick: () => { kmPole.value = L.km(kmPlan); licz(); minPole.focus(); } }, `Tyle co w planie: ${L.km(kmPlan)} km`) : null,
  tempo, el("p", { id: "wysilek-t", klasa: "etykieta" }, "Wysiłek 1–10"), skala, opis,
  el("label", { for: "uwagi" }, "Uwagi (nieobowiązkowo)"), uwagi, blad,
  el("button", { type: "submit", klasa: "glowny" }, "Zapisz"),
  wpis ? el("div", { klasa: "dwa" },
    el("button", { type: "button", klasa: "drugi", onclick: () => { edycja = false; rysuj(); } }, "Anuluj"),
    el("button", { type: "button", klasa: "drugi", onclick: () => {
      if (!confirm("Usunąć ten wpis z telefonu?" + (wpis.wyslano ? " Jeśli jest już w Excelu, tam zostanie." : ""))) return;
      const nowy = { ...dziennik };
      delete nowy[dzien];
      if (zapisz("dziennik", nowy)) { dziennik = nowy; edycja = false; rysuj(); }
    } }, "Usuń wpis")) : null);
  if (d && !d.trening && !wpis) return el("details", { klasa: "karta" }, el("summary", {}, "Był trening? Dopisz"), formularz);
  return el("section", { klasa: "karta" }, el("h2", {}, wpis ? "Popraw wpis" : "Po treningu"), formularz);
}

/* ---------- Dane ---------- */
function wyborPlanu() {
  const pole = el("input", { type: "file", id: "plik-planu", klasa: "ukryty", onchange: async () => {
    const plik = pole.files[0];
    if (!plik) return;
    let p = null;
    try { p = JSON.parse((await plik.text()).replace(/^\uFEFF/, "")); } catch { /* komunikat niżej */ }
    const blad = L.sprawdzPlan(p);
    if (blad) { powiedz(blad); pole.value = ""; return; }
    if (!zapisz("plan", p)) return;
    plan = p;
    widok = "trening";
    idz(dzis);
    powiedz("Plan wczytany.");
  } });
  return el("div", {}, pole, el("label", { for: "plik-planu", klasa: plan ? "przycisk drugi" : "przycisk glowny" }, plan ? "Wczytaj nowy plan" : "Wczytaj plan"));
}

function oznaczWyslane(migawka) {
  const nowy = { ...dziennik };
  for (const [d, w] of Object.entries(migawka)) if (nowy[d] === w) nowy[d] = { ...w, wyslano: true };
  if (zapisz("dziennik", nowy)) dziennik = nowy;
  rysuj();
}
async function wyslij() {
  const migawka = dziennik;
  const nazwa = `Dziennik_treningu_${dzis}.txt`;
  const plik = new File([L.dziennikDoPliku(migawka)], nazwa, { type: "text/plain" });
  if (navigator.canShare && navigator.canShare({ files: [plik] })) {
    try { await navigator.share({ files: [plik] }); oznaczWyslane(migawka); powiedz("Dziennik przekazany."); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  const adres = URL.createObjectURL(plik);
  const a = el("a", { href: adres, download: nazwa });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(adres), 60000);
  oznaczWyslane(migawka);
  powiedz(`Plik ${nazwa} jest w pobranych.`);
}

function ekranDane() {
  const ile = Object.keys(dziennik).length, n = niewyslane();
  return [el("h1", {}, "Dane"),
    el("section", { klasa: "karta" }, el("h2", {}, "Dziennik do Excela"),
      el("p", {}, ile ? `Wpisów w telefonie: ${ile}. Do przeniesienia: ${n}.` : "Nie ma jeszcze żadnego wpisu."),
      el("button", { type: "button", klasa: "glowny", disabled: !ile, onclick: wyslij }, "Wyślij dziennik"),
      el("p", { klasa: "cichy" }, "Plik zapisz na OneDrive albo prześlij sobie. Na komputerze: dwuklik „Aplikacja treningowa”, pozycja 2. Wyczyszczenie danych przeglądarki kasuje dziennik w telefonie, więc przenoś go co najmniej raz w tygodniu.")),
    el("section", { klasa: "karta" }, el("h2", {}, "Plan"), el("p", {}, plan ? plan.nazwa : "Brak planu."), wyborPlanu(),
      el("p", { klasa: "cichy" }, "Nowy plan nie kasuje dziennika.")),
    el("section", { klasa: "karta" }, el("h2", {}, "Gdzie są dane"),
      el("p", {}, "Plan, dziennik i ocena gotowości są tylko w tym telefonie. Aplikacja niczego nie wysyła sama. Ocena gotowości nie trafia do pliku z dziennikiem i znika po następnej ocenie."))];
}

document.querySelectorAll("nav button").forEach((b) => b.addEventListener("click", () => {
  widok = b.dataset.widok;
  edycja = false;
  if (widok === "trening") dzien = dzis;
  rysuj();
  window.scrollTo(0, 0);
}));
/* Telefon trzyma aplikację otwartą przez noc: po powrocie sprawdź, czy zmienił się dzień */
document.addEventListener("visibilitychange", () => {
  const teraz = L.naTekst(new Date());
  if (document.hidden || teraz === dzis) return;
  if (dzien === dzis && !edycja) dzien = teraz;
  dzis = teraz;
  if (!edycja) rysuj();
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
rysuj();
