# Network Scanner Card

Carte Lovelace pour l'intégration [Network Scanner](https://github.com/parvez/network_scanner) : la liste des appareils du réseau avec leur nom, leur adresse IP et leur fabricant.

- Style verre commun à mes cartes : thème clair/sombre automatique, nuance de couleur (selon le thème, 8 nuances, ou personnalisée) et intensité réglables
- Compteurs : appareils, identifiés, inconnus
- Recherche par nom, IP, MAC ou fabricant
- Filtres par type et filtre « Inconnus »
- Fiche détaillée au toucher (MAC, nom d'hôte, fabricant), avec des boutons « Ouvrir » (http://IP) et « Copier l'IP »
- Bouton pour lancer un scan
- Éditeur visuel

## Installation (HACS)
HACS → Dépôts personnalisés → URL de ce dépôt, catégorie **Dashboard** → installer, puis recharger le navigateur.

## Configuration
```yaml
type: custom:network-scanner-card
entity: sensor.network_scanner
last_scan_entity: sensor.network_scanner_last_scan
scan_button: button.network_scanner_scan_now
title: Réseau
theme: auto           # auto, light, dark
nuance: theme         # theme, braise, ocean, lagon, foret, lavande, framboise, ambre, ardoise, perso
nuance_perso: [47, 143, 216]   # si nuance: perso
intensite: 1          # 0 à 2
show_vendor: true
show_mac: false
group_by_type: false
max_height: 520
```

Les noms et les types viennent de la correspondance MAC de l'intégration (`MAC;Nom;Type`). Une icône est prévue pour les types suivants : Réseau, Téléphonie, Serveur, Bureautique, Relais, ESPHome, Prise, Tuya, Caméra, Chauffage, Énergie, Robot, Multimédia, PC, Téléphone, Compteur, Électroménager, Piscine.

Licence MIT
