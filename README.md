# Mathlab

Mathematical fluency trainer: unlimited, procedurally generated arithmetic and algebra exercises, built for speed on Android phones. The interface is in Brazilian Portuguese. It is an installable PWA and works fully offline after the first visit.

## Features

- **Topics:** basic arithmetic and first-degree equations by default; fractions and decimals, powers and roots, equations with parentheses, equations with fractions, and algebraic expressions as manual options. Any combination can be mixed, at three difficulty levels.
- **Modes:** Infinito (endless), Sprint (any duration from 5 seconds to 180 minutes), Precisão (1 to 1000 questions).
- **Answers:** typed (negatives, decimal comma or point, fractions as `a/b`) or multiple choice.
- **Automatic advancement:** on by default, can be turned off in Ajustes.
- **Statistics:** totals, accuracy, average time, per topic, last session, and sprint records, kept in `localStorage`.

### How answers are counted

Each question counts once, by its first attempt. Getting it right on a retry does not change the score. Skipping without answering counts as a mistake. A sprint record belongs to one combination of duration, topics, difficulty and answer method, and only completed sprints qualify.

## Technology

Plain HTML, CSS and JavaScript (native ES modules). No framework, dependencies, build step or backend. Fonts are self-hosted (Hanken Grotesk and STIX Two Text, both under the SIL Open Font License).

## Run locally

ES modules and service workers need HTTP, so serve the folder instead of opening the file:

```bash
npx netlify dev
```

While developing, tick "Bypass for network" under Application > Service workers in Chrome DevTools; otherwise cached files are served.

## Deploy

Drag the project folder onto Netlify Drop or the project's Deploys page, or push to the linked repository. There is no build command; the publish directory is the project root.

**When releasing a change, raise `VERSION` in `service-worker.js`.** If you add or rename a file, update `ASSETS` in the same file.

## Install on Android

1. Open the site in Chrome.
2. Tap **Instalar** at the top of the home screen or in Ajustes. If it is not shown, open the Chrome menu (⋮) and choose **Instalar app** or **Adicionar à tela inicial**.
3. Open Mathlab from the home screen.
