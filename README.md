<div align="center">

<img src="web/public/logo.svg" alt="" width="72" />

# AyBot

**Les nouvelles vidéos YouTube, relayées sur Discord.**<br/>
Toutes les 5 minutes, AyBot lit le flux des chaînes suivies et publie chaque nouvelle vidéo dans un salon Discord, avec ton message.

[![CI](https://github.com/AymericLeFeyer/aybot-discord/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AymericLeFeyer/aybot-discord/actions/workflows/ci.yml)
![Node ≥ 24](https://img.shields.io/badge/node-%E2%89%A5%2024-417e38?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-2b4593?logo=typescript&logoColor=white)
![Auto-hébergé](https://img.shields.io/badge/auto--h%C3%A9berg%C3%A9-Docker-2f7a4d?logo=docker&logoColor=white)
[![Vibe Design](https://img.shields.io/badge/Vibe%20Design-1.9.0-0ea5e9)](https://github.com/AymericLeFeyer/vibe-design)

<br/>

<img src=".github/assets/controle.png" alt="Centre de contrôle : scan du relais avec les chaînes YouTube à gauche et les salons Discord à droite, « En bref » et les trois indices" width="900" />

</div>

## Ce que ça fait

- **Aucune clé d’API YouTube** : AyBot lit le flux RSS public de chaque chaîne.
- **Aucun bot Discord à créer** : un simple webhook de salon suffit.
- **Un message par abonnement**, avec placeholders et aperçu en direct ; Shorts inclus ou non.
- **Une chaîne vers plusieurs salons**, plusieurs chaînes vers un même salon.
- **Jamais deux fois la même vidéo** : à l’ajout d’une chaîne, les vidéos déjà en ligne sont mémorisées, seules les suivantes sont notifiées.
- Interface web en [Vibe Design](https://github.com/AymericLeFeyer/vibe-design) : thème « salle de contrôle », sombre, clair ou celui du système ; sur téléphone, la navigation passe en bas de l’écran.

## En images

<table>
<tr>
<td width="50%"><img src=".github/assets/hud.png" alt="Fenêtre HUD d’une chaîne ouverte depuis le scan : vidéos des 7 derniers jours, Shorts, salons, dernière vidéo et salon notifié" /></td>
<td width="50%"><img src=".github/assets/indice.png" alt="« En bref » et la carte de l’indice de réactivité, qui explique son calcul" /></td>
</tr>
<tr>
<td><img src=".github/assets/abonnements.png" alt="Abonnements : formulaire d’ajout avec aperçu du message Discord, et cartes des abonnements" /></td>
<td><img src=".github/assets/journal.png" alt="Journal : envois Discord et publications lues dans les flux" /></td>
</tr>
<tr>
<td><img src=".github/assets/controle-clair.png" alt="Centre de contrôle en thème clair" /></td>
<td align="center"><img src=".github/assets/mobile-controle.png" alt="Centre de contrôle sur téléphone" width="260" /></td>
</tr>
</table>

<sub>Captures sur données de démo : chaînes YouTube publiques, webhooks et salons Discord fictifs.</sub>

## Le centre de contrôle

### Le scan du relais

Au centre, le cœur du bot : le compte à rebours jusqu’au prochain passage du poller, entouré des vidéos publiées ces 7 derniers jours (une marque par vidéo, placée selon le jour, Shorts dans une autre couleur). À gauche, les chaînes YouTube suivies, la plus récemment active en haut, avec l’âge de leur dernière vidéo, le nombre de vidéos sur 7 jours et le nombre de salons. À droite, les salons Discord (nom lu sur le webhook), avec le nombre de chaînes qu’ils reçoivent et leur dernière notification. Les traits relient chaque chaîne au cœur, puis le cœur aux salons.

Un clic sur une étiquette ouvre sa fenêtre HUD : pour une chaîne, ses chiffres de la semaine, sa dernière vidéo et les salons notifiés ; pour un salon, l’état du webhook, sa latence, les chaînes reçues et le dernier envoi ; pour le cœur, le dernier et le prochain passage et le bilan depuis le démarrage. La pastille suit l’état : vert si tout va bien, orange à surveiller (chaîne pas relue depuis 3 intervalles, webhook injoignable), rouge en cas d’erreur (envoi refusé, webhook supprimé), gris pour un abonnement en pause.

### « En bref »

Une pastille par sujet : la survoler éclaire la zone du scan concernée, un clic l’épingle (sur téléphone, elle s’ouvre en fenêtre HUD).

| Pastille           | Ce qu’elle dit                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| **Relais**         | Combien de chaînes vers combien de salons, les abonnements en pause, en erreur ou au webhook en défaut.   |
| **Veille YouTube** | Le dernier passage et le prochain ; rouge si la lecture des flux échoue, orange si le poller a du retard. |
| **Discord**        | Combien de webhooks répondent et leur latence, ou le salon en défaut.                                     |
| **Dernière vidéo** | La vidéo la plus récente parmi les chaînes suivies, et si elle a bien été relayée.                        |
| **Cette semaine**  | Les vidéos (et Shorts) des 7 derniers jours, le nombre de chaînes qui ont publié, la plus active.         |

### Les indices

Chaque indice va de 0 à 100 ; un clic ouvre sa carte, qui rappelle le calcul avec les chiffres du moment.

- **Fiabilité** : la part des abonnements actifs qui fonctionnent. Calcul : abonnements sains ÷ abonnements actifs, un abonnement sain n’ayant pas d’erreur au dernier passage (flux lu, envoi réussi) et un webhook qui répond encore.
- **Activité** : la part des chaînes suivies qui ont publié cette semaine. Calcul : chaînes ayant publié au moins une vidéo ou un Short ces 7 derniers jours ÷ chaînes actives dont le flux a été lu.
- **Réactivité** : le délai médian entre la mise en ligne d’une vidéo et son message sur Discord. 100 tant qu’il reste sous un intervalle + 10 min (le flux RSS de YouTube a souvent quelques minutes de retard), 0 à 2 h et au-delà, linéaire entre les deux. Échantillons : les envois du journal, et la dernière notification de chaque abonnement si elle suit la vidéo de moins de 24 h.

Sous les indices : les passages du poller sur 24 h (avec erreur, durée moyenne), les notifications envoyées, la latence Discord (envois et lecture des webhooks) et le nombre de flux YouTube lus.

### Les autres pages

- **Abonnements** : ajouter une chaîne, son webhook et son message (avec aperçu) ; tester, modifier, mettre en pause, supprimer.
- **Journal** : les envois Discord, les publications lues dans les flux, les passages du poller. Il est tenu en mémoire et repart de zéro à chaque redémarrage du serveur.
- **Barre latérale** : état de YouTube (flux RSS), de Discord (webhooks relus au plus tous les quarts d’heure, par un simple GET qui n’envoie rien) et de la veille ; le bouton ↻ lance une vérification tout de suite.

## Utilisation

1. Discord → paramètres du salon → **Intégrations** → **Webhooks** → **Nouveau webhook** → copier l’URL.
2. Dans **Abonnements** : coller l’URL de la chaîne (`https://www.youtube.com/@MaChaine`, `@MaChaine` ou ID `UC…`), le webhook et le message.
3. Cliquer **Tester** pour recevoir un exemple avec la dernière vidéo.

Placeholders du message : `{title}`, `{url}`, `{channel}`, `{date}` (heure de Paris). Les mentions (`@everyone`, `@here`, rôles) s’affichent mais ne notifient personne : elles sont désactivées à l’envoi, pour qu’un titre de vidéo ne puisse pas alerter tout le serveur.

## Démarrage

```bash
npm install
npm run dev          # API sur :3000 + interface sur http://localhost:5173
```

Production :

```bash
npm run build
npm start            # API + interface sur http://localhost:3000
```

Vérifications (celles de la CI) : `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run build`.

### Configuration

Copier `server/.env.example` vers `server/.env` :

| Variable                | Défaut                      | Rôle                                                      |
| ----------------------- | --------------------------- | --------------------------------------------------------- |
| `PORT`                  | `3000`                      | Port HTTP (API + interface buildée)                       |
| `POLL_INTERVAL_MINUTES` | `5`                         | Intervalle de vérification des chaînes                    |
| `DATA_FILE`             | `./data/subscriptions.json` | Fichier de stockage des abonnements (relatif à `server/`) |
| `WEB_DIST_DIR`          | `../web/dist`               | Front buildé, servi en statique                           |

## Docker (homelab)

Image publiée sur GHCR par la CI : `ghcr.io/aymericlefeyer/aybot-discord`, pour `linux/amd64` et `linux/arm64`.

- Push sur `main` → tags `latest` et `sha-<commit>`
- Tag git `v1.2.3` → tags `1.2.3` et `1.2`

Sur le homelab, seuls `docker-compose.yml` et `.env` sont nécessaires (pas besoin de cloner le dépôt) :

```bash
mkdir aybot && cd aybot
curl -fsSLO https://raw.githubusercontent.com/AymericLeFeyer/aybot-discord/main/docker-compose.yml
curl -fsSL https://raw.githubusercontent.com/AymericLeFeyer/aybot-discord/main/.env.example -o .env   # à éditer
docker compose up -d
```

- Variables du `.env` : `AYBOT_PORT` (port exposé sur l’hôte, 3000 par défaut) et `POLL_INTERVAL_MINUTES`.
- Interface : `http://<ip-du-homelab>:3000`.
- Mise à jour : `docker compose pull && docker compose up -d`.
- Données persistées dans le volume nommé `aybot-data` (`/data/subscriptions.json`). Sauvegarde : `docker compose cp aybot:/data/subscriptions.json ./backup.json`.
- Avec un dossier de l’hôte monté à la place du volume : le conteneur tourne en uid 1000, le dossier doit lui être accessible en écriture (`chown 1000:1000 ./data`).
- Derrière un reverse proxy (Traefik, Caddy, Nginx Proxy Manager…), pointer vers le port 3000 du conteneur.
- Build local de l’image : `docker build -t aybot-discord .`

## API

| Méthode | Route                         | Rôle                                                                          |
| ------- | ----------------------------- | ----------------------------------------------------------------------------- |
| GET     | `/healthz`                    | Healthcheck (`{ok: true}`)                                                    |
| GET     | `/api/status`                 | Intervalle, vérification en cours, dernier et prochain passage                |
| GET     | `/api/activity`               | Journal en mémoire : passages, envois, santé YouTube et Discord, flux lus     |
| GET     | `/api/discord/webhooks`       | État de chaque webhook (nom, serveur, salon), relu au plus tous les 15 min    |
| POST    | `/api/check`                  | Lance une vérification et attend la fin (409 si déjà en cours)                |
| GET     | `/api/subscriptions`          | Liste des abonnements                                                         |
| POST    | `/api/subscriptions`          | `{channel, webhookUrl, message, includeShorts?}` → 201                        |
| PATCH   | `/api/subscriptions/:id`      | `{webhookUrl?, message?, enabled?, includeShorts?}`                           |
| DELETE  | `/api/subscriptions/:id`      | → 204                                                                         |
| POST    | `/api/subscriptions/:id/test` | Envoie le message avec la dernière vidéo (502 si webhook ou YouTube en échec) |

## Sécurité

L’interface et l’API n’ont **aucune authentification**, et l’API renvoie les URL de webhook en clair : ne les exposer que sur un réseau de confiance (VPN), jamais publiquement. Le journal ne garde que l’identifiant numérique des webhooks, jamais leur jeton.

## Bon à savoir

- Les premières et lives programmés apparaissent dans le flux dès leur planification : ils sont notifiés à ce moment-là, pas au début du live.
- Un envoi Discord en échec est retenté au passage suivant ; un webhook supprimé produit donc une erreur toutes les 5 minutes jusqu’à correction ou mise en pause.
- Modifier `subscriptions.json` à la main pendant que le serveur tourne ne sert à rien (le serveur garde un cache et réécrit le fichier) : l’arrêter avant.
