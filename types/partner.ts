// "A page for your partner": written passages, assembled from her answers (no AI at
// purchase time). Content lives in lib/partnerContent.ts; lib/renderPartnerPage.ts lays it out.

export interface PartnerSymptomBlock {
  /** Named as a partner would see it, e.g. "She snaps, then feels terrible about it" */
  heading: string;
  /** What is going on, in two or three plain sentences. Says "can" and "often", never diagnoses. */
  whatIsHappening: string;
  /** Two or three things that help */
  helps: string[];
  /** One or two things to avoid saying or doing, each with the reason in a few words */
  avoid: string[];
}

export interface PartnerContent {
  /** Opening paragraphs. "{name}" is replaced by her first name. */
  opening: string[];
  /** One block per symptom key from lib/quiz.ts SYMPTOMS (all 14) */
  symptoms: Record<string, PartnerSymptomBlock>;
  /** "What this is not": three or four short statements (not about you, not a choice, not forever…) */
  notThis: string[];
  /** Five or six things that help whatever her symptoms are */
  alwaysHelps: string[];
  /** A short section on how to start the conversation: two paragraphs */
  talking: string[];
  /** When to encourage her to see a doctor, and what is urgent. Two or three sentences. */
  whenToGetHelp: string;
  /** Closing paragraph */
  closing: string;
}
