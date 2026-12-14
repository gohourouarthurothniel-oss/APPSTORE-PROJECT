<?php
declare(strict_types=1);

ob_start();
session_start();

set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});

require_once __DIR__ . '/backend/config.php';

$clientPrefill = [
    'nom'   => (string) ($_SESSION['nom'] ?? $_SESSION['client_nom'] ?? ''),
    'email' => (string) ($_SESSION['email'] ?? $_SESSION['client_email'] ?? ''),
];

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? 'envoyer_message') === 'envoyer_message') {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    header('Content-Type: application/json; charset=utf-8');

    $nom = trim((string) ($_POST['c_nom'] ?? $_POST['nom'] ?? ''));
    $email = trim((string) ($_POST['c_email'] ?? $_POST['email'] ?? ''));
    $sujet = trim((string) ($_POST['c_sujet'] ?? $_POST['sujet'] ?? ''));
    $message = trim((string) ($_POST['c_message'] ?? $_POST['message'] ?? ''));

    if ($nom === '' || $sujet === '' || $message === '') {
        http_response_code(400);
        echo json_encode([
            'ok'      => false,
            'message' => 'Le nom, le sujet et le message sont obligatoires.',
        ]);
        exit;
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode([
            'ok'      => false,
            'message' => 'Veuillez saisir une adresse e-mail valide.',
        ]);
        exit;
    }

    try {
        if (!isset($db) || !($db instanceof PDO)) {
            throw new RuntimeException('Connexion PDO ($db) introuvable dans backend/config.php.');
        }

        $stmt = $db->prepare('CALL sp_envoyer_message(:nom, :email, :sujet, :message)');
        $stmt->bindValue(':nom', $nom, PDO::PARAM_STR);
        $stmt->bindValue(':email', $email, PDO::PARAM_STR);
        $stmt->bindValue(':sujet', $sujet, PDO::PARAM_STR);
        $stmt->bindValue(':message', $message, PDO::PARAM_STR);
        $stmt->execute();
        $row = $stmt->fetch(PDO::FETCH_ASSOC) ?: [];
        while ($stmt->nextRowset()) {
        }
        $stmt->closeCursor();

        $idMessage = (int) ($row['Id_Message'] ?? 0);

        if (!empty($_SESSION['client_id']) && $idMessage > 0) {
            $stmtClient = $db->prepare('UPDATE message_contact SET Id_Client = :id_client WHERE Id_Message = :id_msg');
            $stmtClient->bindValue(':id_client', (int) $_SESSION['client_id'], PDO::PARAM_INT);
            $stmtClient->bindValue(':id_msg', $idMessage, PDO::PARAM_INT);
            $stmtClient->execute();
        }

        echo json_encode([
            'ok'         => true,
            'id_message' => $idMessage,
            'message'    => 'Votre message a bien été envoyé. Nous vous répondrons sous 24 h ouvrées.',
        ]);
    } catch (Throwable $e) {
        http_response_code(400);
        $message = $e->getMessage();
        if (preg_match('/1644\s+(.+)$/', $message, $m)) {
            $message = trim($m[1]);
        } elseif (preg_match('/SQLSTATE\[45000\]:.*:\s*\d+\s+(.+)$/', $message, $m)) {
            $message = trim($m[1]);
        } elseif (!$e instanceof PDOException) {
            $message = $e->getMessage();
        } else {
            $message = 'Impossible d’enregistrer le message pour le moment.';
        }
        echo json_encode(['ok' => false, 'message' => $message]);
    }
    exit;
}

ob_end_flush();
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Contact — APPSTORE</title>
  <meta name="description" content="Contactez l'équipe APPSTORE : une question sur une commande, un produit ou une livraison ? Réponse sous 24 h ouvrées.">
  <meta name="theme-color" content="#f3f5f9">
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
      <nav class="nav" aria-label="Navigation principale">
        <ul class="nav__list">
          <li><a href="index.php">Accueil</a></li>
          <li><a href="catalogue.php">Catalogue</a></li>
          <li><a href="contact.php" aria-current="page">Contact</a></li>
          <?php if (!empty($_SESSION['client_id'])): ?>
            <li><a href="commandes.php">Mes commandes</a></li>
          <?php endif; ?>
        </ul>
      </nav>
      <div class="header__actions">
        <a class="icon-btn" href="profil.php" data-lien-compte aria-label="Espace client" title="Espace client">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
        </a>
        <button class="icon-btn" type="button" data-ouvrir-tiroir aria-haspopup="dialog" aria-label="Ouvrir le panier">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
          <span class="badge" data-badge-panier hidden>0</span>
        </button>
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
          <h1>Contact</h1>
          <p>Une question sur une commande, un produit ou une livraison ? Écrivez-nous.</p>
        </div>
      </header>

      <div class="checkout checkout--full">
        <form class="form-card" id="form-contact" novalidate method="POST" action="contact.php">
          <h2>Formulaire de contact</h2>

          <div class="form-row">
            <div class="field">
              <label for="c-nom">Nom complet</label>
              <input id="c-nom" aria-describedby="erreur-c-nom" type="text" autocomplete="name"
                     value="<?= htmlspecialchars($clientPrefill['nom'], ENT_QUOTES, 'UTF-8') ?>"
                     placeholder="Ex. Aya Traoré" required name="c_nom">
              <p class="error-msg" role="alert" id="erreur-c-nom"></p>
            </div>
            <div class="field">
              <label for="c-email">Adresse e-mail</label>
              <input id="c-email" aria-describedby="erreur-c-email" type="email" autocomplete="email" spellcheck="false"
                     value="<?= htmlspecialchars($clientPrefill['email'], ENT_QUOTES, 'UTF-8') ?>"
                     placeholder="Ex. aya.traore@example.com" required name="c_email">
              <p class="error-msg" role="alert" id="erreur-c-email"></p>
            </div>
          </div>

          <div class="field">
            <label for="c-sujet">Sujet</label>
            <select id="c-sujet" aria-describedby="erreur-c-sujet" required name="c_sujet">
              <option value="">Choisir un sujet…</option>
              <option value="commande">Suivi de commande</option>
              <option value="produit">Question sur un produit</option>
              <option value="reclamation">Réclamation</option>
              <option value="partenariat">Partenariat</option>
            </select>
            <p class="error-msg" role="alert" id="erreur-c-sujet"></p>
          </div>

          <div class="field">
            <label for="c-message">Votre message</label>
            <textarea id="c-message" aria-describedby="erreur-c-message" placeholder="Décrivez votre demande (n'incluez pas vos mots de passe)" required name="c_message"></textarea>
            <p class="hint">Nous répondons sous 24 h ouvrées.</p>
            <p class="error-msg" role="alert" id="erreur-c-message"></p>
          </div>

          <div id="retour-contact" class="notice notice--info" hidden style="margin-bottom:var(--sp-3);"></div>

          <div class="form-actions">
            <button class="btn btn--primary" type="submit" id="btn-envoyer-contact">Envoyer le message</button>
          </div>
        </form>
      </div>
    </div>
  </main>

  <footer class="footer" data-footer-role="public">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.</p>
        </div>
        <nav aria-label="Navigation du pied de page">
          <h3>Navigation</h3>
          <ul>
            <li><a href="index.php">Accueil</a></li>
            <li><a href="catalogue.php">Catalogue</a></li>
            <li><a href="panier.php">Panier</a></li>
            <li><a href="contact.php">Contact</a></li>
          </ul>
        </nav>
        <nav aria-label="Catégories du pied de page">
          <h3>Catégories</h3>
          <ul>
            <li><a href="catalogue.php?cat=audio">Audio</a></li>
            <li><a href="catalogue.php?cat=informatique">Informatique</a></li>
            <li><a href="catalogue.php?cat=gaming">Gaming</a></li>
            <li><a href="catalogue.php?cat=accessoires">Accessoires</a></li>
          </ul>
        </nav>
        <div>
          <h3>Informations</h3>
          <ul>
            <li>Paiement à la livraison uniquement</li>
            <li>Prix en francs CFA (XOF)</li>
            <li>Livraison 24 – 48 h</li>
          </ul>
        </div>
      </div>
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique · Synchronisé MySQL</p>
    </div>
  </footer>

  <script src="js/ui.js" defer></script>
  <script src="js/contact.js" defer></script>
</body>
</html>