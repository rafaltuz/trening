/* Reguły bez ekranu, żeby dało się je sprawdzić testem (node). */
"use strict";
const Logika = (() => {
  const PYTANIA = [
    ["sen", "Sen wyraźnie krótszy lub gorszy niż zwykle"],
    ["zmeczenie", "Zmęczenie albo ciężkie nogi od kilku dni"],
    ["infekcja", "Katar bez gorączki albo infekcja w ostatnich 2 tygodniach"],
    ["bol", "Ból, który zmienia krok"],
    ["objawy", "Gorączka, dreszcze albo bóle mięśni jak przy grypie"],
  ];

  /* Punkty jak w planie. Ból zmieniający krok i gorączka od razu oznaczają przerwę, katar to „lżej”. */
  function ocena(zaznaczone) {
    const z = new Set(zaznaczone);
    if (z.has("objawy")) return { wynik: "przerwa", powod: "Bez treningu. Po chorobie najpierw kilka dni samego biegu spokojnego." };
    if (z.has("bol")) return { wynik: "przerwa", powod: "Przerwa od biegania, spacer tak. Nie mija w kilka dni: lekarz albo fizjoterapeuta." };
    const punkty = ["sen", "zmeczenie", "infekcja"].filter((k) => z.has(k)).length;
    if (punkty >= 2) return { wynik: "przerwa", powod: "Dziś odpoczynek albo spacer. Jutro ocena od nowa." };
    return punkty === 1 ? { wynik: "lżej", powod: "" } : { wynik: "pełny", powod: "Trening według planu." };
  }

  const dwie = (n) => String(n).padStart(2, "0");
  const naTekst = (d) => `${d.getFullYear()}-${dwie(d.getMonth() + 1)}-${dwie(d.getDate())}`;
  const naDate = (t) => { const [r, m, d] = t.split("-").map(Number); return new Date(r, m - 1, d, 12); };
  function przesun(t, ile) { const d = naDate(t); d.setDate(d.getDate() + ile); return naTekst(d); }

  /* "12,5" → 12.5; puste → null; śmieci → NaN */
  function liczba(tekst) {
    const t = String(tekst ?? "").trim().replace(",", ".");
    if (!t) return null;
    return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }
  const km = (x) => String(Math.round(x * 100) / 100).replace(".", ",");

  /* Minuty: „62” albo „1:02” (godziny:minuty) */
  function minuty(tekst) {
    const g = /^\s*(\d{1,2}):([0-5]\d)\s*$/.exec(tekst ?? "");
    return g ? Number(g[1]) * 60 + Number(g[2]) : liczba(tekst);
  }

  function sprawdzWpis(p) {
    const w = { km: liczba(p.km), minuty: minuty(p.minuty), wysilek: p.wysilek || null, uwagi: (p.uwagi || "").trim().slice(0, 500) };
    if (Number.isNaN(w.km) || (w.km !== null && (w.km < 0.1 || w.km > 150))) return { blad: "Kilometry: wpisz liczbę, np. 12,5.", pole: "km" };
    if (w.km !== null) w.km = Math.round(w.km * 100) / 100;
    if (Number.isNaN(w.minuty) || (w.minuty !== null && (w.minuty < 1 || w.minuty > 1440 || !Number.isInteger(w.minuty))))
      return { blad: "Minuty: wpisz całą liczbę, np. 65, albo 1:05.", pole: "minuty" };
    if (w.km === null && w.minuty === null) return { blad: "Wpisz kilometry albo minuty.", pole: "km" };
    return { wpis: w };
  }

  function tempo(kmIle, min) {
    if (!(kmIle > 0) || !(min > 0)) return "";
    const s = Math.round((min * 60) / kmIle);
    return `${Math.floor(s / 60)}:${dwie(s % 60)} min/km`;
  }

  function sprawdzPlan(p) {
    if (!p || p.format !== "trening-plan" || !Array.isArray(p.dni) || !p.dni.length) return "To nie jest plik planu z komputera („…_telefon.json”).";
    if (p.wersja !== 1) return "Plan jest z innej wersji aplikacji. Zrób nowy plik na komputerze.";
    const ok = p.dni.every((d) => d && /^\d{4}-\d\d-\d\d$/.test(d.data) && typeof d.skrot === "string" &&
      (!d.trening || (typeof d.opis === "string" && Array.isArray(d.rozgrzewka) && d.lzej)));
    return ok ? "" : "Plik planu jest uszkodzony. Zrób nowy na komputerze.";
  }

  /* Do pliku idą tylko wpisy po treningu. Ocena gotowości zostaje w telefonie. */
  function dziennikDoPliku(wpisy) {
    return JSON.stringify({
      format: "trening-dziennik", wersja: 1,
      wpisy: Object.keys(wpisy).sort().map((data) => {
        const { km: k, minuty: m, wysilek, uwagi } = wpisy[data];
        return { data, km: k, minuty: m, wysilek, uwagi };
      }),
    }, null, 1);
  }

  /* Karta „Siła i sprawność” (karta_sila.py, zgodność pilnuje test_aplikacja.py). strony = osobno na każdą nogę albo bok. */
  const SILA = [
    { nazwa: "Przysiad", uwaga: "kolana nad stopami, plecy proste",
      start: { jak: "do krzesła", serie: 2, powt: 10 }, dalej: { jak: "bez krzesła, wolno w dół (3 s)", serie: 3, powt: 12 } },
    { nazwa: "Wykrok w tył", uwaga: "krok spokojny, tułów prosto",
      start: { jak: "z podparciem o ścianę", serie: 2, powt: 8, strony: "noga" }, dalej: { jak: "bez podparcia", serie: 3, powt: 10, strony: "noga" } },
    { nazwa: "Wspięcia na palce", uwaga: "powoli w dół, pełny zakres",
      start: { jak: "obie nogi", serie: 2, powt: 15 }, dalej: { jak: "jedna noga na stopniu", serie: 3, powt: 12, strony: "noga" } },
    { nazwa: "Mostek biodrowy", uwaga: "pośladki napięte, bez wyginania pleców",
      start: { jak: "obie nogi", serie: 2, powt: 12 }, dalej: { jak: "jedna noga", serie: 3, powt: 10, strony: "noga" } },
    { nazwa: "Deska", uwaga: "ciało w jednej linii, oddychaj",
      start: { jak: "na kolanach", serie: 2, sek: 20 }, dalej: { jak: "na przedramionach", serie: 3, sek: 40 } },
    { nazwa: "Deska bokiem", uwaga: "biodro wysoko",
      start: { jak: "na kolanach", serie: 2, sek: 15, strony: "bok" }, dalej: { jak: "na stopach", serie: 3, sek: 30, strony: "bok" } },
    { nazwa: "Stanie na jednej nodze", uwaga: "przy myciu zębów też się liczy",
      start: { jak: "ręka przy ścianie", serie: 2, sek: 30, strony: "noga" },
      dalej: { jak: "z zamkniętymi oczami albo na poduszce", serie: 2, sek: 30, strony: "noga" } },
  ];
  const PRZERWA_SERIA = 45, ZMIANA_STRONY = 5;  // sekundy; własne założenie, przerwę można pominąć

  /* Trening siły jako lista kroków: ćwiczenie, seria, strona i przerwa po kroku. */
  function krokiSily(etap) {
    const kroki = [];
    SILA.forEach((c, nr) => {
      const p = c[etap];
      const strony = p.strony ? ["lewa", "prawa"].map((s) => (p.strony === "bok" ? `${s} strona` : `${s} noga`)) : [""];
      for (let seria = 1; seria <= p.serie; seria++) strony.forEach((strona, i) => kroki.push({
        nr: nr + 1, nazwa: c.nazwa, jak: p.jak, uwaga: c.uwaga, seria, serie: p.serie, strona, powt: p.powt || null, sek: p.sek || null,
        przerwa: i < strony.length - 1 ? ZMIANA_STRONY : PRZERWA_SERIA }));
    });
    kroki[kroki.length - 1].przerwa = 0;
    return kroki;
  }
  /* Ile sekund zostało: liczone z zegara, więc uśpiony ekran niczego nie gubi. */
  const zostalo = (koniec, teraz) => Math.max(0, Math.ceil((koniec - teraz) / 1000));

  return { SILA, krokiSily, zostalo, PYTANIA, ocena, naTekst, naDate, przesun, liczba, km, minuty, sprawdzWpis, tempo, sprawdzPlan, dziennikDoPliku };
})();
if (typeof module !== "undefined") module.exports = Logika;
