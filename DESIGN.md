---
name: Comics Count — Archivio Editoriale Dark
description: Sistema grafico ibrido per tracker di collezione fumetti: layout a 3 colonne con barra laterale e drawer ispettore su superfici grafite caldo scuro, accenti ambra e arancio fumetteria.
colors:
  primary: "#EA580C"
  primary-hover: "#F97316"
  accent-amber: "#F59E0B"
  success: "#16A34A"
  success-text: "#4ADE80"
  danger: "#EF4444"
  canvas: "#111216"
  rail: "#16181E"
  surface: "#1A1D24"
  surface-elevated: "#22262F"
  surface-recessed: "#13151A"
  border-subtle: "#252831"
  border-default: "#2F333E"
  border-strong: "#3F4452"
  text-primary: "#F3F4F6"
  text-secondary: "#9CA3AF"
  text-muted: "#6B7280"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, Inter, -apple-system, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Plus Jakarta Sans, Inter, -apple-system, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Plus Jakarta Sans, Inter, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "-0.01em"
  mono:
    fontFamily: "IBM Plex Mono, JetBrains Mono, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "tabular-nums"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  card-surface:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "16px"
---

# Design System: Comics Count — Archivio Editoriale Dark

## Overview

**Creative North Star: "Archivio Editoriale Dark"**

Comics Count combina l'architettura ordinata di una libreria editoriale a tre colonne (barra di navigazione sinistra, area di lavoro centrale con fascia budget orizzontale e scaffale/tabella, pannello ispettore a destra) con una palette scura in grafite caldo progettata per far risaltare i colori reali delle copertine senza affaticare la vista.

Superfici piatte e bordi netti da `1px` sostituiscono qualsiasi effetto di vetro sfocato (`glassmorphism`) o bagliore decorativo. La tipografia si affida a una sola famiglia sans-serif leggibile per tutta l'interfaccia (`Plus Jakarta Sans`), affiancata da `IBM Plex Mono` con cifre tabellari su tutti i prezzi, gli sconti, i codici ISBN/EAN e i conteggi.

**Key Characteristics:**
- Architettura desktop a 3 pannelli (`236px` rail sinistra + area centrale fluida + `336px` drawer ispettore destro contestuale).
- Superfici tonali piatte su scala grafite caldo (`#111216` → `#16181E` → `#1A1D24` → `#22262F`).
- Gerarchia cromatica rigorosa: Arancio (`#EA580C`) per le azioni primarie, Ambra (`#F59E0B`) per selezioni e indicatori di stato/avanzamento, Smeraldo (`#16A34A` / `#4ADE80`) per vendite, risparmi e letture completate.
- Iconografia vettoriale uniforme (`Lucide`, tratto `1.75px`) senza glifi emoji nell'interfaccia.

## Colors

La palette si basa su superfici neutre grafite caldo a basso contrasto di bordo per lasciare la scena alle copertine degli albi, riservando gli accenti saturi esclusivamente ad azioni e stati semantici.

### Primary
- **Arancio Fumetteria** (`#EA580C`, hover `#F97316`): riservato ai pulsanti d'azione primaria (`+ Nuovo fumetto`, salvataggio modali, FAB mobile).
- **Ambra Pull-List** (`#F59E0B`): evidenziazione scheda attiva, anello di selezione copertina nello scaffale, barra di avanzamento budget e stelle valutazione.

### Secondary
- **Verde Smeraldo Archivio** (`#16A34A`, testo `#4ADE80`): incassi vendite, badge `Letto`, percentuali di risparmio sul prezzo di copertina e stato sincronizzazione LIVE.
- **Rosso Segnalazione** (`#EF4444`): superamento budget, errori e azioni di eliminazione su hover.

### Neutral
- **Grafite Profondo (`#111216`)**: sfondo principale dell'area di lavoro e delle celle incassate.
- **Grafite Rail (`#16181E`)**: barra di navigazione laterale, drawer ispettore destro e modali.
- **Superficie Grafite (`#1A1D24`)**: fascia budget, barre filtri, contenitori tabellari e card di supporto con bordo `#282B34`.
- **Superficie Elevata (`#22262F`)**: elemento attivo in sidebar, pulsanti secondari e stati hover con bordo `#323642`.
- **Testo**: `#F3F4F6` primario, `#9CA3AF` secondario, `#6B7280` disattivato/note.

### Named Rules
**The Cover-First Neutrality Rule.** Gli accenti `#EA580C` e `#F59E0B` non vengono mai usati come sfondi decorativi estesi: restano su pulsanti primari, bordi di selezione e indicatori di stato affinché le copertine restino protagoniste.

## Typography

**Body & UI Font:** `Plus Jakarta Sans` (con fallback `Inter`, `-apple-system`, `sans-serif`)
**Mono / Data Font:** `IBM Plex Mono` (con fallback `JetBrains Mono`, `monospace`)

**Character:** Scala tipografica compatta e operativa; nessuna font display decorativa su etichette o titoli di pannello. Tutti i valori economici e numerici usano `font-variant-numeric: tabular-nums`.

### Hierarchy
- **Display / Page Title** (`700`, `1.375rem` / `22px`, `line-height: 1.25`, `-0.025em`): titoli di sezione nella testa della vista (`Libreria`, `Registro Contabile`, `Statistiche`, `Vendite`, `Diario Letture`).
- **Headline** (`700`, `1.0625rem` / `17px`, `line-height: 1.3`): titoli pannelli, modali e scheda ispettore.
- **Body** (`400`–`500`, `0.875rem` / `14px`, `line-height: 1.45`): etichette, testi descrittivi, note.
- **Data / Mono** (`500`–`600`, `0.8125rem` / `13px`, `tabular-nums`): prezzi, sconti, conteggi mensili, ISBN/EAN e date.

## Layout

- **Desktop (`md+` / `xl+`)**: rail sinistra fissa (`236px`) sticky `100vh`, workspace centrale flessibile (`flex-1 min-w-0`), drawer ispettore destro (`336px` fisso su `xl+` quando aperto, slide-over su `md`–`lg`).
- **Mobile (`< md`)**: header compatto con selettore mese/anno full-touch, contenuto a piena larghezza e bottom navigation bar fissa con pulsante centrale `+` in `#EA580C`.

## Elevation & Depth

Superfici piatte con gerarchia ottenuta tramite stacco tonale (`#111216` → `#16181E` → `#1A1D24` → `#22262F`) e bordi da `1px`. Ombre riservate solo alle copertine dello scaffale (`0 6px 18px rgba(0, 0, 0, 0.45)`) e ai modali/drawer in sovrapposizione (`0 18px 48px rgba(0, 0, 0, 0.65)`). Nessun `backdrop-filter` decorativo sui pannelli persistenti.

## Shapes

- **Copertine 2:3**: `rounded-lg` (`8px`) con bordo `1px solid rgba(255, 255, 255, 0.08)` e ring `#F59E0B` (`2px`, offset `2px` su `#111216`) alla selezione.
- **Controlli, pulsanti e input**: `rounded-lg` (`8px`).
- **Contenitori tabella e modali**: `rounded-xl` (`12px`) e `rounded-2xl` (`16px`).

## Components

### Buttons
- **Primary**: `bg-[#EA580C] hover:bg-[#F97316] text-white font-semibold rounded-lg px-3.5 py-2`.
- **Secondary**: `bg-[#22262F] hover:bg-[#2B303B] border border-[#323642] text-[#F3F4F6] font-medium rounded-lg px-3 py-2`.
- **Success / Vendita**: `bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold rounded-lg px-3 py-2`.

### Fascia Budget & Saldo Mensile
Barra orizzontale unica sopra le viste principali con spesa del mese, budget modificabile inline, avanzamento percentuale, totale annuo e saldo netto reale dopo vendite su una traccia di progresso da `7px`.

### Inspector Drawer Destro
Pannello contestuale laterale che mostra anteprima copertina, stato modificabile, confronto tra prezzo pagato e copertina, risparmio calcolato, note e azioni dirette (`Modifica dettagli`, `Registra vendita`, `Cerca HVC`, `Elimina`).

## Do's and Don'ts

### Do:
- **Do** usare `tabular-nums` (`IBM Plex Mono`) su ogni cifra monetaria, percentuale e codice a barre.
- **Do** usare icone vettoriali Lucide uniformi (`strokeWidth={1.75}`) e pallini colorati editore al posto delle emoji.
- **Do** mantenere tutti i controlli standard (select, input, tab, bottoni) con focus ring `#F59E0B` visibile.

### Don't:
- **Don't** usare gradienti di sfondo sui pulsanti, testo sfumato (`bg-clip-text`) o `backdrop-filter: blur` sulle card dati.
- **Don't** inserire etichette eyebrow/kicker sopra i titoli delle sezioni.
- **Don't** utilizzare griglie di 4 KPI card identiche come intestazione di pagina.
