# Quiz de poche

Site mobile pour lire des cartes de quiz à un groupe d’enfants. Le quiz rapide tire jusqu’à dix questions sans répétition. Le quiz préparé filtre la banque par thèmes et tranches d’âge. Tu peux conserver le dernier quiz préparé dans le navigateur de l’appareil qui servira à animer.

Le tirage privilégie les cartes qui ne figurent pas dans les 30 dernières vues dans ce navigateur et cherche à varier les thèmes et les formats disponibles.

Pour une animation hors connexion, ouvre d’abord le site GitHub Pages avec du réseau sur le téléphone. Quand le message **Prêt pour une animation hors connexion sur cet appareil** apparaît, tu peux rouvrir le même lien dans ce navigateur sans réseau. Si les données du site sont effacées, recharge-le en ligne avant la prochaine sortie.

## Modifier les questions

Ouvre `questions.csv` dans Excel, LibreOffice Calc ou un autre tableur. À l’import, choisis UTF-8 et le séparateur point-virgule si le tableur te le demande.

| Colonne | Contenu |
| --- | --- |
| `question` | Question à lire |
| `format` | `qcm`, `vrai_faux` ou `qui_suis_je`. Laisse vide pour un QCM. |
| `A`, `B`, `C`, `D` | Les quatre propositions d’un QCM. Laisse vide pour les autres formats. |
| `bonne_reponse` | La lettre pour un QCM, `Vrai` ou `Faux` pour une affirmation, ou la réponse complète à la devinette. |
| `indice_1`, `indice_2`, `indice_3` | Les trois indices d’une carte « Qui suis-je ? », dans l’ordre où ils apparaîtront. |
| `explication` | Une courte explication à lire après avoir révélé la réponse. Cette colonne est facultative. |
| `theme` | Le thème, par exemple `Animaux` |
| `ages` | Une ou plusieurs tranches parmi `3-5 ans`, `6-7 ans` et `8-10 ans`, séparées par `\|`, par exemple `3-5 ans\|6-7 ans` |

Garde les noms des colonnes et exporte en CSV UTF-8. Remplace le fichier dans le dépôt GitHub pour publier les nouvelles questions. Les filtres se construisent à partir des valeurs du fichier.

## Tester sur ton ordinateur

Double-clique sur `index.html` pour ouvrir le quiz avec la banque de départ intégrée. Pour essayer tes propres questions dans ce mode, utilise **Ouvrir une banque CSV modifiée** après chaque ouverture.

Pour charger automatiquement le CSV du dossier comme sur GitHub Pages, lance `python -m http.server 8000` depuis le dossier du projet, puis ouvre [l’aperçu local](http://localhost:8000/).

## Mettre en ligne avec GitHub Pages

1. Ajoute les fichiers de ce dossier à la racine de ton dépôt GitHub, y compris `.nojekyll`.
2. Dans le dépôt, ouvre **Settings → Pages**.
3. Sélectionne **Deploy from a branch**, puis la branche sur laquelle tu as déposé les fichiers et le dossier **/(root)**. Clique sur **Save**.
4. Une fois la publication terminée, ouvre sur ton téléphone l’adresse affichée dans **Settings → Pages**.

[Guide GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
