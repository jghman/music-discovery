/* Corrections by listeners. A correction describes one song: which values are wrong, and where they should be. It contains no name, no address and no number that identifies the listener.
   Nothing changes in the catalogue by itself: the owner reads the corrections with tools/feedback.py and accepts them or not.
   form: the address of a Google Form that ends in /formResponse, and field: the name of its only question, for example entry.123456. Without them, the correction opens as a prepared text on GitHub. */
const FEEDBACK = { form: 'https://docs.google.com/forms/d/e/1FAIpQLScRkGm9S-tbIBl4MZm_ZBw0HwuJS25pCeeQ_h8h6B9fNBwJng/formResponse', field: 'entry.1144634734', issues: 'https://github.com/jghman/music-discovery/issues/new' };
function makeFeedback(TO, { ask = (...a) => fetch(...a), open = u => window.open(u, '_blank', 'noopener') } = {}) {
  const direct = !!(TO.form && TO.field), done = new Set();
  const text = r => JSON.stringify(r);
  async function send(r) { // true when it left the browser. Google does not tell the page more than this
    if (direct) { try { await ask(TO.form, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [TO.field]: text(r) }) }); } catch { return false; } }
    else open(`${TO.issues}?${new URLSearchParams({ title: `Correction: ${r.song}`.slice(0, 120), body: '```json\n' + text(r) + '\n```' })}`);
    done.add(r.id); return true;
  }
  return { direct, send, sent: id => done.has(id) };
}
if (typeof module !== 'undefined') module.exports = { makeFeedback };
