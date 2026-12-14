/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/accueil.js
   PAGE    : index.html (Landing page de promotion)
   RÔLE    : - héro avec produit vedette + mini-cartes
             - cartes « univers » (vers catalogue.php?cat=…)
             - sélection « vedettes » du catalogue
             - emplacement vidéo de promotion (repli si absent)
             - appel à l'inscription adapté à la session
   Le catalogue complet vit sur catalogue.php (js/catalogue.js).
   ============================================================= */

"use strict";

/* Produits mis en avant dans le hero (fan de 5 cartes) */
const HERO_FAN_IDS = [6, 4, 1, 7, 3];
const VEDETTES_IDS = [1, 7, 13, 10];

const ICONES_UNIVERS = {
  audio: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9 9 0 0 1 0 14"/></svg>`,
  informatique: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
  gaming: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="11" x2="10" y2="11"/><line x1="8" y1="9" x2="8" y2="13"/><line x1="15" y1="12" x2="15.01" y2="12"/><line x1="18" y1="10" x2="18.01" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.98 3.59c-.006.052-.01.101-.017.152C2.18 12.69 1.75 17.38 2.5 19c.75 1.61 2.36 1.09 3.5 0a41.4 41.4 0 0 1 2.19-2H16a41.4 41.4 0 0 1 2.19 2c1.14 1.09 2.75 1.61 3.5 0 .75-1.62.32-6.31-.18-10.26A4 4 0 0 0 17.32 5Z"/></svg>`,
  accessoires: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>`,
};

/* ---------- Héro : éventail de produits ---------- */

function peindreHeroFan() {
  const fan = $("#hero-fan");
  if (!fan) return;

  const produits = HERO_FAN_IDS.map(trouverProduit).filter(Boolean);
  const tous = listeProduitsCourants();
  for (const p of tous) {
    if (produits.length >= 5) break;
    if (!produits.some((choisi) => Number(choisi.id) === Number(p.id))) produits.push(p);
  }
  fan.innerHTML = produits
    .slice(0, 5)
    .map(
      (produit, index) => `
      <a class="hero-card hero-card--${index + 1}" href="${urlFiche(
        produit
      )}" aria-label="Voir ${echapperHTML(produit.nom)}">
        ${imageProduitHTML(produit, "icone-produit--hero")}
      </a>`
    )
    .join("");

  installerSecoursImages(fan);
}

/* ---------- Univers (lien vers catalogue.php?cat=…) ---------- */

function peindreUnivers() {
  const conteneur = $("#univers-grille");
  conteneur.innerHTML = CATEGORIES.map((categorie) => {
    const quantite = listeProduitsCourants().filter(
      (p) => String(p.categorie || "").toLowerCase() === categorie.id
    ).length;
    return `
      <a class="univers__card" href="catalogue.php?cat=${encodeURIComponent(
        categorie.id
      )}">
        <span class="univers__icone">${ICONES_UNIVERS[categorie.id] ?? ""}</span>
        <span class="univers__nom">${echapperHTML(categorie.label)}</span>
        <span class="univers__compte num">${quantite} produit(s)</span>
        <span class="univers__fleche" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </span>
      </a>`;
  }).join("");
}

/* ---------- Vedettes (aperçu du catalogue) ---------- */

function peindreVedettes() {
  const conteneur = $("#vedette-grille");
  const produits = VEDETTES_IDS.map(trouverProduit).filter(Boolean);
  const tous = listeProduitsCourants();
  for (const p of tous) {
    if (produits.length >= 4) break;
    if (!produits.some((choisi) => Number(choisi.id) === Number(p.id))) produits.push(p);
  }
  conteneur.innerHTML = produits.slice(0, 4).map((p) => carteProduitHTML(p)).join("");
  installerSecoursImages(conteneur);

  const total = listeProduitsCourants().length;
  $("#compte-vedette").textContent = `Un aperçu — ${total} produits en ligne`;
  $("#apprecie-cta-tout").textContent = `Voir les ${total} produits du catalogue`;
}

/* ---------- Vidéo de promotion (autoplay au défilement) ---------- */

function installerPromoVideo() {
  const bloc = $("#bloc-promo-video");
  const video = bloc?.querySelector("video");
  const lancer = $("#promo-lancer");
  const boutonSon = $("#promo-son");
  if (!bloc || !video || !lancer) return;

  const meta = lancer.querySelector(".promo-video__meta");
  const observateurDisponible = "IntersectionObserver" in window;
  let sourceChoisie = false;
  let autoplayTente = false;
  let enVue = false;
  let pauseParSortie = false;
  let pauseUtilisateur = false;

  function infosConnexion() {
    return navigator.connection || {};
  }

  /* Le fichier 720p est le défaut. Sur petit écran, en économie de
     données ou sur un réseau 2G, on bascule sur la version 540p
     (1,6 Mo au lieu de 2,8 Mo) juste avant la lecture. */
  function choisirSource() {
    if (sourceChoisie) return;
    sourceChoisie = true;
    const mobile = video.dataset.mobileSrc;
    const petitEcran = window.matchMedia("(max-width: 640px)").matches;
    const connexion = infosConnexion();
    const economie = Boolean(connexion.saveData);
    const lent = /(^|-)2g$/.test(connexion.effectiveType || "");
    if (mobile && (petitEcran || economie || lent)) {
      video.src = mobile;
      video.load();
    }
  }

  /* L'autoplay est refusé par les navigateurs avec son : on démarre
     toujours en silencieux, puis on propose d'activer le son.
     On l'évite aussi en économie de données, sur 2G et si la personne
     demande moins d'animations. */
  function autoplayAutorise() {
    const connexion = infosConnexion();
    const economie = Boolean(connexion.saveData);
    const lent = /(^|-)2g$/.test(connexion.effectiveType || "");
    const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return !economie && !lent && !mouvementReduit;
  }

  function afficherBoutonSon() {
    if (!boutonSon) return;
    const enLecture = bloc.classList.contains("promo-video--lecture");
    boutonSon.hidden = !(enLecture && video.muted && !video.paused && !video.ended);
  }

  function preparerLecture(auto) {
    choisirSource();
    video.controls = true;
    if (auto) {
      video.muted = true;
    } else {
      video.muted = false;
      video.volume = 1;
      video.focus({ preventScroll: true });
    }
    bloc.classList.add("promo-video--chargement");
    const lecture = video.play();
    if (lecture && typeof lecture.catch === "function") {
      lecture.catch(() => {
        if (!video.paused) return;
        bloc.classList.remove("promo-video--chargement", "promo-video--lecture");
        video.controls = false;
        if (!auto) meta.textContent = "Lecture impossible — réessayez";
        afficherBoutonSon();
      });
    }
  }

  function relancer() {
    const lecture = video.play();
    if (lecture && typeof lecture.catch === "function") {
      lecture.catch(() => {
        if (video.muted) return;
        video.muted = true;
        video.play().catch(() => {});
      });
    }
  }

  function lire() {
    pauseUtilisateur = false;
    enVue = true; /* le bouton n'est cliquable que si le bloc est visible */
    preparerLecture(false);
  }

  lancer.addEventListener("click", lire);

  if (boutonSon) {
    boutonSon.addEventListener("click", () => {
      video.muted = false;
      video.volume = 1;
      afficherBoutonSon();
      video.focus({ preventScroll: true });
    });
  }

  video.addEventListener("playing", () => {
    bloc.classList.remove("promo-video--chargement");
    bloc.classList.add("promo-video--lecture");
    meta.textContent = "30 s · avec son";
    pauseUtilisateur = false;
    /* Si la personne a quitté le bloc pendant le chargement. */
    if (observateurDisponible && !enVue) {
      pauseParSortie = true;
      video.pause();
    }
    afficherBoutonSon();
  });

  video.addEventListener("play", () => {
    pauseParSortie = false;
    afficherBoutonSon();
  });

  video.addEventListener("pause", () => {
    if (!video.ended && enVue) pauseUtilisateur = true;
    afficherBoutonSon();
  });

  video.addEventListener("volumechange", afficherBoutonSon);

  video.addEventListener("error", () => {
    bloc.classList.remove("promo-video--chargement", "promo-video--lecture");
    meta.textContent = "Vidéo indisponible pour le moment";
    video.controls = false;
    afficherBoutonSon();
  }, true);

  if (!observateurDisponible) return;

  const observateur = new IntersectionObserver((entrees) => {
    entrees.forEach((entree) => {
      if (entree.isIntersecting) {
        enVue = true;
        if (!autoplayTente) {
          autoplayTente = true;
          if (autoplayAutorise()) preparerLecture(true);
        } else if (pauseParSortie && !pauseUtilisateur && !video.ended && video.paused) {
          pauseParSortie = false;
          relancer();
        }
      } else {
        enVue = false;
        if (!video.paused && !video.ended) {
          pauseParSortie = true;
          video.pause();
        }
      }
    });
  }, { threshold: 0.5 });

  observateur.observe(bloc);
}

/* ---------- CTA d'inscription adapté à la session ---------- */

function adapterCtaInscription() {
  /* La session PHP est exposée par index.php via window.SESSION_CLIENT. */
  let session = null;
  if (window.SESSION_CLIENT && window.SESSION_CLIENT.connecte) {
    session = { nomComplet: window.SESSION_CLIENT.nom || "" };
  } else if (typeof Session !== "undefined" && typeof Session.lire === "function") {
    session = Session.lire();
  }
  if (!session) return;

  /* Visiteur déjà connecté : on l'oriente vers son espace. */
  const actions = $("#cta-band-actions");
  if (actions) {
    actions.innerHTML = `
      <a class="btn btn--blanc" href="profil.php">Mon espace client</a>
      <a class="btn btn--contour-blanc" href="catalogue.php">Voir le catalogue</a>`;
  }

  const notif = $("#hero-notif-compte");
  if (notif) {
    notif.hidden = false;
    notif.innerHTML = `Bienvenue, ${echapperHTML(
      session.nomComplet
    )} ! <a href="profil.php">Accédez à votre espace client</a>`;
  }
}

/* ---------- Initialisation de la page ---------- */

function initAccueil() {
  initUI();

  peindreHeroFan();
  peindreUnivers();
  peindreVedettes();
  installerPromoVideo();
  adapterCtaInscription();
}

document.addEventListener("DOMContentLoaded", initAccueil);
