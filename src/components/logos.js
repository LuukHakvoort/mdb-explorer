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

import {FileAttachment} from "npm:@observablehq/stdlib";

const FILES = {
  WB: FileAttachment("../assets/logos/wb.svg"),
  AfDB: FileAttachment("../assets/logos/afdb.svg"),
  ADB: FileAttachment("../assets/logos/adb.svg"),
  IDB: FileAttachment("../assets/logos/idb.svg"),
  EBRD: FileAttachment("../assets/logos/ebrd.png"),
  EIB: FileAttachment("../assets/logos/eib.svg"),
  IsDB: FileAttachment("../assets/logos/isdb.svg"),
  CAF: FileAttachment("../assets/logos/caf.png"),
  CDB: FileAttachment("../assets/logos/cdb.png"),
  AIIB: FileAttachment("../assets/logos/aiib.svg"),
  BADEA: FileAttachment("../assets/logos/badea.svg"),
  NDB: FileAttachment("../assets/logos/ndb.svg"),
  CABEI: FileAttachment("../assets/logos/cabei.png"),
  CEB: FileAttachment("../assets/logos/ceb.svg"),
  FONPLATA: FileAttachment("../assets/logos/fonplata.png"),
  NIB: FileAttachment("../assets/logos/nib.svg"),
  BOAD: FileAttachment("../assets/logos/boad.svg")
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
