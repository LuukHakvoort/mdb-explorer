// The institutions' logos, for the wheel in the home page's introduction
// (intro.js), keyed by the codes it uses: "WB" is the World Bank (IBRD and
// IDA). The files are copies kept with the site, so no page loads anything
// from elsewhere. They were taken from Wikimedia Commons and English Wikipedia
// on 27 December 2026 (NIB and BOAD on 28 December); LOGO_CREDITS says where each comes from and on what
// terms, and the Sources page lists them.
//
// The logos are the banks' trademarks, shown only to name the banks. Six are
// copyrighted: English Wikipedia uses them under fair use. Until a bank agrees
// to its logo being shown, the wheel leaves that bank out, in both editions,
// and the public edition does not ship the file (src/data/permissions.json).
// A bank with no file here is left off the wheel too.

import {FileAttachment} from "../../_observablehq/stdlib.8ab8c2e4.js";

const FILES = {
  WB: FileAttachment({"name":"../../assets/logos/wb.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/wb.21468a73.svg","lastModified":1798516386869,"size":6006}, import.meta.url),
  AfDB: FileAttachment({"name":"../../assets/logos/afdb.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/afdb.2e3f623d.svg","lastModified":1798516386870,"size":36127}, import.meta.url),
  ADB: FileAttachment({"name":"../../assets/logos/adb.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/adb.72bb568c.svg","lastModified":1798516386863,"size":8678}, import.meta.url),
  IDB: FileAttachment({"name":"../../assets/logos/idb.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/idb.a94b0674.svg","lastModified":1798516386868,"size":7413}, import.meta.url),
  EBRD: FileAttachment({"name":"../../assets/logos/ebrd.png","mimeType":"image/png","path":"../../_file/assets/logos/ebrd.74ef1182.png","lastModified":1798516386859,"size":7160}, import.meta.url),
  EIB: FileAttachment({"name":"../../assets/logos/eib.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/eib.67307391.svg","lastModified":1798516386860,"size":9140}, import.meta.url),
  IsDB: FileAttachment({"name":"../../assets/logos/isdb.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/isdb.80f4838e.svg","lastModified":1798516390373,"size":81}, import.meta.url),
  CAF: FileAttachment({"name":"../../assets/logos/caf.png","mimeType":"image/png","path":"../../_file/assets/logos/caf.8da08109.png","lastModified":1798516386869,"size":15861}, import.meta.url),
  CDB: FileAttachment({"name":"../../assets/logos/cdb.png","mimeType":"image/png","path":"../../_file/assets/logos/cdb.63ef318d.png","lastModified":1798516390374,"size":68}, import.meta.url),
  AIIB: FileAttachment({"name":"../../assets/logos/aiib.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/aiib.35540446.svg","lastModified":1798516386866,"size":24249}, import.meta.url),
  BADEA: FileAttachment({"name":"../../assets/logos/badea.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/badea.80f4838e.svg","lastModified":1798516390374,"size":81}, import.meta.url),
  NDB: FileAttachment({"name":"../../assets/logos/ndb.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/ndb.80f4838e.svg","lastModified":1798516390374,"size":81}, import.meta.url),
  CABEI: FileAttachment({"name":"../../assets/logos/cabei.png","mimeType":"image/png","path":"../../_file/assets/logos/cabei.63ef318d.png","lastModified":1798516390374,"size":68}, import.meta.url),
  CEB: FileAttachment({"name":"../../assets/logos/ceb.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/ceb.80f4838e.svg","lastModified":1798516390374,"size":81}, import.meta.url),
  FONPLATA: FileAttachment({"name":"../../assets/logos/fonplata.png","mimeType":"image/png","path":"../../_file/assets/logos/fonplata.1b15d041.png","lastModified":1798516386868,"size":27973}, import.meta.url),
  NIB: FileAttachment({"name":"../../assets/logos/nib.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/nib.63d94e10.svg","lastModified":1798516386870,"size":738}, import.meta.url),
  BOAD: FileAttachment({"name":"../../assets/logos/boad.svg","mimeType":"image/svg+xml","path":"../../_file/assets/logos/boad.fdc55eb1.svg","lastModified":1798516386863,"size":18663}, import.meta.url)
};

const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const WIKIPEDIA = "https://en.wikipedia.org/wiki/File:";
const FREE = "Public domain (too simple for copyright); a trademark";
const FAIR_USE = "Copyrighted; used by English Wikipedia under fair use";

/** Where each logo file comes from, and on what terms. */
export const LOGO_CREDITS = [
  {code: "WB", institution: "World Bank", source: `${COMMONS}The_World_Bank_logo.svg`, terms: FREE},
  {code: "AfDB", institution: "African Development Bank", source: `${COMMONS}Logo_Afrikanische_Entwicklungsbank.svg`, terms: FREE},
  {code: "ADB", institution: "Asian Development Bank", source: `${COMMONS}ADB_logo_%26_wordmark.svg`, terms: FREE},
  {code: "IDB", institution: "Inter-American Development Bank", source: `${COMMONS}IDB_logo.svg`, terms: FREE},
  {code: "EBRD", institution: "European Bank for Reconstruction and Development", source: `${COMMONS}EBRD_logo.png`, terms: FREE},
  {code: "EIB", institution: "European Investment Bank", source: `${COMMONS}European_Investment_Bank_logo.svg`, terms: FREE},
  {code: "IsDB", institution: "Islamic Development Bank", source: `${WIKIPEDIA}Islamic_Development_Bank_logo.svg`, terms: FAIR_USE},
  {code: "CAF", institution: "CAF, Development Bank of Latin America and the Caribbean", source: `${COMMONS}Logotipo_CAF_-banco_de_desarrollo_de_AM%C3%A9rica_Latin-.png`, terms: "By www.caf.com, CC BY 3.0 (resized); a trademark", licence: "https://creativecommons.org/licenses/by/3.0/"},
  {code: "CDB", institution: "Caribbean Development Bank", source: `${WIKIPEDIA}Caribbean_Development_Bank_logo.svg`, terms: `${FAIR_USE} (its picture, resized)`},
  {code: "AIIB", institution: "Asian Infrastructure Investment Bank", source: `${COMMONS}AIIB_logo.svg`, terms: FREE},
  {code: "BADEA", institution: "Arab Bank for Economic Development in Africa", source: `${WIKIPEDIA}BADEA.svg`, terms: FAIR_USE},
  {code: "NDB", institution: "New Development Bank", source: `${WIKIPEDIA}New_development_bank.svg`, terms: FAIR_USE},
  {code: "CABEI", institution: "Central American Bank for Economic Integration", source: `${WIKIPEDIA}Central_American_Bank_for_Economic_Integration_2021_logo.png`, terms: `${FAIR_USE} (resized)`},
  {code: "CEB", institution: "Council of Europe Development Bank", source: `${WIKIPEDIA}Council_of_Europe_Development_Bank_logo.svg`, terms: FAIR_USE},
  {code: "FONPLATA", institution: "FONPLATA Development Bank", source: `${COMMONS}LOGOFONPLATA-V-Color.png`, terms: "By Mvigorocca, CC BY-SA 4.0 (trimmed and resized; this copy is under the same licence); a trademark", licence: "https://creativecommons.org/licenses/by-sa/4.0/"},
  {code: "NIB", institution: "Nordic Investment Bank", source: `${COMMONS}Nordic_Investment_Bank_logo.svg`, terms: `${FREE} (a viewBox added so it scales)`},
  {code: "BOAD", institution: "West African Development Bank (BOAD)", source: `${COMMONS}Logo-West-African-Development-Bank.svg`, terms: FREE}
];

/**
 * The logos' URLs, by institution code. `omit` lists codes to leave out: the
 * logos not yet cleared (meta.build.logos_withheld), whose banks the wheel
 * then leaves out.
 */
export async function logoUrls({omit = []} = {}) {
  const shown = Object.entries(FILES).filter(([code]) => !omit.includes(code));
  return Object.fromEntries(await Promise.all(shown.map(async ([code, file]) => [code, await file.url()])));
}
