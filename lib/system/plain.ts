// What the owner reads on the dashboard must read like something a person would say.
// The rules are written for the agents in quizOS, projects/bloomia/company/OPERATING-SYSTEM.md ("Write the
// way you would say it to him"); this file is the part a machine can check when an item
// is posted: length, and the marks of text written for a developer.

export const TITLE_MAX = 90
export const SUMMARY_MAX = 280

interface Mark {
  what: string
  pattern: RegExp
  instead: string
}

const MARKS: Mark[] = [
  {
    what: 'a file name',
    pattern: /[\w\-/[\]]+\.(?:tsx?|mjs|jsx?|json|md|css|sql|ya?ml)\b/i,
    instead: 'name the page or the thing ("the order page", "the cart emails") and keep the file for the body, under "Details"',
  },
  {
    what: 'an id or a commit',
    // 7 or 8 characters of hexadecimal holding both a digit and a letter: 0531e2a4, 072c08d
    pattern: /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,8}\b/,
    instead: 'say what it is ("the two cart-email fixes", "the one-tap first screen") and keep the id for the body',
  },
  { what: 'code', pattern: /`|\?\w+=|=>|\{\w*\}|\(\)/, instead: 'say what it does, in words' },
  { what: 'the word "revert"', pattern: /\brevert(?:ed|s|ing)?\b/i, instead: '"it can be undone in a minute"' },
  { what: 'the word "commit"', pattern: /\bcommit(?:s|ted)?\b(?! to)/i, instead: '"the change", or nothing' },
  { what: 'the word "repo"', pattern: /\brepo(?:sitory)?\b/i, instead: '"the site\'s code", or nothing' },
  { what: 'counting "strings"', pattern: /\b\d+ strings?\b/i, instead: '"2 lines of text"' },
  { what: 'the word "checkpoint"', pattern: /\bcheckpoints?\b/i, instead: 'the date, and what is decided on it' },
  { what: 'a developer\'s word (payload, endpoint, regex, JSON)', pattern: /\b(?:payload|endpoint|regex|json)\b/i, instead: 'what it means for a visitor or for the business' },
]

/**
 * What stops a title and a summary from being posted, each as a sentence for the agent
 * who wrote them. Empty when they pass.
 */
export function plainProblems(title: string, summary: string | null | undefined): string[] {
  const problems: string[] = []
  if (title.length > TITLE_MAX) {
    problems.push(`"title" is ${title.length} characters, over ${TITLE_MAX}: one plain sentence that says the thing itself, the rest goes in "summary" and "body"`)
  }
  if (summary && summary.length > SUMMARY_MAX) {
    problems.push(`"summary" is ${summary.length} characters, over ${SUMMARY_MAX}: two short sentences, why it matters to the owner then what you want or did; the rest goes in "body"`)
  }
  for (const [field, text] of [['title', title], ['summary', summary ?? '']] as const) {
    for (const mark of MARKS) {
      const found = text.match(mark.pattern)
      if (found) problems.push(`"${field}" holds ${mark.what} ("${found[0]}"): ${mark.instead}`)
    }
  }
  return problems
}
