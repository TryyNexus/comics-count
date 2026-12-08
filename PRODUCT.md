# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Collezionisti e lettori abituali di fumetti (single-issue americani Marvel/DC, manga, graphic novel, variant cover e preordini mensili da fumetteria o store online come HoVistoCose) che gestiscono centinaia di albi da desktop e da smartphone in fumetteria.

## Product Purpose

Tracciare in un unico archivio personale le uscite mensili, i preordini, i prezzi reali pagati rispetto al prezzo di copertina, le vendite su mercatini secondari (Vinted, eBay, privati) e il diario delle letture con valutazioni e note.

## Positioning

Unisce in una sola applicazione il registro contabile a colonne mensili per editore/canale, lo scaffale visivo con copertine recuperate automaticamente (HoVistoCose, MangaDex, Open Library) e il bilancio netto reale tra spesa di collezione, sconti e incassi da vendite.

## Operating Context

- Uso ricorrente mensile e annuale (navigazione per mese e anno dal 2023 al 2027).
- Consultazione rapida su smartphone (PWA installabile) durante gli acquisti in fumetteria e gestione approfondita da desktop.
- Sincronizzazione in tempo reale tra dispositivi via SSE e backup automatico SQLite su GitHub Gist.

## Capabilities and Constraints

- 5 viste principali: Contabilità (prospetto a 6 colonne), Libreria (griglia copertine), Dashboard (andamento mensile, editore, storico annuale), Vendite (registro vendite collegate alla collezione o esterne con calcolo margine) e Diario Letture.
- Ricerca metadati e copertine integrata, import/export Excel (.xlsx) e JSON, autenticazione multi-utente.
- Stack esistente: React 19 + TypeScript + Tailwind CSS v4 + Recharts + Lucide icons serviti da backend Node.js/Express + SQLite.

## Brand Commitments

- Nome prodotto: **Comics Count**.
- Lingua interfaccia: **Italiano**.
- Asset logo: `frontend/src/assets/logo.png` (e `/logo.png` servito da `frontend/public/`).
- Principio chiave: preservare integralmente ogni funzionalità contabile, filtro, ricerca metadati, vendita e lettura esistente.

## Product Principles

1. Leggibilità immediata di titoli, editori, stati e importi numerici allineati (`tabular-nums`).
2. Gerarchia da libreria curata su fondo scuro: il colore visivo principale proviene dalle copertine dei fumetti e dai punti editore, non da superfici decorative.
3. Azioni contestuali rapide senza interrompere il flusso (inspector laterale e modifiche in linea prima dei modali quando possibile).
