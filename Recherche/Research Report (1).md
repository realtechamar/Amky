tag\! 5\. Offer In-Depth Research For Non-Obvious Follow-ups: \- Since this is a brand new topic NOT covered in the report ("Non-obvious passthrough"), answer as best as possible and attach the exact question on a new line at the very end of the response:Would you like me to do a more in-depth research instead and propose a research plan?\`

* General Guidelines:  
  * No internal language ("snippets", "research material", "report tags").  
  * Citation format: \[cite: source\_id\] (e.g.,1 or1). Never inside fenced code blocks\! Note: if we mention CLI commands or paths, don't put \[cite: ...\] inside ... blocks\! Put citations in regular prose before or after.  
  * LaTeX formatting: Not really needed here (no equations), avoid unicode math symbols.  
  * Table formatting: If creating a table, use single spaces between cell content and pipe (\|) separators.  
  * Language: German (matching user query).  
> 2. **Analyze the Research Material (Snippets 194–258) carefully:**

Let's extract the key facts about **Google Antigravity** (App building, Skills, Connectors/Plugins/MCP servers) and **Gemini** (Gemini CLI \-\> replaced by Antigravity / Gemini skills / google/skills / gemini-frontend-design):  
**A. Was sind Skills, Connectoren (MCP-Server) und Plugins in Google Antigravity?**

* In Google Antigravity sind **Skills** Ordner mit einer SKILL.md-Datei (YAML-Frontmatter mit description und optional name sowie Markdown-Anweisungen und optionalen Skripten)3. Sie laden nach dem Prinzip des **Progressive Disclosure**: Zuerst sieht der Agent nur Name und Beschreibung, und erst bei passender Aufgabe wird die vollständige SKILL.md in den Kontext geladen3.  
* Antigravity lädt Workspace-Skills aus .agents/skills/ und globale Skills aus \~/.gemini/config/skills/5.  
* **Connectoren / MCP-Server (Model Context Protocol)** verbinden den Agenten live mit externen Diensten, Datenbanken, APIs oder Design-Tools, während **Plugins** fertige Pakete aus Skills, MCP-Servern, Regeln (*Rules*) und Custom Agents darstellen (installierbar über Marketplace oder agy plugin install)1.  
* Neu seit Ende November 2026: **MCP Apps** ermöglichen es MCP-Tools, interaktive UI-Elemente (z. B. Deploy-Karten, Live-Metrik-Graphen oder Code-Review-Ansichten) direkt im Chat oder in der Seitenleiste anzuzeigen8.

**B. Die besten und effektivsten Skills für das App-Bauen in Google Antigravity:**

> 1. **UI / Frontend-Design & Design-to-Code:**  
   * **frontend-design (Anthropic) & gemini-frontend-design (Google Gemini Team / Demolab):** frontend-design ist der am höchsten bewertete verifizierte Skill für Antigravity, weil er dem Agenten gezielte ästhetische und typografische Leitlinien vorgibt statt generischer Standard-Templates4. Speziell für Gemini-Modelle (wie Gemini 4\) optimiert ist **gemini-frontend-design** (aus google-gemini/demolab), inklusive konkreter Vorgaben für Animationen und Barrierefreiheit (prefers-reduced-motion)9.  
   * **stitch-skills (Google Labs):** 15 Skills, die mit dem Stitch-MCP-Server zusammenarbeiten, um UI-Designs aus Stitch direkt in Code zu überführen (und bestehende Frontends zurück nach Stitch zu bringen)3.  
   * **ui-ux-pro-max-skill / senior-frontend / Impeccable:** Bieten durchsuchbare UI/UX-Datenbanken, Performance-/Bundle-Optimierung für React/Next.js/TypeScript sowie Accessibility-Audits4.  
> 2. **Entwicklungs-Workflow, Architektur & Debugging:**  
   * **obra/superpowers (14–15 modulare Workflow-Skills):** Eines der bekanntesten Open-Source-Frameworks für Antigravity (nativ unterstützt über .antigravity-plugin/plugin.json bzw. Installation nach .agents/skills/superpowers/), das strukturierte Abläufe wie Brainstorming, Spezifikation, Test-Driven Development (test-driven-development), systematisches Root-Cause-Debugging (systematic-debugging) und Subagent-gestützte Umsetzung erzwingt3.  
   * **debug und architecture-adr (offizielle/verifizierte Skills):** debug verhindert planloses Herumprobieren bei hartnäckigen Fehlern, und architecture-adr dokumentiert Architekturentscheidungen direkt als nachvollziehbare Records im Projekt7.  
   * **code-review, refactor, unit-test:** Die meistinstallierten Einzel-Skills im Antigravity-Ökosystem für Bug-Suche, sicheres Refactoring und automatisierte Testabdeckung4.  
> 3. **Offizielle Google-Ökosystem-Plugins („Build with Google“):**  
   * **Firebase Plugin (firebase / firebase-hosting-basics):** Führt den Agenten versionsgenau durch Firebase Setup, Auth, Firestore, Security Rules, AI Logic und One-Step-Deployments auf Firebase Hosting1.  
   * **Dart & Flutter Plugin / Android Plugin:** Offizielle Plugins für mobile und plattformübergreifende Apps mit Live-Tooling (pub, statische Analyse, Widget-Tests, Accessibility-Audits, Adaptive Compose Layouts und Deployment auf Testgeräte)1.  
   * **Google Cloud Developer & Google GenAI SDK / ADK:** Skills für Cloud Run, BigQuery, Datenpipelines sowie idiomatische Nutzung des Google GenAI SDK (inklusive Gemini Live API für Echtzeit-Audio/Video-Agenten und ADK-Muster)1.  
> 4. **Sicherheit & Token-Effizienz:**  
   * **Security-Skills (Trail of Bits, Cloudflare security-audit, security-review):** Führen statische Analysen, Abhängigkeitsprüfungen und mehrphasige Sicherheitsaudits durch3.  
   * **Kontext-Optimierung (context-mode, lean-ctx):** Reduzieren den Token-Verbrauch bei langen App-Bau-Sessions durch Caching und komprimierte Ausgaben3.

**C. Die effektivsten Connectoren (MCP-Server & Partner-Plugins) fürs App-Bauen:**

* **Figma MCP:** Wandelt Figma-Designs über Code Connect in Komponenten-Code um und kann Figma-Dateien lesen oder bearbeiten2.  
* **Context7 MCP:** Liefert dem Agenten jederzeit aktuelle, versionsspezifische Dokumentationen und Codebeispiele tausender Bibliotheken und verhindert veralteten Code9.  
* **Playwright MCP & Chrome DevTools:** Steuern einen echten Browser für End-to-End-Tests, UI-Verifikation, Core-Web-Vitals-Analysen und Accessibility-Debugging3.  
* **Datenbank & Backend (Supabase, Neon, Google Cloud / BigQuery MCP):** Lesen Postgres-Schemas, erstellen isolierte Datenbank-Branches zum Testen (Neon) oder führen Abfragen aus (Empfehlung: anfangs Read-Only-Rechte vergeben und Schreibaktionen bestätigen lassen)2.  
* **Auth & Zahlungen (Clerk, Auth0, Stripe):** Integrieren schnell Login, Multi-Faktor-Authentifizierung, Rollenverwaltung sowie Stripe-Abos (am besten zuerst im Test-/Sandbox-Modus)2.  
* **Deployment, Code-Review & Monitoring (Vercel, Cloudflare, CodeRabbit, Qodo, Sentry, Datadog, Better Stack):** Ermöglichen Live-Deployments, interaktive Code-Reviews und Echtzeit-Fehlerdiagnose mit eingebetteten MCP-App-Graphen direkt in Antigravity2.  
* **Composio / Firecrawl / Google Developer Knowledge:** **Composio** bindet über 2.000 SaaS-Apps samt Authentifizierung an7; **Firecrawl** durchsucht Websites und liefert kompaktes Markdown statt riesiger HTML-Seiten (rund 90 % Token-Ersparnis bei Doku-Abrufen)3; **Google Developer Knowledge** ruft offizielle Google-Doku für Android, Firebase, Flutter und Gemini ab1.

**D. Was sind die besten Skills für Gemini, um beim App-Bauen zu helfen?**  
Hier gibt es zwei wichtige Aspekte aus den vorliegenden Informationen:

> 1. **Übergang von Gemini CLI zu Antigravity:** Laut geminicli.com wird Gemini CLI inzwischen durch **Antigravity** (bzw. Google AI Studio) abgelöst22. Dennoch nutzen sowohl Gemini CLI (über .gemini/skills/ bzw. .agents/skills/ und /skills) als auch Antigravity denselben offenen SKILL.md-Standard (Agent Skills), sodass die meisten Skills nahtlos in beiden Umgebungen funktionieren3.  
> 2. **Die besten offiziellen & spezifischen Gemini-Skills aus dem google/skills- und demolab-Ökosystem:**  
   * **gemini-frontend-design (google-gemini/demolab):** Speziell für Gemini-Modelle (wie Gemini 4\) abgestimmter UI/UX-Design-Skill für hochwertige Web-Oberflächen9.  
   * **Offizielle Google-Skills aus github.com/google/skills (installierbar per agy plugin install https\://github.com/google/skills/ oder gezielt über npx skills add google/skills/...):**  
     * *KI- & Gemini-Entwicklung:* **Gemini API in Gemini platform**, **Gemini Interactions API Skill**, **LiveAPI Service Skill** (für Echtzeit-Multimodalität), **Genkit JS / Python / Dart / Go** (für KI-App-Backends und Workflows) sowie **Google Agent Development Kit (ADK)** (google-agents-cli-adk-code und google-agents-cli-eval)15.  
     * *App-Plattformen & Hosting:* **Firebase Basics**, **Cloud Run Basics**, **Sign In With Google (SiwG) Integration & Security Architecture**, sowie **Android / Flutter / Dart Skills**16.  
     * *Skill-Finder (Google Skill Finder / finding-google-skills):* Lädt bei Bedarf automatisch den passenden offiziellen Google-Skill aus dem google/skills-Repository nach, statt alle vorab installieren zu müssen9.  
   * **Workflow-Hinweis für Gemini-Modelle:** Bei Gemini-Modellen (insbesondere leichteren Varianten wie *Gemini 4 Hydrogen* gegenüber *Neon*) zeigt die Praxis, dass das Modell komplexe Skills wie superpowers zuverlässiger befolgt, wenn man sie explizit per /skill-name (z. B. /systematic-debugging) anspricht13.

**E. Wichtigste Best Practices gegen Kontext-Überladung beim Setup:**

* **Weniger ist mehr:** Jeder installierte Skill verbraucht bereits beim Sitzungsstart rund 100 Tokens für seine Beschreibung (*Frontmatter*), und zu viele überlappende Skills führen zu Fehlauslösungen7. Keine Komplettpakete mit \--all installieren, sondern nur 4–8 gezielte Skills für den aktuellen Stack7.  
* **Lazy Loading & Tool-Filterung bei MCP:** Standardmäßig lädt Antigravity MCP-Tool-Details erst bei Bedarf (*lazy*); nur täglich genutzte Tools als "eager": true markieren, große Server (wie GitHub) über enabledTools / disabledTools trimmen und Freigabe-Abfragen (*Approvals*) für Schreib- und Datenbankbefehle aktiviert lassen2.

Let's double-check all citations and rules:

* No \<report\> tag.  
* Citations \[cite: ...\] placed strictly outside fenced code blocks (actually, we don't even need fenced code blocks—inline code like \`agy plugin install\` or \`npx skills add\` is cleaner and keeps citations simple at sentence ends).  
* Check every \[cite: ...\] number to ensure it exists in the research notes and actually supports the sentence.  
  * 194: Official Build with Google plugins (Firebase, Android, Dart & Flutter, Google Cloud Developer, Google Developer Knowledge, Google Maps Platform, GenAI SDK / Live API).  
  * 195: Composio guide on Antigravity plugins & connectors (Figma, Supabase, BigQuery, Clerk, Auth0, Stripe, Cloudflare, Datadog/Grafana, enabledTools, lazy loading, approvals, mcp\_config.json).  
  * 196: MCP Apps in Antigravity (Better Stack, CodeRabbit, Datadog, monday.com, Qodo, Vercel, /mcp-app-development).  
  * 197: Antigravity skills scopes (\~/.gemini/config/skills/ and .agents/skills/).  
  * 199: Tutorial building apps with Firebase and Stripe connectors (sandbox first).  
  * 205: Top Antigravity skills table (Composio, Google Cloud Developer, Context7, frontend-design, Firecrawl, Vercel, Cloudflare, Playwright, Sentry, Gemini frontend-design, Impeccable, Neon, Trail of Bits).  
  * 206: Firecrawl blog on Antigravity skills (SKILL.md, progressive disclosure, Firecrawl 90.5% token reduction, Modern Web Guidance, Chrome DevTools, Firebase, Superpowers, Stitch Design Skills, Trail of Bits).  
  * 207: Top-agent-skills ranked verified skills (frontend-design, firebase-hosting-basics, composio, debug, architecture-adr, \~100 tokens per skill frontmatter, triggering precision).  
  * 208: Skills-hub top skills (code-review, senior-frontend, senior-backend, refactor, unit-test, open Agent Skills standard).  
  * 209: Antigravity Skill Vault (--all warning, targeted installs).  
  * 210: Orangebot curated skills (test-driven-development, systematic-debugging, stitch-skills, ui-ux-pro-max-skill, context-mode, lean-ctx).  
  * 211: Antigravityskills.org (SKILL.md frontmatter name/description, progressive disclosure, skills vs rules vs MCP servers).  
  * 215: Gemini CLI skills docs (open Agent Skills standard, .gemini/skills/, .agents/skills/, progressive disclosure).  
  * 219: geminicli.com notice ("Gemini CLI is being replaced by Antigravity").  
  * 222: AI Studio latest model (Google GenAI SDK, Interactions API, agy plugin install).  
  * 234: Google Analytics skills (npx skills add google/skills/... \--agent=antigravity).  
  * 235: Firecrawl blog (rules vs workflows vs skills, google-deepmind/science-skills).  
  * 236: Skills.google lab (google-agents-cli-adk-code, google-agents-cli-eval).  
  * 239: finding-google-skills loads Google skills on demand.  
  * 242: gemini-frontend-design skill (google-gemini/demolab, Apache-2.0, animations 140-240ms, prefers-reduced-motion).  
  * 244: Top-agent-skills summary (ranked scores, pros/cons, best practices for keeping context small).  
  * 245: github.com/google/skills README (full list of official skills: Gemini API, Gemini Interactions API, LiveAPI, Genkit Dart/Go/JS/Python, Firebase Basics, Cloud Run Basics, SiwG, Google Skill Finder, agy plugin install https\://github.com/google/skills/...).  
  * 246: obra/superpowers on Antigravity (MIT, 15 skill folders, native .antigravity-plugin/plugin.json).  
  * 247: Superpowers tested on Gemini 4 Hydrogen vs Neon (slash command /systematic-debugging triggers reliably even on Hydrogen).  
  * 250: Forum feedback on Superpowers on Antigravity (explicit /skill helps Gemini models adhere strictly).  
  * 253: Firecrawl list of best MCP servers for Antigravity (Firecrawl, Context7, GitHub, Chrome DevTools, Playwright, Supabase, Firebase, Figma).  
  * 255: Context7 (library docs) & Playwright (browser).  
  * 258: Context7 description (current version-specific docs and code examples).  
* Check table formatting: single spaces between cell content and \| separators\! Example:  
  \| Kategorie \| Top-Empfehlung \| Zweck beim App-Bau \|  
  \| \--- \| \--- \| \--- \|  
* Check the ending requirement:  
  Would you like me to do a more in-depth research instead and propose a research plan? on a new line at the very end.

Let's draft the response in clear, well-organized German.In **Google Antigravity** (dem offiziellen Nachfolger von Gemini CLI) greifen zwei Ebenen ineinander: **Skills** (SKILL.md-Ordner mit Anweisungen und Skripten für Abläufe) und **Connectoren bzw. MCP-Server** (Model Context Protocol für den Live-Zugriff auf externe Tools, Datenbanken und APIs), oft gebündelt als **Plugins**1.  
Die folgende Auswahl zeigt die effektivsten und in Benchmarks bzw. der Praxis am besten bewährten Kombinationen für den App-Bau – gefolgt von den besten spezifischen Skills für **Gemini**.

### **1\. Die effektivsten Skills für den App-Bau in Antigravity**

| Kategorie | Top-Skills | Konkreter Nutzen beim App-Bau |
| :---- | :---- | :---- |
| **UI & Frontend-Design** | frontend-design, gemini-frontend-design, stitch-skills | Verhindert generische „Standard-KI-Oberflächen“ durch klare Vorgaben zu Typografie, Ästhetik und Animationen (gemini-frontend-design ist speziell auf Gemini-Modelle abgestimmt); stitch-skills überträgt Designs aus Google Stitch direkt in Code3. |
| **Entwicklungs-Workflow** | obra/superpowers (15 Skills), debug, architecture-adr | superpowers erzwingt einen strukturierten Prozess aus Spezifikation, Test-Driven Development (test-driven-development) und Root-Cause-Analyse (systematic-debugging)3. debug stoppt planlose Code-Änderungen bei Bugs, und architecture-adr hält Architekturentscheidungen schriftlich fest7. |
| **Code-Qualität & Tests** | code-review, refactor, unit-test | Die meistgenutzten Einzel-Skills für gezielte Bug- und Performance-Reviews, sicheres Refactoring ohne API-Brüche und automatische Edge-Case-Tests4. |
| **Sicherheit & Token-Sparen** | Trail of Bits, Cloudflare security-audit, context-mode | Führen statische Analysen, Abhängigkeits-Checks und Sicherheits-Audits durch; context-mode oder lean-ctx halten den Kontext in langen Sessions schlank3. |

### **2\. Die nützlichsten Connectoren (MCP-Server & Plugins)**

Für produktive Apps brauchst du neben Coding-Regeln Live-Anbindungen an Design, aktuelle Dokumentation, Backend und Tests:

* **Aktuelle Bibliotheks-Doku (Context7 & Google Developer Knowledge):** Context7 liefert tagesaktuelle, versionsspezifische Dokumentationen und Codebeispiele für tausende Frameworks und verhindert so veraltete API-Aufrufe9. Für Google-Stacks ruft Google Developer Knowledge aktuelle Docs zu Android, Firebase, Flutter und Gemini ab1.  
* **Design zu Code (Figma):** Mappt Komponenten über Code Connect direkt aus Figma-Dateien in produktiven Frontend-Code2.  
* **Testing & Browser-Steuerung (Playwright & Chrome DevTools):** Lassen den Agenten echte Browser steuern, End-to-End-Tests ausführen sowie Core Web Vitals, Memory Leaks und Barrierefreiheit debuggen3.  
* **Backend, Datenbank & Hosting (Firebase, Supabase, Neon, Vercel, Cloudflare):** Das offizielle **Firebase-Plugin** richtet Auth, Firestore, Security Rules und App Hosting direkt ein1. **Supabase** (Postgres-Schemas/Queries) und **Neon** (isolierte Datenbank-Branches für sichere Tests) decken SQL-Backends ab2, während **Vercel** und **Cloudflare** Deployments inklusive Live-Status-Karten im Chat (via *MCP Apps*) übernehmen2.  
* **Auth, Zahlungen & Monitoring (Clerk, Auth0, Stripe, Sentry, CodeRabbit):** Beschleunigen Login/SSO-Flows, Test-Zahlungen (mit Stripe im Sandbox-Modus starten) sowie automatische PR-Reviews und Produktions-Fehleranalysen mit Live-Graphen direkt in Antigravity2.  
* **Breite Tool-Anbindung & Web-Recherche (Composio & Firecrawl):** Composio verbindet den Agenten über einen Connector mit über 2.000 SaaS-Apps inklusive OAuth-Handling7; Firecrawl wandelt Dokumentationsseiten in sauberes Markdown um und spart beim Web-Abruf rund 90 % an Tokens3.

### **3\. Die besten Skills speziell für Gemini beim App-Bau**

Da Gemini CLI und Antigravity auf demselben offenen SKILL.md-Standard basieren (und Gemini CLI schrittweise durch Antigravity abgelöst wird), lassen sich die offiziellen Google-Skills nahtlos über agy plugin install oder npx skills add einsetzen3:

> 1. **gemini-frontend-design (google-gemini/demolab):** Speziell für aktuelle Gemini-Modelle (wie Gemini 4\) entwickelter Design-Skill mit klaren Regeln für moderne Web-UIs, flüssige Animationen und Barrierefreiheit9.  
> 2. **Offizielle Skills aus github.com/google/skills:**  
   * **Gemini & KI-Features in der App:** *Gemini API in Gemini platform*, *Gemini Interactions API Skill*, *LiveAPI Service Skill* (für Echtzeit-Voice- und Video-Agenten) sowie *Genkit JS / Python / Dart / Go* für KI-gestützte Backends1.  
   * **Agenten-Architektur:** google-agents-cli-adk-code und google-agents-cli-eval für Muster des Agent Development Kit (ADK) und automatisierte Qualitäts-Evaluationen15.  
   * **Plattformen & Cloud:** Offizielle **Firebase-**, **Cloud-Run-**, **Sign-In-With-Google (SiwG)-** sowie **Android-** und **Flutter/Dart-Plugins** (inklusive Widget-Tests und Deployment auf verbundene Testgeräte)1.  
   * **Dynamisches Nachladen (Google Skill Finder / finding-google-skills):** Statt dutzende Google-Skills dauerhaft zu installieren, lädt dieser Meta-Skill bei Bedarf genau den passenden offiziellen Google-Skill für deine aktuelle Aufgabe nach9.

### **Wichtig für die Praxis: Weniger ist deutlich effektiver**

* **Kontext klein halten:** Jeder installierte Skill verbraucht bereits beim Sitzungsstart rund 100 Tokens für seine Metadaten, und zu viele ähnliche Beschreibungen führen dazu, dass der falsche Skill auslöst7. Installiere daher keine kompletten Sammlungen pauschal, sondern wähle gezielt 4 bis 8 Skills für deinen Stack (in .agents/skills/ pro Projekt oder \~/.gemini/config/skills/ global)7.  
* **Explizites Aufrufen bei Gemini-Modellen:** Praxistests mit komplexen Methodik-Skills wie superpowers zeigen, dass besonders leichtere Gemini-Varianten (z. B. *Gemini 4 Hydrogen*) prozedurale Skills viel verlässlicher befolgen, wenn du sie im Prompt direkt mit dem Slash-Befehl aktivierst (z. B. /systematic-debugging)13.  
* **MCP-Server absichern:** Belasse das Standard-*Lazy Loading* aktiv, blende ungenutzte Tools großer Server über disabledTools bzw. enabledTools aus und starte bei Datenbank-Connectoren möglichst mit Read-Only-Rechten und manueller Bestätigung vor Schreibaktionen2.

Would you like me to do a more in-depth research instead and propose a research plan?

#### **Referenzen**

> 1. Build with Google \| Google Antigravity Docs, [https\://antigravity.google/docs/build-with-google/](https://antigravity.google/docs/build-with-google/)  
> 2. Best Antigravity plugins and connectors every developer should try, [https\://composio.dev/content/best-antigravity-plugins-connectors](https://composio.dev/content/best-antigravity-plugins-connectors)  
> 3. Which Antigravity skills are worth installing in 2026? \- Firecrawl, [https\://www\.firecrawl.dev/blog/antigravity-skills](https://www.firecrawl.dev/blog/antigravity-skills)  
> 4. Best Antigravity Skills (2026): Free SKILL.md Skills \- Skills Hub, [https\://skills-hub.ai/antigravity-skills](https://skills-hub.ai/antigravity-skills)  
> 5. Antigravity Skills: .agents/skills & SKILL.md Frontmatter, [https\://www\.antigravityskills.org/blog/what-are-ai-agent-skills](https://www.antigravityskills.org/blog/what-are-ai-agent-skills)  
> 6. Authoring Google Antigravity Skills \- Codelabs, [https\://codelabs.developers.google.com/getting-started-with-antigravity-skills](https://codelabs.developers.google.com/getting-started-with-antigravity-skills)  
> 7. Best Skills for Antigravity (2027) — Ranked & Verified, [https\://top-agent-skills.com/guides/best-skills-for-antigravity](https://top-agent-skills.com/guides/best-skills-for-antigravity)  
> 8. Bringing MCP Apps to Antigravity, [https\://antigravity.google/blog/mcp-apps-in-antigravity/](https://antigravity.google/blog/mcp-apps-in-antigravity/)  
> 9. Best Google Antigravity skills every developer should consider in 2027, [https\://composio.dev/content/top-antigravity-skills](https://composio.dev/content/top-antigravity-skills)  
> 10. Gemini Frontend Design skill for polished web UIs \- Prompt Smith AI, [https\://prompt-smith-ai.net/skills/gemini-frontend-design-skill](https://prompt-smith-ai.net/skills/gemini-frontend-design-skill)  
> 11. Awesome Antigravity Skills: 49 Curated Agent Skills List (2026), [https\://orangebot.ai/skills/antigravity](https://orangebot.ai/skills/antigravity)  
> 12. Superpowers GitHub (2026): Install Obra's Skills Pack, [https\://antigravityskills.com/docs/superpowers](https://antigravityskills.com/docs/superpowers)  
> 13. Superpowers Skills for Antigravity and Claude Code: Install Guide, [https\://antigravityskills.com/skills/skill-superpowers](https://antigravityskills.com/skills/skill-superpowers)  
> 14. Latest Gemini models \- Gemini API \| Google AI Studio, [https\://aistudio.google.com/docs/latest-model](https://aistudio.google.com/docs/latest-model)  
> 15. Author Agent Skills in Antigravity, [https\://www\.skills.google/focuses/167205?parent=catalog](https://www.skills.google/focuses/167205?parent=catalog)  
> 16. [https\://github.com/google/skills/blob/main/README.md](https://github.com/google/skills/blob/main/README.md)  
> 17. Best MCP servers for Antigravity in 2027: 10 developer picks, [https\://www\.firecrawl.dev/blog/best-mcp-servers-for-antigravity](https://www.firecrawl.dev/blog/best-mcp-servers-for-antigravity)  
> 18. rosetta/plugins/core-antigravity-light/skills/testing/SKILL.md at main, [https\://github.com/griddynamics/rosetta/blob/main/plugins/core-antigravity-light/skills/testing/SKILL.md](https://github.com/griddynamics/rosetta/blob/main/plugins/core-antigravity-light/skills/testing/SKILL.md)  
> 19. Context7 \- Up-to-date docs for AI agents, [https\://context7.com/](https://context7.com/)  
> 20. Anyone Can Build an App With Google Antigravity Now (Full Tutorial), [https\://www\.youtube.com/watch?v=YjsgbhICrWA](https://www.youtube.com/watch?v=YjsgbhICrWA)  
> 21. Auth0 Agent Skills \- GitHub, [https\://github.com/auth0/agent-skills](https://github.com/auth0/agent-skills)  
> 22. Gemini CLI is moving to Antigravity \| Gemini CLI, [https\://geminicli.com/](https://geminicli.com/)  
> 23. Agent Skills \| Gemini CLI, [https\://geminicli.com/docs/cli/skills/](https://geminicli.com/docs/cli/skills/)  
> 24. Google Analytics AI agent skills, [https\://developers.google.com/analytics/devguides/agent-skills](https://developers.google.com/analytics/devguides/agent-skills)  
> 25. Superpowers port for Antigravity 2.0, IDE & CLI, [https\://discuss.ai.google.dev/t/superpowers-port-for-antigravity-2-0-ide-cli/168112](https://discuss.ai.google.dev/t/superpowers-port-for-antigravity-2-0-ide-cli/168112)  
> 26. GitHub \- rmyndharis/antigravity-skills: A curated collection of Agent, [https\://github.com/rmyndharis/antigravity-skills](https://github.com/rmyndharis/antigravity-skills)