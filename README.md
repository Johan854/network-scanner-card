# Network Scanner Card

Carte Lovelace pour l'intégration [Network Scanner](https://github.com/parvez/network_scanner) : la liste des appareils du réseau avec leur nom, leur adresse IP et leur fabricant.

- Effet verre, thème clair/sombre automatique, 6 nuances de couleur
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
accent: bleu          # bleu, cyan, vert, violet, rose, orange
theme: auto           # auto, clair, sombre
show_vendor: true
show_mac: false
group_by_type: false
max_height: 520
```

Les noms et les types viennent de la correspondance MAC de l'intégration (`MAC;Nom;Type`). Une icône est prévue pour les types suivants : Réseau, Téléphonie, Serveur, Bureautique, Relais, ESPHome, Prise, Tuya, Caméra, Chauffage, Énergie, Robot, Multimédia, PC, Téléphone.

Licence MIT
