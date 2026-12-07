/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/donnees-demo.js
   RÔLE    : données de démonstration pour les espaces client,
             livreur et administration ( livres commandes, livreurs).
             Chargez ce module sur les pages qui en ont besoin :
             il ne s'amorce que si le local storage est vide.
   INTEGRATION BACK-END : tout ce module disparaît quand l'API
             PHP sera branchée (les vraies données viendront de MySQL).
   ============================================================= */

"use strict";

const DonneesDemo = {
  nomCompletClient: "Aya Traoré",
  contactClient: "+225 05 44 55 66 77",

  livreurs() {
    return [
      {
        id: 1,
        nomComplet: "Bakary Koné",
        email: "bakary.kone@appstore.ci",
        localisation: "Yopougon, Abidjan",
        contact: "+225 07 11 22 33 44",
        motDePasse: "Livreur2026!",
        cni: "CI 0123456789",
        description: "Moto, 5 ans d'expérience de livraison à Abidjan.",
        profession: "Livreur",
        actif: true,
      },
      {
        id: 2,
        nomComplet: "Fatou Diomandé",
        email: "fatou.diomande@appstore.ci",
        localisation: "Marcory, Abidjan",
        contact: "+225 01 55 66 77 88",
        motDePasse: "Livreur2026!",
        cni: "CI 0987654321",
        description: "Tricycle, spécialisée dans les quartiers denses.",
        profession: "Livreuse",
        actif: true,
      },
      {
        id: 3,
        nomComplet: "Ibrahim Sawadogo",
        email: "ibrahim.sawadogo@appstore.ci",
        localisation: "Bouaké",
        contact: "+225 05 99 88 77 66",
        motDePasse: "Livreur2026!",
        cni: "CI 0456789123",
        description: "Voiture utilitaire, livraisons inter-villes.",
        profession: "Chauffeur-livreur",
        actif: false,
      },
    ];
  },

  /**
   * Comptes de démonstration (client, admin, livreur).
   * TODO BACK-END PHP : ces comptes seront créés en base avec un mot de
   * passe haché (password_hash) et un rôle contrôlé côté serveur.
   */
  comptes() {
    return [
      {
        id: 900,
        role: "admin",
        nomComplet: "Administrateur APPSTORE",
        email: "admin@appstore.ci",
        contact: "+225 00 00 00 00",
        localisation: "Abidjan",
        motDePasse: "Admin2026!",
      },
      {
        id: 901,
        role: "livreur",
        livreurId: 1,
        nomComplet: "Bakary Koné",
        email: "bakary.kone@appstore.ci",
        contact: "+225 07 11 22 33 44",
        localisation: "Yopougon, Abidjan",
        motDePasse: "Livreur2026!",
      },
      {
        id: 902,
        role: "client",
        nomComplet: "Aya Traoré",
        email: "aya.traore@example.com",
        contact: "+225 05 44 55 66 77",
        localisation: "Treichville, Abidjan",
        motDePasse: "Client2026!",
      },
    ];
  },

  commandes() {
    const jourEnMs = 24 * 60 * 60 * 1000;
    const maintenant = Date.now();

    const construire = (ecartJours, statut, idLivreur, panier) => ({
      reference: `AS-2026-${1000 + Math.floor(Math.random() * 9000)}`,
      date: new Date(maintenant - ecartJours * jourEnMs).toISOString(),
      statut,
      client: {
        nomComplet: this.nomCompletClient,
        contact: this.contactClient,
        ville: "Treichville, Abidjan",
        adresseLivraison: "Rue du Canal, villa 27 (repère : station Total)",
      },
      idLivreur,
      lignesCommande: panier.map(({ id, quantite }) => {
        const produit = trouverProduit(id) || { nom: "Produit", prix: 0 };
        return {
          idProduit: produit.id ?? id,
          nomProduit: produit.nom,
          quantite,
          prixUnitaireAchat: produit.prix,
          prixTotalLigne: produit.prix * quantite,
        };
      }),
      prixTotal: panier.reduce((total, ligne) => {
        const produit = trouverProduit(ligne.id) || { prix: 0 };
        return total + produit.prix * ligne.quantite;
      }, 0),
    });

    return [
      construire(0, "en_attente", null, [
        { id: 1, quantite: 1 },
        { id: 20, quantite: 2 },
      ]),
      construire(1, "en_attente", null, [{ id: 23, quantite: 1 }]),
      construire(2, "en_cours", 1, [
        { id: 5, quantite: 1 },
        { id: 19, quantite: 1 },
      ]),
      construire(4, "en_cours", 2, [{ id: 7, quantite: 1 }]),
      construire(6, "livree", 1, [
        { id: 2, quantite: 1 },
        { id: 14, quantite: 1 },
      ]),
    ];
  },

  /** Amorce les données de démonstration une seule fois. */
  amorcer() {
    try {
      if (!localStorage.getItem(CLE_LIVREURS)) {
        localStorage.setItem(
          CLE_LIVREURS,
          JSON.stringify(this.livreurs())
        );
      }
      if (!localStorage.getItem(CLE_COMMANDES)) {
        localStorage.setItem(
          CLE_COMMANDES,
          JSON.stringify(this.commandes())
        );
      }
      /* Comptes de démonstration : on ajoute seulement les manquants
         pour ne jamais écraser un compte créé par l'utilisateur. */
      const utilisateurs = JSON.parse(
        localStorage.getItem(CLE_UTILISATEURS) || "[]"
      );
      this.comptes().forEach((compte) => {
        if (!utilisateurs.some((u) => u.email === compte.email)) {
          utilisateurs.push(compte);
        }
      });
      localStorage.setItem(CLE_UTILISATEURS, JSON.stringify(utilisateurs));
    } catch {
      /* Stockage indisponible : la page restera vide, sans erreur */
    }
  },

  livreursStockes() {
    try {
      return JSON.parse(localStorage.getItem(CLE_LIVREURS) || "[]");
    } catch {
      return [];
    }
  },

  ecrireLivreurs(livreurs) {
    localStorage.setItem(CLE_LIVREURS, JSON.stringify(livreurs));
  },

  nouveauId(liste) {
    return liste.reduce((max, element) => Math.max(max, element.id), 0) + 1;
  },
};
