// Spam screen for website lead forms.
//
// Two checks, both cheap and silent:
//   1. Junk identity: bot-generated names ("TsLpbogNshCHSiXegzbQtt") and
//      Gmail "dot trick" addresses ("h.e.i.d.e.n.t.u.b@gmail.com").
//   2. Timing: real people do not submit a form within 3 seconds of the page
//      loading. Browsers send `form_elapsed_ms` (performance.now() at submit).
//
// A blocked submission is answered with a normal success response so bots get
// no signal to adapt to. It is logged (name + email) so a real person caught
// by mistake can still be found in the Vercel runtime logs ("[spam-check]").
//
// A missing timing field is allowed by default: no-JS browsers and any caller
// not yet sending the field must never lose a real lead. Set
// REQUIRE_FORM_TIMING=true once the logs show real traffic always sends it.

const MIN_ELAPSED_MS = 3000;

// Count lowercase→uppercase flips inside a word: "McDonald" = 1,
// "TsLpbogNshCHSiXegzbQtt" = 5.
function caseFlips(word) {
  let flips = 0;
  for (let i = 1; i < word.length; i += 1) {
    const prev = word[i - 1];
    const cur = word[i];
    if (prev >= "a" && prev <= "z" && cur >= "A" && cur <= "Z") flips += 1;
  }
  return flips;
}

function isJunkName(...parts) {
  const words = parts
    .map((p) => String(p ?? "").trim())
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);
  return words.some((w) => /^[A-Za-z]{10,}$/.test(w) && caseFlips(w) >= 3);
}

function isGmailDotTrick(email) {
  const match = /^([^@]+)@(gmail|googlemail)\.com$/i.exec(String(email ?? "").trim());
  if (!match) return false;
  const segments = match[1].split(".");
  const dots = segments.length - 1;
  const singles = segments.filter((s) => s.length === 1).length;
  return dots >= 4 || (dots >= 3 && singles >= 2);
}

// Returns { blocked: boolean, reason: string|null }.
// opts.allowMissingTiming: true for paths where no-JS humans can arrive.
function checkSpam(body, opts = {}) {
  const b = body || {};
  const name = [
    b.first_name ?? b["first-name"] ?? b.fname ?? "",
    b.last_name ?? b["last-name"] ?? b.lname ?? "",
    b.name ?? b.full_name ?? "",
  ];
  if (isJunkName(...name)) return { blocked: true, reason: "junk_name" };
  if (isGmailDotTrick(b.email)) return { blocked: true, reason: "gmail_dot_trick" };

  const raw = b.form_elapsed_ms;
  const hasTiming = raw !== undefined && raw !== null && String(raw).trim() !== "";
  if (hasTiming) {
    const elapsed = Number(raw);
    if (!Number.isFinite(elapsed) || elapsed < MIN_ELAPSED_MS) {
      return { blocked: true, reason: "too_fast" };
    }
  } else if (process.env.REQUIRE_FORM_TIMING === "true" && !opts.allowMissingTiming) {
    return { blocked: true, reason: "missing_timing" };
  } else if (!opts.allowMissingTiming) {
    // Tracks callers that still need the field before REQUIRE_FORM_TIMING.
    console.warn("[spam-check] submission without form_elapsed_ms", { form: b["form-name"] ?? b.form_name ?? "unknown" });
  }
  return { blocked: false, reason: null };
}

function logBlocked(reason, body, path) {
  const b = body || {};
  console.warn("[spam-check] blocked", {
    reason,
    path,
    form: b["form-name"] ?? b.form_name ?? "unknown",
    name: [b.first_name ?? b.fname ?? b.name ?? "", b.last_name ?? b.lname ?? ""].join(" ").trim().slice(0, 120),
    email: String(b.email ?? "").slice(0, 254),
  });
}

module.exports = { checkSpam, logBlocked, isJunkName, isGmailDotTrick, MIN_ELAPSED_MS };
