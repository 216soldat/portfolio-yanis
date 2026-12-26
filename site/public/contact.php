<?php
// Reçoit le formulaire de contact et l'envoie dans les boîtes mail de Yanis.
// S'exécute sur l'hébergement OVH ; la copie du site chez Cloudflare envoie aussi ses messages ici.
const BOITE = 'contact@yanisbouchouka.com';
const DESTINATAIRES = [BOITE, 'yanisbouchouka03@gmail.com'];
const SITES = ['https://www.yanisbouchouka.com', 'https://yanisbouchouka.com', 'https://portfolio-yanis.witeklemochexd.workers.dev'];

$origine = $_SERVER['HTTP_ORIGIN'] ?? '';
$json = strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;
header('Vary: Origin, Accept');
header('Cache-Control: no-store');
if (in_array($origine, SITES, true)) header('Access-Control-Allow-Origin: ' . $origine);

function finir($code, $etat) {
    global $json;
    $langue = in_array($_POST['langue'] ?? '', ['en', 'ar'], true) ? $_POST['langue'] : 'fr';
    if ($json) {
        http_response_code($code);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['etat' => $etat]);
    } else {
        header("Location: /$langue/contact/?message=$etat#ecrire", true, 303);
    }
    exit;
}
function champ($nom, $max) {
    $v = $_POST[$nom] ?? '';
    if (!is_string($v) || !preg_match('//u', $v)) return '';
    $v = trim(preg_replace('/[^\P{C}\n\t]/u', '', str_replace(["\r\n", "\r"], "\n", $v)));
    return preg_match('/^.{0,' . $max . '}/us', $v, $m) ? $m[0] : '';
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') finir(405, 'erreur');
if ($origine !== '' && !in_array($origine, SITES, true)) finir(403, 'erreur');
// champ invisible : seul un robot le remplit
if (champ('site', 100) !== '') finir(200, 'envoye');

$nom = str_replace("\n", ' ', champ('nom', 80));
$email = champ('email', 200);
$message = champ('message', 5000);
if ($nom === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) finir(422, 'incomplet');

// cinq messages par heure et par visiteur
$fichier = sys_get_temp_dir() . '/contact-' . hash('sha256', __FILE__ . ($_SERVER['REMOTE_ADDR'] ?? ''));
$passes = array_filter(explode(' ', (string) @file_get_contents($fichier)), function ($t) { return (int) $t > time() - 3600; });
if (count($passes) >= 5) finir(429, 'trop');

$code = function ($s) { return '=?UTF-8?B?' . base64_encode($s) . '?='; };
// un en-tête encodé ne doit pas dépasser 75 caractères : le nom y est raccourci, il reste entier dans le message
preg_match('/^.{0,12}/us', $nom, $court);
$corps = "Nom : $nom\nE-mail : $email\n\n$message\n\n--\nEnvoyé depuis le formulaire de ton portfolio. Réponds à ce mail pour lui répondre.\n";
$entetes = implode("\r\n", [
    'From: ' . $code('Portfolio') . ' <' . BOITE . '>',
    'Reply-To: <' . $email . '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
]);
// un envoi par boîte : si l'une refuse, l'autre reçoit quand même
$partis = 0;
foreach (DESTINATAIRES as $boite) {
    if (@mail($boite, $code('Message de ' . $court[0]), chunk_split(base64_encode($corps)), $entetes)) $partis++;
}
if (!$partis) finir(502, 'erreur');
$passes[] = time();
@file_put_contents($fichier, implode(' ', $passes), LOCK_EX);
finir(200, 'envoye');
