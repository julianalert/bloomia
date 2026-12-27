// From quizOS's site kit (kit/site/lib/system/site-types.ts). Change it there, then `npm run kit -- sync`: this copy is replaced.
// What a site says about itself to the files of the shared kit. The site writes it once, in
// lib/system/site-config.ts (`export const SITE: SiteConfig = { … }`), and the kit's files read
// it instead of carrying a company's name, tables or rules themselves.
//
// No imports here, and none in site-config.ts beyond plain constants: host.ts is read by
// proxy.ts, so this must stay safe outside the server too.

export interface SiteConfig {
  /** The company's name, as it is written in an email: "PawCraft" */
  name: string
  /** The public site, without a trailing slash: "https://www.pawcraftplan.com" */
  url: string
  /** The public site's domain. A link on another site counts when it points here */
  domain: string
  /** Other domains that are ours (a mail domain, an old name): never a prospect, never written to */
  otherDomains?: string[]

  /** The site's own dashboard for the agents */
  system: {
    /** Its public address, used in the links the agents send: "https://system.pawcraftplan.com" */
    url: string
    /** Its session cookie */
    cookie: string
  }

  /** What the tokens are derived with. `agent` is `connector.tokenLabel` in quizOS's project.json: keep the two the same */
  tokens: {
    agent: string
    /** Only where the site runs the Google Ads bridge script */
    bridge?: string
  }

  /** The tables of this site's database, as it names them */
  tables: {
    /** The agents' items: `connector.itemsTable` in quizOS's project.json */
    items: string
    linkProspects: string
    linkMessages: string
    linkWins: string
    linkSuppressions: string
  }

  /** What to tell whoever finds a table missing: a full sentence, "run … in the Supabase SQL editor." */
  setup: {
    items: string
    links: string
  }

  /** The look of the meeting email */
  mail: {
    /** The brand colour, as a hex */
    brand: string
    /** The font stack of the text */
    font: string
    /** The font stack of code */
    mono: string
    /** The address the minutes are sent from (the one verified with the email service) */
    from: () => string
  }

  /** The Link Builder's mailbox */
  outreach: {
    /** How outreach signs when OUTREACH_FROM_NAME is not set: "Julian from PawCraft" */
    fromName: string
    /** The line under the signature when OUTREACH_POSTAL is not set: the company's postal address */
    postal: string
  }

  /** The Short Form Producer's desk, where the company has one (lib/system/shorts.ts, and the clip engine in social/) */
  shorts?: {
    /** The brand's Instagram account, without the @: `connector.shorts.instagram` in quizOS's project.json. Left out until the account exists */
    instagram?: string
  }

  /** The Link Builder's rules that are this company's own */
  links: {
    /** Lanes this company names differently: { listicle: 'Lists and affiliates' } */
    laneLabels?: Partial<Record<'directory' | 'resource' | 'broken' | 'listicle' | 'journalist' | 'skyscraper' | 'guest' | 'data' | 'mention', string>>
    /** A made-up site of the trade, for an error message: "exampleshelter.org" */
    exampleDomain: string
    /** Last lines that would sign the email twice, lower case: ['julian', 'the pawcraft team', 'pawcraft'] */
    signOffs: string[]
    /** What an outreach email of this company may never hold: [pattern, "what it is: why"] */
    lint: [RegExp, string][]
    /** How the company's name is found on a page that mentions it without a link */
    mention: RegExp
    /** The sample the owner receives when he tests the mailbox */
    test: {
      subject: string
      /** The two paragraphs after the first: the pitch (with the page offered) and the close */
      body: string
    }
  }
}
