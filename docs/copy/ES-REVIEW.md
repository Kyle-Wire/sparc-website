# Spanish pages: what a native reader should check

Added 29 Nov 2026 with `/es` and `/es/muestra`. The words are in `src/lib/copy/marketing.es.ts` (landing) and in
`src/app/es/muestra/page.tsx`; the sample reports come from Climate Home Inspection (`tools/report/i18n/es.json`,
glossary in `tools/report/i18n/es-glossary.md` there, the same terms). Until a native speaker of US Spanish has read
them, `REVIEW_STATE` stays `"machine"` and the pages say the translation is unreviewed.

Check first: *usted* throughout; *cuadra* for block; *bordillo* for curb; *corrida* for a model run; "informe de
evaluación de riesgos" for the screening report; the evidence-level names, which must match the report word for word.

What is still English on /es: the menu bar, the footer, the hero animation's labels, the cookie notice, and every
page the Spanish pages link to (map, place pages, pricing, the order form). The landing page says so at the top.
Keep `marketing.es.ts` in step with `marketing.ts`: `src/lib/i18n.test.ts` fails when their shapes differ.

- HERO.check (29 Nov 2026, added when the address check met the Spanish landing): "¿Va a comprar o ya tiene una casa?" / "Vea gratis si podemos hacer un informe para ella (en inglés)". Machine-drafted; /check itself is English only.
