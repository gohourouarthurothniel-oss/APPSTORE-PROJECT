<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

if (empty($_SESSION['admin_id'])) {
    header('Location: connexion.php?retour=' . urlencode('admin-produits.php'));
    exit;
}

$stmt = $db->prepare('
    SELECT
        Id_Produit,
        Nom_Produit,
        Categorie_Produit,
        Description_Produit,
        Image_Produit,
        Stock_Produit,
        SeuilAlerte_Produit,
        PrixUnitaire_Produit
    FROM produit
    ORDER BY Nom_Produit ASC, Id_Produit DESC
');
$stmt->execute();
$produitsRows = $stmt->fetchAll(PDO::FETCH_ASSOC);

$produitsFormates = array_map(static function (array $row): array {
    return [
        'id'          => (int) ($row['Id_Produit'] ?? 0),
        'nom'         => (string) ($row['Nom_Produit'] ?? ''),
        'categorie'   => (string) ($row['Categorie_Produit'] ?? ''),
        'description' => (string) ($row['Description_Produit'] ?? ''),
        'image'       => (string) ($row['Image_Produit'] ?? ''),
        'stock'       => (int) ($row['Stock_Produit'] ?? 0),
        'seuilAlerte' => (int) ($row['SeuilAlerte_Produit'] ?? 5),
        'prix'        => (int) ($row['PrixUnitaire_Produit'] ?? 0),
    ];
}, $produitsRows);

$stmtCats = $db->prepare('CALL sp_lister_categories()');
$stmtCats->execute();
$catsRows = $stmtCats->fetchAll(PDO::FETCH_COLUMN);
while ($stmtCats->nextRowset()) {
}
$stmtCats->closeCursor();

$categoriesBase = ['Audio', 'Informatique', 'Gaming', 'Accessoires'];
$categories = array_values(array_unique(array_merge(
    $categoriesBase,
    array_filter(array_map(static fn($c): string => trim((string) $c), $catsRows ?: []))
)));
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Administration — Produits — APPSTORE</title>
  <meta name="description" content="Gestion du catalogue APPSTORE : liste, ajout, modification et mise à jour de stock des produits.">
  <meta name="theme-color" content="#0b1b33">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🛍️</text></svg>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <a class="skip-link" href="#contenu">Aller au contenu principal</a>

  <header class="header">
    <div class="container header__inner">
      <a class="logo" href="index.php">APPSTORE<span>.</span></a>
      <nav class="nav" aria-label="Navigation administration">
        <ul class="nav__list">
          <li><a href="admin.php">Tableau de bord</a></li>
          <li><a href="admin-produits.php" aria-current="page">Produits</a></li>
          <li><a href="admin-commandes.php">Commandes</a></li>
          <li><a href="admin-livreurs.php">Livreurs</a></li>
          <li><button class="nav__logout" type="button" data-deconnexion>Déconnexion</button></li>
        </ul>
      </nav>
      <div class="header__actions">
        <a class="icon-btn" href="admin.php" data-lien-compte aria-label="Administration" title="Administration">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
        </a>
        <button class="icon-btn" type="button" id="menu-btn" data-ouvrir-menu aria-expanded="false" aria-controls="menu-mobile" aria-label="Ouvrir le menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
        </button>
      </div>
    </div>
  </header>

  <main id="contenu">
    <div class="container">
      <header class="page-head">
        <div>
          <h1>Gestion des produits</h1>
          <p id="compte-admin-produits">Liste complète du catalogue.</p>
        </div>
        <button class="btn btn--primary" type="button" id="btn-nouveau-produit">
          + Ajouter un produit
        </button>
      </header>

      <dialog class="modal" id="dialog-produit" aria-labelledby="titre-form-produit">
        <form class="form-card form-card--modal" id="form-produit" method="POST"
              enctype="multipart/form-data" action="api/produits.php" novalidate>
          <input type="hidden" id="ap-id" name="id" value="">
          <input type="hidden" id="ap-action" name="action" value="create">

          <div class="modal__head">
            <h2 id="titre-form-produit">Ajouter un produit</h2>
            <button class="icon-btn" type="button" data-fermer-produit aria-label="Fermer la fenêtre">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>

          <div class="field">
            <label for="ap-nom">Nom du produit</label>
            <input id="ap-nom" type="text" placeholder="Ex. Casque gamer HyperX Cloud" required name="nom">
            <p class="error-msg" role="alert" id="erreur-ap-nom"></p>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="ap-categorie">Catégorie</label>
              <select id="ap-categorie" required name="categorie">
                <?php foreach ($categories as $cat): ?>
                  <option value="<?= htmlspecialchars($cat, ENT_QUOTES, 'UTF-8') ?>">
                    <?= htmlspecialchars($cat, ENT_QUOTES, 'UTF-8') ?>
                  </option>
                <?php endforeach; ?>
              </select>
              <p class="error-msg" role="alert" id="erreur-ap-categorie"></p>
            </div>
            <div class="field">
              <label for="ap-prix">Prix unitaire (F CFA)</label>
              <input id="ap-prix" type="number" inputmode="numeric" min="1" step="1" placeholder="Ex. 32500" required name="prix">
              <p class="error-msg" role="alert" id="erreur-ap-prix"></p>
            </div>
          </div>

          <div class="form-row">
            <div class="field" id="champ-ap-stock-wrap">
              <label for="ap-stock">Stock disponible</label>
              <input id="ap-stock" type="number" inputmode="numeric" min="0" step="1" placeholder="Ex. 12" required name="stock">
              <p class="error-msg" role="alert" id="erreur-ap-stock"></p>
            </div>
            <div class="field">
              <label for="ap-seuil">Seuil d'alerte stock</label>
              <input id="ap-seuil" type="number" inputmode="numeric" min="0" step="1" value="5" required name="seuil">
              <p class="error-msg" role="alert" id="erreur-ap-seuil"></p>
            </div>
          </div>

          <div class="field">
            <label for="ap-image">Photo du produit</label>
            <div class="dropzone" id="ap-dropzone">
              <input id="ap-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" class="visually-hidden" tabindex="-1">
              <div class="dropzone__vide" id="ap-dropzone-vide">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                <p><strong>Déposez une photo</strong> ou choisissez un fichier</p>
                <p class="hint">JPG, PNG ou WebP · 2 Mo max · vous pouvez aussi coller avec Ctrl+V.</p>
                <button class="btn btn--outline" type="button" id="ap-choisir-image">Choisir un fichier</button>
              </div>
              <div class="dropzone__apercu" id="ap-dropzone-apercu" hidden>
                <img id="ap-apercu" alt="Aperçu de la photo du produit">
                <button class="line-remove" type="button" id="ap-retirer-image">Retirer l'image</button>
              </div>
            </div>
            <p class="hint" id="ap-image-hint">L'image est enregistrée sur le serveur et son chemin est stocké dans <code>Image_Produit</code>.</p>
          </div>

          <div class="field">
            <label for="ap-description">Description</label>
            <textarea id="ap-description" required placeholder="Décrivez le produit pour rassurer l'acheteur (caractéristiques, compatibilité…)" name="description"></textarea>
            <p class="error-msg" role="alert" id="erreur-ap-description"></p>
          </div>

          <div class="form-actions">
            <button class="btn btn--primary" type="submit" id="btn-enregistrer-produit">Enregistrer le produit</button>
            <button class="btn btn--ghost" type="button" data-fermer-produit>Annuler</button>
          </div>
        </form>
      </dialog>

      <form class="toolbar" role="search" aria-label="Rechercher un produit" method="GET" action="admin-produits.php" onsubmit="return false;">
        <div class="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
          <label class="visually-hidden" for="ap-recherche">Chercher un produit</label>
          <input id="ap-recherche" type="search" placeholder="Rechercher par nom…" autocomplete="off" name="ap_recherche">
        </div>
      </form>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th scope="col">Produit</th>
              <th scope="col">Catégorie</th>
              <th scope="col">Prix</th>
              <th scope="col">Stock</th>
              <th scope="col">Statut</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody id="lignes-produits"></tbody>
        </table>
      </div>

      <p class="notice notice--info" style="margin-top:var(--sp-4);">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex:none;margin-top:2px;"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
        <span>Les actions d'ajout, modification, mise à jour de stock et suppression exécutent directement les procédures stockées MySQL via <code>api/produits.php</code>.</span>
      </p>
    </div>
  </main>

  <footer class="footer" data-footer-role="admin">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.</p>
        </div>
        <nav aria-label="Navigation du rôle">
          <h3>Rôle</h3>
          <ul>
            <li><a href="admin.php">Tableau de bord</a></li>
            <li><a href="admin-produits.php">Produits</a></li>
            <li><a href="admin-commandes.php">Commandes</a></li>
            <li><a href="admin-livreurs.php">Livreurs</a></li>
          </ul>
        </nav>
        <nav aria-label="Assistance">
          <h3>Assistance</h3>
          <ul>
            <li><a href="index.php">Retour à la boutique</a></li>
            <li><a href="contact.html">Contact</a></li>
          </ul>
        </nav>
        <div>
          <h3>Informations</h3>
          <ul>
            <li>Paiement à la livraison uniquement</li>
            <li>Prix en francs CFA (XOF)</li>
            <li>Administration synchronisée MySQL</li>
          </ul>
        </div>
      </div>
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique</p>
    </div>
  </footer>

  <script>
    window.PRODUITS_BDD = <?= json_encode($produitsFormates, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/admin-produits.js" defer></script>
</body>
</html>