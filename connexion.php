<?php
session_start();
require_once './backend/config.php';

$erreur_connexion = '';
$erreur_inscription = '';
$onglet_actif = 'connexion';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    if (isset($_POST['btn_inscription'])) {
        $onglet_actif      = 'inscription';
        $nom_user          = trim($_POST['nom_inscription'] ?? '');
        $date_naissance    = trim($_POST['naissance_inscription'] ?? '');
        $contact_user      = trim($_POST['contact_inscription'] ?? '');
        $email_user        = strtolower(trim($_POST['email_inscription'] ?? ''));
        $localisation_user = trim($_POST['localisation_inscription'] ?? '');
        $motdepasse_user   = $_POST['mdp_inscription'] ?? '';
        $motdepasse2_user  = $_POST['mdp2_inscription'] ?? '';
        $conditions        = isset($_POST['conditions']);

        if (
            $email_user === '' || $nom_user === '' || $date_naissance === '' ||
            $contact_user === '' || $localisation_user === '' ||
            $motdepasse_user === '' || $motdepasse2_user === ''
        ) {
            $erreur_inscription = 'Veuillez renseigner tous les champs.';
        } elseif (!filter_var($email_user, FILTER_VALIDATE_EMAIL)) {
            $erreur_inscription = 'Adresse e-mail invalide.';
        } elseif (strlen($motdepasse_user) < 8) {
            $erreur_inscription = 'Le mot de passe doit contenir au moins 8 caractères.';
        } elseif ($motdepasse_user !== $motdepasse2_user) {
            $erreur_inscription = 'Les mots de passe ne correspondent pas.';
        } elseif (!$conditions) {
            $erreur_inscription = 'Vous devez accepter les conditions générales.';
        } else {
            $stmt = $db->prepare('SELECT Email_Client FROM client WHERE Email_Client = ? LIMIT 1');
            $stmt->execute([$email_user]);

            if ($stmt->fetch(PDO::FETCH_ASSOC)) {
                $erreur_inscription = 'Cet e-mail est déjà utilisé.';
            } else {
                $hashedpassword = password_hash($motdepasse_user, PASSWORD_DEFAULT);

                $insert = $db->prepare(
                    'INSERT INTO client (Nom_Complet, Date_Naissance_Client, Email_Client, Localisation_Client, Contact_Client, Mdp_Client)
                     VALUES (?, ?, ?, ?, ?, ?)'
                );
                $insert->execute([
                    $nom_user,
                    $date_naissance,
                    $email_user,
                    $localisation_user,
                    $contact_user,
                    $hashedpassword
                ]);
                session_regenerate_id(true);
                $_SESSION['nom']            = $nom_user;
                $_SESSION['date_naissance'] = $date_naissance;
                $_SESSION['email']          = $email_user;
                $_SESSION['residence']      = $localisation_user;
                $_SESSION['contact']        = $contact_user;

                header('Location: catalogue.html');
                exit();
            }
        }
    }

    if (isset($_POST['btn_connexion'])) {
        $onglet_actif    = 'connexion';
        $email_user      = strtolower(trim($_POST['email_connexion'] ?? ''));
        $motdepasse_user = $_POST['mdp_connexion'] ?? '';

        if ($email_user === '' || $motdepasse_user === '') {
            $erreur_connexion = 'Veuillez renseigner les informations de connexion.';
        } elseif (!filter_var($email_user, FILTER_VALIDATE_EMAIL)) {
            $erreur_connexion = 'Adresse e-mail invalide.';
        } else {
            $stmt = $db->prepare('SELECT * FROM client WHERE Email_Client = ? LIMIT 1');
            $stmt->execute([$email_user]);
            $verified_user = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$verified_user || !password_verify($motdepasse_user, $verified_user['Mdp_Client'])) {
                $erreur_connexion = 'E-mail ou mot de passe incorrect.';
            } else {
                session_regenerate_id(true);
                $_SESSION['nom']            = $verified_user['Nom_Complet'];
                $_SESSION['date_naissance'] = $verified_user['Date_Naissance_Client'];
                $_SESSION['email']          = $verified_user['Email_Client'];
                $_SESSION['residence']      = $verified_user['Localisation_Client'];
                $_SESSION['contact']        = $verified_user['Contact_Client'];

                header('Location: catalogue.html');
                exit();
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="fr">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Espace client — Connexion / Inscription — APPSTORE</title>
  <meta name="description"
    content="Connectez-vous à votre espace client APPSTORE ou créez un compte pour commander et suivre vos livraisons.">
  <meta name="theme-color" content="#f3f5f9">
  <link rel="icon"
    href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🛍️</text></svg>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link
    href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
    rel="stylesheet">
  <link rel="stylesheet" href="css/style.css">
</head>

<body>
  <a class="skip-link" href="#contenu">Aller au contenu principal</a>

  <header class="header">
    <div class="container header__inner">
      <a class="logo" href="index.html">APPSTORE<span>.</span></a>
      <nav class="nav" aria-label="Navigation principale">
        <ul class="nav__list">
          <li><a href="index.html">Accueil</a></li>
          <li><a href="catalogue.html">Catalogue</a></li>
          <li><a href="contact.html">Contact</a></li>
        </ul>
      </nav>
      <div class="header__actions">
        <a class="icon-btn" href="connexion.php" data-lien-compte aria-label="Espace client" title="Espace client"><svg
            width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg></a>
        <button class="icon-btn" type="button" data-ouvrir-tiroir aria-haspopup="dialog" aria-label="Ouvrir le panier">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
          <span class="badge" data-badge-panier hidden>0</span>
        </button>
        <button class="icon-btn" type="button" id="menu-btn" data-ouvrir-menu aria-expanded="false"
          aria-controls="menu-mobile" aria-label="Ouvrir le menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main id="contenu" class="auth-main">
    <h1 class="page-head"
      style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;">
      Espace client — connexion ou inscription
    </h1>
    <div class="container">
      <div class="auth-sheet">

        <aside class="auth-visual">
          <div class="auth-scene" aria-hidden="true">
            <div class="auth-mock">
              <div class="auth-mock__bar">
                <span class="mock-dot mock-dot--r"></span>
                <span class="mock-dot mock-dot--o"></span>
                <span class="mock-dot mock-dot--g"></span>
                <span class="mock-url">appstore.ci</span>
              </div>
              <div class="auth-mock__body">
                <div class="auth-mock__side">
                  <span class="mock-logo"></span>
                  <span class="mock-bar"></span>
                  <span class="mock-bar mock-bar--court"></span>
                  <span class="mock-bar"></span>
                </div>
                <div class="auth-mock__content">
                  <span class="mock-search"></span>
                  <div class="mock-grid">
                    <div class="mock-tile"><span class="mock-tile__img mock-tile__img--1"></span><span
                        class="mock-tile__bar"></span></div>
                    <div class="mock-tile"><span class="mock-tile__img mock-tile__img--2"></span><span
                        class="mock-tile__bar"></span></div>
                    <div class="mock-tile"><span class="mock-tile__img mock-tile__img--3"></span><span
                        class="mock-tile__bar"></span></div>
                    <div class="mock-tile"><span class="mock-tile__img mock-tile__img--4"></span><span
                        class="mock-tile__bar"></span></div>
                  </div>
                </div>
              </div>
            </div>

            <div class="auth-float auth-float--check">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--clr-success)" stroke-width="2.4"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
            <div class="auth-float auth-float--colis">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--clr-primary)" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
                <path d="M3 8l9 5 9-5M12 13v8" />
              </svg>
            </div>
            <div class="auth-float auth-float--ring"></div>
            <div class="auth-float auth-float--sq"></div>
            <div class="auth-float auth-float--sq2"></div>
          </div>

          <h2 class="auth-visual__titre">Commandez. Payez à la livraison.</h2>
          <p class="auth-visual__texte">
            Suivez vos commandes en temps réel, gardez vos favoris et vos adresses,
            et recevez vos colis en 24 – 48 h partout en Côte d'Ivoire.
          </p>
        </aside>

        <div class="auth-panel">
          <a class="logo auth-logo" href="index.html"
            aria-label="Retour à l'accueil APPSTORE">APPSTORE<span>.</span></a>

          <div class="tabs tabs--auth" role="tablist" aria-label="Connexion ou inscription">
            <button role="tab" id="tab-connexion"
              aria-selected="<?= $onglet_actif === 'connexion' ? 'true' : 'false' ?>"
              aria-controls="panneau-connexion" type="button"
              <?= $onglet_actif !== 'connexion' ? 'tabindex="-1"' : '' ?>>Connexion</button>
            <button role="tab" id="tab-inscription"
              aria-selected="<?= $onglet_actif === 'inscription' ? 'true' : 'false' ?>"
              aria-controls="panneau-inscription" type="button"
              <?= $onglet_actif !== 'inscription' ? 'tabindex="-1"' : '' ?>>Inscription</button>
          </div>

          <!-- Panneau Connexion -->
          <section id="panneau-connexion" role="tabpanel" aria-labelledby="tab-connexion"
            <?= $onglet_actif !== 'connexion' ? 'hidden' : '' ?>>
            <?php if ($erreur_connexion !== ''): ?>
              <p class="error-msg" role="alert" style="margin-bottom:12px;">
                <?= htmlspecialchars($erreur_connexion, ENT_QUOTES, 'UTF-8') ?>
              </p>
            <?php endif; ?>

            <form class="form-card form-card--auth" id="form-connexion" novalidate method="POST" action="">
              <div class="field">
                <label for="email-connexion">Adresse e-mail</label>
                <input id="email-connexion" aria-describedby="erreur-email-connexion" type="email" autocomplete="email"
                  spellcheck="false" placeholder="Ex. aya.traore@example.com" name="email_connexion"
                  value="<?= htmlspecialchars($_POST['email_connexion'] ?? '', ENT_QUOTES, 'UTF-8') ?>" required>
                <p class="error-msg" role="alert" id="erreur-email-connexion"></p>
              </div>

              <div class="field">
                <label for="mdp-connexion">Mot de passe</label>
                <div class="input-wrap">
                  <input id="mdp-connexion" aria-describedby="erreur-mdp-connexion" type="password"
                    autocomplete="current-password" placeholder="••••••••" required name="mdp_connexion">
                  <button class="password-toggle" type="button" data-toggle-password="mdp-connexion"
                    aria-label="Afficher le mot de passe" aria-pressed="false">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
                <p class="error-msg" role="alert" id="erreur-mdp-connexion"></p>
              </div>

              <button class="line-remove" type="button" id="lien-mdp-oublie" style="align-self:start;">Mot de passe
                oublié ?</button>
              <button class="btn btn--primary" type="submit" name="btn_connexion">Se connecter</button>
            </form>

            <p class="auth-switch">Pas encore de compte ?
              <button type="button" data-bascule-tab="tab-inscription">Créer un compte</button>
            </p>
          </section>

          <!-- Panneau Inscription -->
          <section id="panneau-inscription" role="tabpanel" aria-labelledby="tab-inscription"
            <?= $onglet_actif !== 'inscription' ? 'hidden' : '' ?>>
            <?php if ($erreur_inscription !== ''): ?>
              <p class="error-msg" role="alert" style="margin-bottom:12px;">
                <?= htmlspecialchars($erreur_inscription, ENT_QUOTES, 'UTF-8') ?>
              </p>
            <?php endif; ?>

            <form class="form-card form-card--auth" id="form-inscription" novalidate method="POST" action="">
              <div class="field">
                <label for="nom-inscription">Nom complet</label>
                <input id="nom-inscription" aria-describedby="erreur-nom-inscription" type="text" autocomplete="name"
                  placeholder="Ex. Aya Traoré" required name="nom_inscription"
                  value="<?= htmlspecialchars($_POST['nom_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                <p class="error-msg" role="alert" id="erreur-nom-inscription"></p>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="naissance-inscription">Date de naissance</label>
                  <input id="naissance-inscription" aria-describedby="erreur-naissance-inscription" type="date"
                    autocomplete="bday" required name="naissance_inscription"
                    value="<?= htmlspecialchars($_POST['naissance_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                  <p class="error-msg" role="alert" id="erreur-naissance-inscription"></p>
                </div>
                <div class="field">
                  <label for="contact-inscription">Contact (téléphone)</label>
                  <input id="contact-inscription" aria-describedby="erreur-contact-inscription" type="tel"
                    inputmode="tel" autocomplete="tel" placeholder="Ex. +225 05 44 55 66 77" required spellcheck="false"
                    name="contact_inscription"
                    value="<?= htmlspecialchars($_POST['contact_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                  <p class="error-msg" role="alert" id="erreur-contact-inscription"></p>
                </div>
              </div>

              <div class="field">
                <label for="email-inscription">Adresse e-mail (unique)</label>
                <input id="email-inscription" aria-describedby="erreur-email-inscription" type="email"
                  autocomplete="email" spellcheck="false" placeholder="Ex. aya.traore@example.com" required
                  name="email_inscription"
                  value="<?= htmlspecialchars($_POST['email_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                <p class="error-msg" role="alert" id="erreur-email-inscription"></p>
              </div>

              <div class="field">
                <label for="localisation-inscription">Localisation</label>
                <input id="localisation-inscription" aria-describedby="erreur-localisation-inscription" type="text"
                  autocomplete="address-level2" placeholder="Ex. Treichville, Abidjan" required
                  name="localisation_inscription"
                  value="<?= htmlspecialchars($_POST['localisation_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                <p class="error-msg" role="alert" id="erreur-localisation-inscription"></p>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="mdp-inscription">Mot de passe</label>
                  <div class="input-wrap">
                    <input id="mdp-inscription" aria-describedby="erreur-mdp-inscription" type="password"
                      autocomplete="new-password" placeholder="8 caractères minimum" required name="mdp_inscription">
                    <button class="password-toggle" type="button" data-toggle-password="mdp-inscription"
                      aria-label="Afficher le mot de passe" aria-pressed="false">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                  </div>
                  <p class="hint">8 caractères minimum, avec lettres et chiffres.</p>
                  <p class="error-msg" role="alert" id="erreur-mdp-inscription"></p>
                </div>
                <div class="field">
                  <label for="mdp2-inscription">Confirmer le mot de passe</label>
                  <div class="input-wrap">
                    <input id="mdp2-inscription" aria-describedby="erreur-mdp2-inscription" type="password"
                      autocomplete="new-password" placeholder="••••••••" required name="mdp2_inscription">
                    <button class="password-toggle" type="button" data-toggle-password="mdp2-inscription"
                      aria-label="Afficher le mot de passe" aria-pressed="false">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                  </div>
                  <p class="error-msg" role="alert" id="erreur-mdp2-inscription"></p>
                </div>
              </div>

              <div class="field auth-consent">
                <input id="conditions" type="checkbox" style="width:18px;height:18px;min-height:0;margin-top:3px;"
                  required name="conditions" aria-describedby="erreur-conditions">
                <label for="conditions" style="font-weight:400;font-size:.85rem;">
                  J'accepte les conditions générales et le principe du paiement à la livraison.
                </label>
              </div>
              <p class="error-msg" role="alert" id="erreur-conditions" style="margin-top:-4px;"></p>

              <button class="btn btn--primary" type="submit" name="btn_inscription">Créer mon compte</button>
            </form>

            <p class="auth-switch">Déjà un compte ?
              <button type="button" data-bascule-tab="tab-connexion">Se connecter</button>
            </p>
          </section>
        </div>
      </div>
    </div>

    <dialog class="confirm-dialog" id="dialog-reset" aria-labelledby="titre-reset">
      <h2 id="titre-reset">Réinitialiser le mot de passe</h2>
      <p>Indiquez l'e-mail ou le numéro associé à votre compte. Un lien de réinitialisation vous sera envoyé.</p>
      <form id="form-reset" method="POST" action="" novalidate>
        <div class="field">
          <label for="reset-identifiant">E-mail ou téléphone</label>
          <input id="reset-identifiant" name="identifiant" type="text" autocomplete="username" required>
          <p class="error-msg" role="alert" id="erreur-reset-identifiant"></p>
        </div>
        <div class="confirm-dialog__actions">
          <button class="btn btn--ghost" type="button" data-fermer-reset>Annuler</button>
          <button class="btn btn--primary" type="submit">Envoyer le lien</button>
        </div>
      </form>
    </dialog>
  </main>

  <footer class="footer" data-footer-role="public">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.html" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.
          </p>
        </div>
        <nav aria-label="Navigation du pied de page">
          <h3>Navigation</h3>
          <ul>
            <li><a href="index.html">Accueil</a></li>
            <li><a href="catalogue.html">Catalogue</a></li>
            <li><a href="panier.html">Panier</a></li>
            <li><a href="contact.html">Contact</a></li>
          </ul>
        </nav>
        <nav aria-label="Catégories du pied de page">
          <h3>Catégories</h3>
          <ul>
            <li><a href="catalogue.html?cat=audio">Audio</a></li>
            <li><a href="catalogue.html?cat=informatique">Informatique</a></li>
            <li><a href="catalogue.html?cat=gaming">Gaming</a></li>
            <li><a href="catalogue.html?cat=accessoires">Accessoires</a></li>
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
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique</p>
    </div>
  </footer>

  <script src="js/data.js" defer></script>
  <script src="js/ui.js" defer></script>
  <script src="js/connexion.js" defer></script>
</body>

</html>