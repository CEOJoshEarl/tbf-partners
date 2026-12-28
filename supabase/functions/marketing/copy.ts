// Every affiliate and recruit message, in one place. Plain, short, one action each.
// No income promises: earnings are always shown as examples tied to what funds.

export type Ctx = {
  first: string; code: string; rate: number; hvRate: number; feePct: number; override: number;
  confirmed: boolean; sms: boolean;
  rank: number; total: number; points: number; gap: number; aheadName: string; aheadRank: number; fundedThisMonth: number;
  month: string; lastMonth: string; daysLeft: number;
  top: { rank: number; name: string; points: number }[]; lastRank: number; lastPoints: number; winner: string;
  prizeText: string; prizeLive: boolean; prizeMin: number; affCount: number;
  company: string; amount: number; high: boolean;
  profession: string; fulfillment: boolean;
};
import { playFor } from "./playbook.ts";
export type Msg = { channel: "email" | "sms"; subject?: string; body: string };

export const PORTAL = "https://portal.thebusinessfunders.com/";
export const LINKS = {
  portal: PORTAL,
  lead: PORTAL + "#deals",
  leaderboard: PORTAL + "#leaderboard",
  resources: PORTAL + "#resources",
  website: PORTAL + "#website",
  activate: PORTAL + "client.html#setup",
  info: "https://thebusinessfunders.com/partnerships",
  signup: PORTAL + "site.html?page=partner",
  account: PORTAL + "#account",
  collateral: PORTAL + "#collateral",
  social: PORTAL + "#social",
  emails: PORTAL + "#emails",
  qualifier: PORTAL + "#qualifier",
  training: PORTAL + "#training",
  deals: PORTAL + "#deals",
  credit: PORTAL + "#credit",
  watch: PORTAL + "watch.html",
};
// Every partner email comes from this address (the code email, the welcome package and all marketing).
export const PARTNER_EMAIL = "partnership@thebusinessfunders.com";
export const refLink = (code: string) => PORTAL + "site.html?page=biz&ref=" + encodeURIComponent(code);
export const inviteLink = (code: string) => PORTAL + "site.html?page=partner&ref=" + encodeURIComponent(code);

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const earn = (c: Ctx, funded: number, rate = c.rate) => money(funded * c.feePct / 100 * rate / 100);
/* Payouts run 30% to 50% of our fee: 50% once a partner funds 10 or more clients in a month. */
const range = (c: { rate: number; hvRate: number; high?: boolean }) => c.high ? `${c.hvRate}%` : `${c.rate}% to ${c.hvRate}%`;
const hi = (c: Ctx) => (c.first ? "Hi " + esc(c.first) + "," : "Hi,");
const P = (s: string) => `<p style="margin:0 0 16px">${s}</p>`;
const UL = (items: string[]) => `<ul style="margin:0 0 16px;padding-left:22px">${items.map((i) => `<li style="margin:0 0 6px">${i}</li>`).join("")}</ul>`;
const BTN = (label: string, url: string) => `<p style="margin:8px 0 22px"><a href="${esc(url)}" style="display:inline-block;background:#2563EB;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">${esc(label)}</a></p>`;
const A = (label: string, url: string) => `<a href="${esc(url)}" style="color:#2563EB">${esc(label)}</a>`;
// Signed by Josh, with his photo, so people who know "CEO Josh Earl" recognise who it's from.
const IMG = "https://portal.thebusinessfunders.com/img/";
const VID = (url: string, img: string, alt: string) => `<p style="margin:0 0 18px"><a href="${esc(url)}"><img src="https://portal.thebusinessfunders.com/video/${img}" width="560" alt="${esc(alt)}" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:10px"></a></p>`;
const SOCIAL: [string, string][] = [["Instagram", "https://www.instagram.com/ceojoshearl/"], ["Facebook", "https://www.facebook.com/CEOJoshEarl/"], ["YouTube", "https://www.youtube.com/@ceojoshearl?sub_confirmation=1"]];
const SIGN = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;border-collapse:collapse"><tr>`
  + `<td style="padding:0 14px 0 0;vertical-align:top"><img src="${IMG}josh-headshot-2.png" width="72" height="72" alt="Josh Earl" style="display:block;width:72px;height:72px;border-radius:50%;border:0"></td>`
  + `<td style="vertical-align:top;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.45;color:#1f2937">`
  + `<b style="font-size:16px;color:#0B1F4B">Josh Earl</b><br>CEO, The Business Funders<br>`
  + `<a href="tel:+18889944548" style="color:#1f2937;text-decoration:none">1-888-994-4548</a> · <a href="mailto:partnership@thebusinessfunders.com" style="color:#2563EB">partnership@thebusinessfunders.com</a><br>`
  + SOCIAL.map(([n, u]) => `<a href="${u}" style="color:#2563EB;text-decoration:none;font-weight:bold">${n}</a>`).join(` <span style="color:#9ca3af">·</span> `)
  + `</td></tr></table>`;
const HEADER = `<p style="margin:0 0 22px"><img src="${IMG}tbf-logo-email.png" width="180" alt="The Business Funders" style="display:block;width:180px;height:auto;border:0"></p>`;
const EXAMPLE_NOTE = `<p style="margin:0 0 16px;font-size:13px;color:#6b7280">Examples only. What you earn depends on what actually funds and the fee we collect.</p>`;

export function wrap(inner: string, reason: string) {
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#1f2937;max-width:560px">${HEADER}${inner}${SIGN}`
    + `<p style="margin:24px 0 0;padding-top:14px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280">The Business Funders · 1870 The Exchange SE, Atlanta, GA 30339<br>${esc(reason)} To stop these emails, reply "unsubscribe".</p></div>`;
}
const AFF_REASON = "You're getting this because you're a partner in The Business Funders partner program.";
const activateLine = (c: Ctx) => (c.confirmed ? "" : P(`<b>First, finish setting up your login</b> so you can track your clients: ${A("set your password here", LINKS.activate)} (we'll email you a 6-digit code).`));
const prizeLine = (c: Ctx) => c.prizeLive
  ? P(`This month's prize for the #1 partner: <b>${esc(c.prizeText)}</b>.`)
  : P(`A monthly prize for the top partner unlocks once ${c.prizeMin} partners are in the program (${c.affCount} so far). Know someone who should be a partner? Here's your invite link: ${A(inviteLink(c.code), inviteLink(c.code))}`);
const stop = " Reply STOP to opt out.";

/* ---------------- Affiliates ---------------- */
export const AFF: Record<string, { label: string; when: string; make: (c: Ctx) => Msg }> = {
  "activate-1": { label: "Finish activating your login", when: "Signed up but never set a password (once)", make: (c) => ({ channel: "email", subject: "Finish setting up your partner login",
    body: wrap(P(hi(c)) + P("You signed up for our partner program, but your login isn't finished yet. It takes a minute: enter your email, we send you a 6-digit code, and you choose a password.")
      + BTN("Finish setting up my login", LINKS.activate)
      + P(`Your partner code is <b>${esc(c.code)}</b>. Your referral link already works, even before you log in: ${A(refLink(c.code), refLink(c.code))}`), AFF_REASON) }) },
  "activate-2": { label: "Activation reminder", when: "4+ days after the first reminder, still not activated", make: (c) => c.sms
    ? { channel: "sms", body: `Hi ${c.first}, it's the Affiliate Partnership Team at The Business Funders. Your partner login isn't set up yet. Finish it here (takes 1 minute): ${LINKS.activate}${stop}` }
    : { channel: "email", subject: "Your partner portal is waiting", body: wrap(P(hi(c)) + P("Quick reminder: your partner login still isn't set up. Once it is, you can see every client you send us, from first call to funded, and what you've earned.") + BTN("Set my password", LINKS.activate), AFF_REASON) } },

  // The day they sign up: welcome them, and make sure the partner emails reach their main inbox. Plain characters only, so it stays a normal-length text.
  "welcome-sms": { label: "Sign-up day text: welcome, and find and save our email", when: "The day they sign up, texts only with consent (9am to 9pm their time)", make: (c) => ({ channel: "sms",
    body: `Hi${c.first ? " " + c.first : ""}, it's the Affiliate Partnership Team at The Business Funders. Welcome to the partner program, and congrats on joining! `
      + `We just emailed your welcome package from ${PARTNER_EMAIL}. Don't see it? Check Spam, Junk and Promotions, move it to your inbox, and save that address as a contact so you never miss a client update, payout or training.`
      + (c.confirmed ? ` Your portal: ${PORTAL}` : ` Then finish setting up your login (1 minute): ${LINKS.activate}`) + stop }) },

  "onb-1": { label: "Day 1: your first referral", when: "Day 1 after sign-up, until their first referral", make: (c) => ({ channel: "email", subject: "Your first referral takes 2 minutes",
    body: wrap(P(hi(c)) + P("Welcome to the partner program. The partners who get paid are the ones who send their first client in the first week, so here's the fastest way to do it:")
      + UL(["Think of <b>one</b> business owner who has mentioned cash flow, growth, new equipment, or a bank saying no.",
        `Send them your link: ${A(refLink(c.code), refLink(c.code))}`,
        "Or add them yourself in your portal with <b>Add a lead</b>. We call them, find the funding, and keep you updated."])
      + activateLine(c) + BTN("Add my first lead", LINKS.lead)
      + P(`You earn <b>${range(c)} of our fee</b> on every client you refer who gets funded${c.high ? "" : ` (${c.hvRate}% once you fund 10 or more clients in a month)`}. You never have to sell or explain the products. That's our job.`), AFF_REASON) }) },
  "onb-2": { label: "Day 2 text: your link", when: "Day 2, texts only with consent", make: (c) => ({ channel: "sms",
    body: `Hi ${c.first}, it's the Affiliate Partnership Team at The Business Funders. Your partner link is ready: ${refLink(c.code)} Send it to one business owner who needs capital. We handle the rest, and you get paid when they fund.${stop}` }) },
  "onb-3": { label: "Day 3: who to send us", when: "Day 3", make: (c) => ({ channel: "email", subject: "You already know who to send us",
    body: wrap(P(hi(c)) + P("You don't need a list of strangers. Your best referrals are people you already know. Look for a business owner who:")
      + UL(["is hiring, expanding, or opening a second location", "just landed a big contract or order they need to fund", "needs a truck, machine, or new equipment",
        "has slow months and fast months (restaurants, construction, trucking, medical, retail)", "got turned down by their bank", "is running the business on personal credit cards"])
      + P("You don't have to pitch anything. Just ask: <i>\"Would more working capital help right now?\"</i> If the answer is yes, send them your link or add them in your portal.")
      + BTN("Add a lead", LINKS.lead) + P(`Your link: ${A(refLink(c.code), refLink(c.code))}`), AFF_REASON) }) },
  "onb-4": { label: "Day 5: what one referral can pay", when: "Day 5", make: (c) => ({ channel: "email", subject: "What one referral can pay you",
    body: wrap(P(hi(c)) + P(`Here's the math. When a client you refer gets funded, we collect a fee (usually ${c.feePct}% of what funds), and you earn <b>${range(c)} of that fee</b>.`)
      + (c.high ? UL([`Client funded for $50,000: you earn about <b>${earn(c, 50000)}</b>`, `Client funded for $150,000: you earn about <b>${earn(c, 150000)}</b>`, `Client funded for $300,000: you earn about <b>${earn(c, 300000)}</b>`])
        : UL([50000, 150000, 300000].map((n) => `Client funded for ${money(n)}: about <b>${earn(c, n)}</b> at ${c.rate}%, or <b>${earn(c, n, c.hvRate)}</b> at ${c.hvRate}%`)))
      + P(`${c.fulfillment ? "As a fulfillment partner you earn a flat 50%." : c.high ? "You're on the high volume rate." : `You start at ${c.rate}%. Partners who fund 10 or more clients in a month move up to <b>${c.hvRate}%</b>.`} And when a partner you invite gets a client funded, you earn an override of ${c.override}% of our fee too.`)
      + EXAMPLE_NOTE + P("Every client you send shows up in your portal with an estimate as soon as they accept an offer.") + BTN("Send a client", LINKS.lead), AFF_REASON) }) },
  "onb-5": { label: "Day 7 text: who's the last owner who said money was tight?", when: "Day 7, texts only with consent", make: (c) => ({ channel: "sms",
    body: `${c.first}, quick one: who's the last business owner who told you money was tight? Send them ${refLink(c.code)} and we'll take it from there. - The Business Funders Affiliate Partnership Team${stop}` }) },
  "onb-6": { label: "Day 8: what happens after you refer", when: "Day 8", make: (c) => ({ channel: "email", subject: "What happens after you send us someone",
    body: wrap(P(hi(c)) + P("Partners tell us the hardest part is worrying about how their client will be treated. Here's exactly what happens:")
      + UL(["We contact your client within one business day.", "We review their business and find the funding that fits. They're never pushed into an offer.",
        "You see every step in your portal: packaging, underwriting, offers, funded.", "If we need something (like bank statements), we ask you in the portal so you can nudge them.",
        "When they fund and we collect our fee, your commission is final and paid within 10 business days."])
      + P("Your name stays on the client the whole way. If they come back for more funding later, you're still their partner.") + BTN("Add a lead", LINKS.lead), AFF_REASON) }) },
  "onb-7": { label: "Day 11: your tools", when: "Day 11", make: (c) => ({ channel: "email", subject: "Your flyers, emails and website are ready",
    body: wrap(P(hi(c)) + P("Everything you need to share the program is already in your portal, with your partner code built in:")
      + UL([`<b>Your own website</b> with your logo and phone number: ${A("set it up", LINKS.website)}`, "<b>Flyers</b> in English and Spanish, ready to print or text",
        "<b>Ready-to-send emails and social posts</b> you can copy and paste", "<b>A product guide</b> and a <b>deal qualifier</b> so you know who's a fit"])
      + P("Pick one thing this week. Posting one flyer on social media or sending one email to your list is enough to get your first client.") + BTN("Open my resources", LINKS.resources), AFF_REASON) }) },
  "onb-8": { label: "Day 14: the leaderboard", when: "Day 14", make: (c) => ({ channel: "email", subject: "You're 1 referral away from the leaderboard",
    body: wrap(P(hi(c)) + P(`Every month, partners compete on the leaderboard. Right now ${c.total} partner${c.total === 1 ? " is" : "s are"} on it for ${esc(c.month)}, and you're at 0 points.`)
      + UL(["1 point for every client you send", "5 points for every client who gets funded", "1 bonus point for every $10,000 funded", "3 points for every partner you recruit, once their first client comes in"])
      + P("One referral today puts you on the board. The board resets on the 1st, so everyone starts even.") + prizeLine(c) + BTN("See the leaderboard", LINKS.leaderboard), AFF_REASON) }) },
  "onb-9": { label: "Day 15 text: get on the board", when: "Day 15, texts only with consent", make: (c) => ({ channel: "sms",
    body: `${c.first}, you're 1 referral away from this month's partner leaderboard. Add a lead in 2 minutes: ${LINKS.lead} - The Business Funders Affiliate Partnership Team${stop}` }) },

  "first-referral": { label: "Milestone: first referral received", when: "Within 3 days of their first referral", make: (c) => ({ channel: "email", subject: "We got your first referral",
    body: wrap(P(hi(c)) + P(`We received your first referral${c.company ? ", <b>" + esc(c.company) + "</b>" : ""}. Nice work. Here's what happens next:`)
      + UL(["We reach out to them within one business day.", "You can follow every step in My Deals.", `You just earned your first point on the ${esc(c.month)} leaderboard${c.rank ? " (you're #" + c.rank + " right now)" : ""}.`])
      + P("The best time to send a second client is while the first one is moving. Who else do you know like them?") + BTN("Add another lead", LINKS.lead), AFF_REASON) }) },
  "first-funded": { label: "Milestone: first client funded", when: "Within 7 days of their first funded client", make: (c) => ({ channel: "email", subject: "Your client just got funded",
    body: wrap(P(hi(c)) + P(`Great news: ${c.company ? "<b>" + esc(c.company) + "</b>" : "your client"} was approved for funding. Your estimated commission is in your portal now. It becomes final when we collect our fee, and we pay within 10 business days after that.`)
      + P("That's 5 points on the leaderboard too, plus a bonus point for every $10,000 funded.")
      + P("Here's the thing about funded clients: they know other business owners just like them. A simple \"who else do you know who could use this?\" is the easiest referral you'll ever get.")
      + BTN("See my commission", LINKS.lead), AFF_REASON) }) },
  "first-funded-sms": { label: "Milestone text: first client funded", when: "The next run after the funded email, texts only with consent", make: (c) => ({ channel: "sms",
    body: `${c.first}, it's the Affiliate Partnership Team at The Business Funders. Great news: your client just got funded. Your commission estimate is in your portal: ${LINKS.lead}${stop}` }) },
  "payout": { label: "Milestone: commission paid", when: "Within 14 days of the team marking a payout paid", make: (c) => ({ channel: "email", subject: `Your ${money(c.amount)} commission is on its way`,
    body: wrap(P(hi(c)) + P(`We just paid your commission of <b>${money(c.amount)}</b>${c.company ? " for " + esc(c.company) : ""}. Thank you for trusting us with your client.`)
      + P(`Want this to happen more often? Two ways: send another client, or invite a partner. You earn ${c.override}% of our fee on every client your partners get funded, on top of your own.`)
      + BTN("Send another client", LINKS.lead) + P(`Your invite link for new partners: ${A(inviteLink(c.code), inviteLink(c.code))}`), AFF_REASON) }) },

  "month": { label: "Monthly: final standings", when: "1st to 4th of each month", make: (c) => ({ channel: "email", subject: c.lastPoints > 0 ? `${c.lastMonth} results: you finished #${c.lastRank}` : `${c.lastMonth} results, and a fresh start`,
    body: wrap(P(hi(c)) + P(`Here's how ${esc(c.lastMonth)} finished on the partner leaderboard:`)
      + UL(c.top.length ? c.top.map((t) => `#${t.rank} ${esc(t.name)}: ${t.points} point${t.points === 1 ? "" : "s"}`) : ["No points scored. The board is wide open."])
      + (c.winner ? P(`Congratulations to <b>${esc(c.winner)}</b>${c.prizeLive ? ", who wins this month's prize" : ""}.`) : "")
      + P(c.lastPoints > 0 ? `You finished <b>#${c.lastRank}</b> with ${c.lastPoints} point${c.lastPoints === 1 ? "" : "s"}.` : "You didn't score points last month, and that's fine. Everyone is back at zero today.")
      + P(`${esc(c.month)} has started and the board is reset. One client sent puts you on it.`) + prizeLine(c) + BTN("See the leaderboard", LINKS.leaderboard), AFF_REASON) }) },
  "mid": { label: "Mid-month: your standing", when: "15th to 18th of each month", make: (c) => ({ channel: "email", subject: c.points > 0 ? `Halfway through ${c.month}: you're #${c.rank}` : `Halfway through ${c.month}: there's still time`,
    body: wrap(P(hi(c)) + P(`We're halfway through ${esc(c.month)}, with ${c.daysLeft} days left.`)
      + P(c.points > 0 ? (c.rank === 1 ? `You're in <b>first place</b> with ${c.points} points. Keep sending clients to hold it.` : `You're <b>#${c.rank}</b> with ${c.points} point${c.points === 1 ? "" : "s"}, ${c.gap} point${c.gap === 1 ? "" : "s"} from passing ${esc(c.aheadName)} for #${c.aheadRank}. One client sent is 1 point; one funded is 5 or more.`)
        : `You're at 0 points so far. One client sent this week puts you on the board ahead of everyone who hasn't sent one.`)
      + (c.high ? "" : P(`High volume rate check: ${c.fundedThisMonth} of 10 clients funded this month. Partners who reach 10 earn ${c.hvRate}% of our fee.`))
      + prizeLine(c) + BTN("Add a lead", LINKS.lead), AFF_REASON) }) },

  "profile-ask": { label: "Tell us what you do", when: "Once, if they haven't picked their line of work (after the first days of onboarding)", make: (c) => ({ channel: "email", subject: "Quick question: what do you do?",
    body: wrap(P(hi(c)) + P("Quick question so we can help you more: what do you do for a living?")
      + P("Tax pros, accountants, credit repair companies, loan officers, brokers, realtors, insurance agents, coaches and creators all find funding referrals in different places. Once we know your line of work, we'll send you a short playbook made for it: where your referrals are hiding, what to say, and how to help clients whose credit isn't ready yet.")
      + BTN("Add my line of work (30 seconds)", LINKS.account) + P("It's on your Account page in the portal, under <b>What do you do?</b>"), AFF_REASON) }) },
  "pro-1": { label: "Playbook 1: where your referrals are", when: "Day 18+ once we know their line of work (one playbook per profession)", make: (c) => { const p = playFor(c.profession); return { channel: "email", subject: `For ${p.who}: where your funding referrals are hiding`,
    body: wrap(P(hi(c)) + P(`You told us you're in this line of work: <b>${esc(p.label)}</b>. So here's a short playbook made for ${esc(p.who)}. Watch for these moments with ${esc(p.clients)}:`)
      + UL(p.moments.map(esc))
      + P(`<b>What to say:</b> ${esc(p.say)}`) + P(esc(p.tip))
      + P("<b>Quick fit check.</b> Start with our no-doc programs. Some of our most popular programs, like credit card stacking, are based on the owner's personal credit (700+), so there are no bank statements or tax returns to send, and even a brand-new business can qualify.")
      + P("Our programs based on business revenue look for 6+ months in business, $10,000+ in monthly deposits and 6 months of bank statements, with credit from about 500. Not sure which fits? Send them anyway. Sorting that out is our job.")
      + BTN("Add a lead", LINKS.lead), AFF_REASON) }; } },
  "pro-2": { label: "Playbook 2: when credit is the problem", when: "7 days after playbook 1", make: (c) => { const p = playFor(c.profession); const cr = c.profession === "credit-repair";
    return { channel: "email", subject: cr ? "Turn your credit clients into funded clients" : `For ${p.who}: when a client's credit isn't ready`,
    body: wrap(P(hi(c)) + P(cr ? "Your clients come to you to fix their credit. Many of them own a business or want to start one, and better credit is exactly what opens the door to funding." : "Here's a referral most partners miss.")
      + P(p.credit)
      + (cr ? (c.fulfillment ? P("You're already set up as a fulfillment partner. Open <b>Credit Clients</b> in your portal to submit a client or send a graduate to funding.") : P("Want to hear how fulfillment works? Just reply to this email."))
        : P("A client you help get ready today is a funded client later, and your name stays on them the whole way."))
      + P(`Every funded client pays you ${range(c)} of our fee${cr && !c.fulfillment ? " (a flat 50% as a fulfillment partner)" : ""}.`)
      + BTN(cr && c.fulfillment ? "Open Credit Clients" : "Add a lead", cr && c.fulfillment ? PORTAL + "#credit" : LINKS.lead), AFF_REASON) }; } },
  "pro-3": { label: "Playbook 3: a weekly habit that brings referrals", when: "7 days after playbook 2", make: (c) => { const p = playFor(c.profession); return { channel: "email", subject: `For ${p.who}: one habit that brings in referrals`,
    body: wrap(P(hi(c)) + P(`The ${esc(p.who)} who earn the most from our program don't sell. They make it easy for their clients to ask. Pick one of these this week:`)
      + UL(p.share.map(esc))
      + P(`Your link: ${A(refLink(c.code), refLink(c.code))}`)
      + P(`You also have your own co-branded website, flyers in English and Spanish, and ready-made emails and posts in your portal. And you earn ${range(c)} of our fee on every client who funds, plus points on the monthly leaderboard.`)
      + BTN("Open my resources", LINKS.resources), AFF_REASON) }; } },

  "wb30": { label: "Win-back: 30 days quiet", when: "30 days after their last referral (or sign-up)", make: (c) => ({ channel: "email", subject: "Still with us?",
    body: wrap(P(hi(c)) + P("It's been about a month since we've heard from you, so I wanted to check in. Is anything getting in the way? Not sure who to send, not sure how to bring it up, or just busy?")
      + P("Reply to this email and tell us. A real person reads it, and we'll help you find your next client.")
      + P(`Your link still works: ${A(refLink(c.code), refLink(c.code))}`), AFF_REASON) }) },
  "wb45": { label: "Win-back: 45 days quiet", when: "45 days quiet (text with consent, otherwise email)", make: (c) => c.sms
    ? { channel: "sms", body: `Hi ${c.first}, it's the Affiliate Partnership Team at The Business Funders. Anyone in your network need capital this month? Your partner link still works: ${refLink(c.code)}${stop}` }
    : { channel: "email", subject: "One question for you", body: wrap(P(hi(c)) + P("Who's one business owner you've talked to this month? If they've mentioned growth, hiring, equipment, or a slow season, they're worth a referral.") + BTN("Add them as a lead", LINKS.lead), AFF_REASON) } },
  "wb60": { label: "Win-back: 60 days quiet", when: "60 days quiet", make: (c) => ({ channel: "email", subject: "Should we keep your partner account active?",
    body: wrap(P(hi(c)) + P("We haven't seen a referral from you in a couple of months. No pressure, and your account isn't going anywhere: your link, your website, and any commissions you've earned stay yours.")
      + P("If now isn't the right time, just reply <b>\"later\"</b> and we'll check back in a few months. If you're ready, here's the fastest way back in:")
      + BTN("Send a client", LINKS.lead) + P(`Or share your link: ${A(refLink(c.code), refLink(c.code))}`), AFF_REASON) }) },

  /* ---- Tools and trainings: one a week after onboarding, in this order, once the team turns the series on ---- */
  "lib-1": { label: "Training: the 20-second way to bring up funding", when: "Weekly series, from day 21", make: (c) => ({ channel: "email", subject: "The 20-second way to bring up funding",
    body: wrap(P(hi(c)) + P("Most partners don't need a pitch. They need one easy sentence they can say when a business owner mentions money. Here's one that works in person, by text or on a call:")
      + `<p style="margin:0 0 16px;padding:14px 16px;background:#F1F5F9;border-left:4px solid #2563EB;border-radius:6px">"Has a bank ever told you no, or made you wait? I work with a funding team that finds options banks don't, including programs with no tax returns. Want me to have them take a look? It's free to check."</p>`
      + P("If they say yes, you have two easy options:") + UL([`Send them your link and let them apply: ${A(refLink(c.code), refLink(c.code))}`, `Or add them yourself in the portal, and we'll reach out: ${A("send a client", LINKS.lead)}`])
      + P("Say it to one person this week. That's the whole assignment."), AFF_REASON) }) },
  "lib-2": { label: "Tool: flyers with your code built in", when: "Weekly series", make: (c) => ({ channel: "email", subject: "25 flyers with your name on them",
    body: wrap(P(hi(c)) + P("Your portal has 25 flyers, in English and Spanish, for every product and the industries we fund most. Each one already has your name, your phone number and a QR code that credits every client to you.")
      + UL(["<b>Print 10</b> and leave them at your front desk, your office or a business you visit.", "<b>Post one</b> on Facebook, Instagram or LinkedIn this week.", "<b>Text one</b> to a business owner who mentioned money, with a short note."])
      + P("You can download them one at a time, or all 25 in one file. Pick our brand, a co-branded version, or a plain white one with only your details.")
      + BTN("Get my flyers", LINKS.collateral), AFF_REASON) }) },
  "lib-3": { label: "Training: who's a great fit right now", when: "Weekly series", make: (c) => ({ channel: "email", subject: "Who to send us (and who to send anyway)",
    body: wrap(P(hi(c)) + P("You don't have to know which loan someone needs. That's our job. You only need to spot the owner who could use money. They usually sound like this:")
      + UL(["\"The bank said no\" or \"the bank is taking forever.\"", "\"I need inventory, equipment or another truck.\"", "\"Payroll is tight\" or \"we're slow this season.\"", "\"I want to open a second location.\"", "\"I just started and I don't have two years of tax returns yet.\""])
      + P("<b>Credit not great? Send them anyway.</b> If they're not ready for funding yet, we can start with credit repair, so they're ready later and still yours.")
      + P("Not sure? The deal qualifier in your portal asks a few questions and shows which products to talk through.") + BTN("Open the deal qualifier", LINKS.qualifier), AFF_REASON) }) },
  "lib-4": { label: "Tool: your website does the explaining", when: "Weekly series", make: (c) => ({ channel: "email", subject: "Let your website do the explaining",
    body: wrap(P(hi(c)) + P("You have your own partner website, with your name and phone number on it. It explains our programs, takes the application, and credits every client to you, even if you're asleep when they apply.")
      + P(`Here it is: ${A(refLink(c.code), refLink(c.code))}`)
      + UL(["Put it in your email signature.", "Add it to your Instagram, Facebook or LinkedIn bio.", "Text it to anyone who asks \"how does it work?\""])
      + P("Add your logo and photo so it looks like yours.") + BTN("Set up my website", LINKS.website), AFF_REASON) }) },
  "lib-5": { label: "Training: what happens after you send someone", when: "Weekly series", make: (c) => ({ channel: "email", subject: "What happens after you send us a client",
    body: wrap(P(hi(c)) + P("Partners send more people once they know what happens next, so here it is:")
      + `<ol style="margin:0 0 16px;padding-left:22px"><li style="margin:0 0 6px"><b>We reach out</b> and learn what they need the money for.</li><li style="margin:0 0 6px"><b>We review</b> their business and credit, and match them to the right programs.</li><li style="margin:0 0 6px"><b>We apply</b> for them and walk them through each offer.</li><li style="margin:0 0 6px"><b>They get funded</b>, and you get paid ${range(c)} of our fee.</li></ol>`
      + P("You can watch every step in <b>My Deals</b>, from first call to funded, so you never have to wonder or chase anyone.") + EXAMPLE_NOTE
      + BTN("See My Deals", LINKS.deals), AFF_REASON) }) },
  "lib-6": { label: "Tool: posts and emails you can copy", when: "Weekly series", make: (c) => ({ channel: "email", subject: "Copy, paste, done",
    body: wrap(P(hi(c)) + P("No time to write? You don't have to. Your portal has ready-made social posts and emails with your link already in them.")
      + UL([`<b>Social posts:</b> pick one, copy it, post it. ${A("Open social posts", LINKS.social)}`, `<b>Email templates:</b> one for business owners, and one for people who might want to be partners too. ${A("Open email templates", LINKS.emails)}`])
      + P("A simple rhythm that works: one post a week, and one email a month to your list.") + BTN("Open my resources", LINKS.resources), AFF_REASON) }) },
  "lib-7": { label: "Training: following up without being pushy", when: "Weekly series", make: (c) => ({ channel: "email", subject: "How to follow up without being pushy",
    body: wrap(P(hi(c)) + P("Most clients don't say yes the first time. They say \"maybe later.\" A friendly follow-up a week or two later is often what gets them in. Three lines you can use:")
      + UL(["\"Hey, still thinking about that funding? Happy to have my team take a quick look, no pressure.\"", "\"Saw this and thought of you: [your link]. It only takes a few minutes to see what you qualify for.\"", "\"Busy season coming up? Now's a good time to line up money before you need it.\""])
      + P(`Your link for that second line: ${A(refLink(c.code), refLink(c.code))}`) + P("Once they're in, we do the follow-up from there."), AFF_REASON) }) },
  "lib-8": { label: "Training: credit repair is a second way to help", when: "Weekly series", make: (c) => ({ channel: "email", subject: "When the answer is \"not yet\"",
    body: wrap(P(hi(c)) + P("Some owners aren't ready for funding yet. Usually it's their credit. That's not a dead end. It's the start of a plan.")
      + P("We help them fix and build their credit first, then come back for funding when they're ready. They stay your client the whole way, so you're credited when they fund.")
      + (c.fulfillment ? P(`As a fulfillment partner, you can add and track credit repair clients right in your portal. ${A("Open Credit Clients", LINKS.credit)}`) : "")
      + P("So send us everyone who needs money, even if you think their credit will get in the way.") + BTN("Send a client", LINKS.lead), AFF_REASON) }) },
  "vid-1": { label: "Video: portal walkthrough (2.5 minutes)", when: "Day 2 (after the team turns on video emails)", make: (c) => ({ channel: "email", subject: "A quick video tour of your partner portal",
    body: wrap(P(hi(c)) + P("I recorded a short walkthrough of your partner portal, so you know exactly where everything is and how you get paid. It takes about two and a half minutes.")
      + VID(LINKS.watch + "#tour", "portal-tour-email.jpg", "Watch the portal walkthrough")
      + P("You'll see how to:") + UL(["Add a lead in about a minute", "Follow every client from new lead to funded in My Deals", "Share your own website link, so every client is credited to you", "Download flyers with your name and QR code already on them"])
      + BTN("Watch the walkthrough", LINKS.watch + "#tour") + P("After you watch, try one thing: add your first lead, or copy your link and send it to one business owner."), AFF_REASON) }) },
  "vid-2": { label: "Video: how to win as a partner (1.5 minutes)", when: "Day 6, at least 3 days after the walkthrough", make: (c) => ({ channel: "email", subject: "How our best partners get referrals (short video)",
    body: wrap(P(hi(c)) + P("Most partners who get paid aren't salespeople. They're people who already talk to business owners, and they ask one simple question. This short video shows you how they do it.")
      + VID(LINKS.watch + "#win", "how-to-win-email.jpg", "Watch: how to win as a partner")
      + P("The short version:") + UL(["<b>Ask one person</b> a week the 20-second question.", "<b>Post one thing</b> a week, a flyer or a social post from your portal.", "<b>Follow up with one maybe.</b> Friendly, short and never pushy."])
      + P("That's about 15 minutes a week.") + BTN("Watch the video", LINKS.watch + "#win"), AFF_REASON) }) },
};

/* ---------------- Recruits: 5 emails and 2 texts over 14 days, per segment ---------------- */
export type Rctx = { first: string; rate: number; hvRate: number; feePct: number; override: number; segment: string };
const R_REASON: Record<string, string> = {
  "funded-client": "You're getting this because you're a past client of The Business Funders.",
  professional: "You're getting this because you asked us about partnering with The Business Funders.",
  general: "You're getting this because you're in touch with The Business Funders.",
};
const rhi = (c: Rctx) => (c.first ? "Hi " + esc(c.first) + "," : "Hi,");
const rEarn = (c: Rctx, n: number, rate = c.rate) => money(n * c.feePct / 100 * rate / 100);
const math = (c: Rctx) => UL([50000, 150000, 300000].map((n) => `Client funded for ${money(n)}: about <b>${rEarn(c, n)}</b> to you at ${c.rate}%, or <b>${rEarn(c, n, c.hvRate)}</b> at ${c.hvRate}%`));
const toolkit = UL(["Your own co-branded website with your logo and phone number", "A portal that shows every client you send, from first call to funded", "Flyers in English and Spanish, ready-made emails and social posts", "A product guide and deal qualifier, so you know who's a fit", "Payouts within 10 business days of our fee being collected"]);
const OPEN: Record<string, (c: Rctx) => string> = {
  "funded-client": () => P("You've been through our funding process, so you know how it works and how we treat people. That makes you the perfect person to tell other business owners about it, and now you can get paid when you do."),
  professional: () => P("Your clients already trust you with their business. When they need capital to grow, cover a slow season, or buy equipment, you can send them to a team that does this every day, and earn a share of the fee when they fund."),
  general: () => P("If you know business owners, you can earn money by connecting them with funding. You make the introduction, and we do all the work."),
};
export const REC: { step: string; day: number; label: string; make: (c: Rctx) => Msg }[] = [
  { step: "r-1", day: 0, label: "Day 0: the invitation", make: (c) => ({ channel: "email",
    subject: c.segment === "funded-client" ? "You got funded. Now get paid to help others do the same." : c.segment === "professional" ? "A new revenue stream from clients you already serve" : "Earn by connecting business owners with funding",
    body: wrap(P(rhi(c)) + OPEN[c.segment](c) + P(`Our partner program pays you <b>${c.rate}% to ${c.hvRate}% of our fee</b> on every client you refer who gets funded (${c.hvRate}% once you fund 10 or more in a month). It's free to join, there's nothing to sell, and you never have to explain the products.`)
      + BTN("See how the partner program works", LINKS.info), R_REASON[c.segment]) }) },
  { step: "r-2", day: 2, label: "Day 2: who you already know", make: (c) => ({ channel: "email",
    subject: c.segment === "professional" ? "Your clients are already asking about funding" : "You already know who needs this",
    body: wrap(P(rhi(c)) + (c.segment === "professional"
      ? P("Think about the last month. How many clients mentioned cash flow, a loan that fell through, a credit card balance they're carrying, or an expansion they can't fund? Each of those is a referral, and you stay their trusted advisor while we handle the funding.")
      : P("Think about the business owners you know. The ones who are hiring, opening a new location, buying equipment, or riding out a slow season. Most of them don't know where to find good funding, and banks say no more often than not."))
      + P("When one of them needs capital, you send them your link. We call them within one business day, find the right fit, and keep you updated the whole way.")
      + BTN("Learn about the program", LINKS.info), R_REASON[c.segment]) }) },
  { step: "r-3", day: 4, label: "Day 4 text: the short version", make: (c) => ({ channel: "sms",
    body: `Hi ${c.first}, it's Josh Earl from The Business Funders. ${c.segment === "funded-client" ? "As a past client, you" : "You"} can earn ${c.rate}% to ${c.hvRate}% of our fee when you refer a business owner who gets funded. Free to join: ${LINKS.info}${stop}` }) },
  { step: "r-4", day: 6, label: "Day 6: real numbers", make: (c) => ({ channel: "email", subject: "What a partner earns, with real numbers",
    body: wrap(P(rhi(c)) + P(`When a client you refer gets funded, we collect a fee (usually ${c.feePct}% of what funds) and you earn <b>${c.rate}% to ${c.hvRate}% of that fee</b>:`) + math(c)
      + P(`Everyone starts at ${c.rate}%. Partners who fund 10 or more clients in a month earn <b>${c.hvRate}%</b>. And when you bring in other partners, you earn ${c.override}% of our fee on every client they get funded.`)
      + EXAMPLE_NOTE + BTN("Join the partner program", LINKS.signup), R_REASON[c.segment]) }) },
  { step: "r-5", day: 9, label: "Day 9: the free toolkit", make: (c) => ({ channel: "email", subject: "Everything you get as a partner (free)",
    body: wrap(P(rhi(c)) + P("Joining takes about two minutes and costs nothing. Here's what you get on day one:") + toolkit
      + (c.segment === "professional" ? P("Many of our partners are CPAs, bookkeepers, credit specialists, coaches and realtors who add funding to what they already offer, without adding work.") : "")
      + BTN("Create my free partner account", LINKS.signup), R_REASON[c.segment]) }) },
  { step: "r-6", day: 11, label: "Day 11 text: 2-minute sign-up", make: (c) => ({ channel: "sms",
    body: `${c.first}, the Business Funders partner program is free and takes 2 minutes to join: ${LINKS.signup} - Josh Earl, The Business Funders${stop}` }) },
  { step: "r-7", day: 13, label: "Day 13: last note", make: (c) => ({ channel: "email", subject: "Last note about our partner program",
    body: wrap(P(rhi(c)) + P("This is the last email we'll send you about the partner program.")
      + P("Partners compete on a monthly leaderboard, and we're adding a monthly prize for the top partner. Partners who join early are the ones already on the board when it starts.")
      + P("If now isn't the right time, no problem at all. If it is, here's where to start:") + BTN("Join the partner program", LINKS.signup)
      + P(`Questions? Just reply, or ${A("read about the program first", LINKS.info)}.`), R_REASON[c.segment]) }) },
];

export function sampleCtx(): Ctx {
  return { first: "Jordan", code: "TBF-SAMPLE", rate: 30, hvRate: 50, feePct: 10, override: 2.5, confirmed: true, sms: true,
    rank: 3, total: 12, points: 6, gap: 3, aheadName: "Ana L.", aheadRank: 2, fundedThisMonth: 1,
    month: "December 2026", lastMonth: "November 2026", daysLeft: 16,
    top: [{ rank: 1, name: "Ana L.", points: 14 }, { rank: 2, name: "Ben C.", points: 9 }, { rank: 3, name: "Jordan S.", points: 6 }], lastRank: 3, lastPoints: 6, winner: "Ana L.",
    prizeText: "", prizeLive: false, prizeMin: 10, affCount: 4, company: "Sample Roofing Co", amount: 1500, high: false, profession: "tax-pro", fulfillment: false };
}

/* ---------------- Team posts: wins, tools, trainings and updates the team chooses to email ---------------- */
export type News = { id: number; kind: string; subject: string | null; text: string; link: string | null; author: string | null };
const KIND: Record<string, string> = { "client-win": "Client win", "partner-win": "Partner win", tool: "New tool", training: "Training", update: "Update" };
export function newsMsg(c: Ctx, n: News): Msg {
  const label = KIND[n.kind] ?? "Update", win = n.kind === "client-win" || n.kind === "partner-win";
  const text = String(n.text ?? "").split(/\n{2,}/).map((t) => P(esc(t).replace(/\n/g, "<br>"))).join("");
  return { channel: "email", subject: n.subject?.trim() || `${label} from The Business Funders`,
    body: wrap(`<p style="margin:0 0 10px;font-size:13px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;color:${win ? "#15803D" : "#2563EB"}">${label}</p>` + P(hi(c)) + text
      + (n.link && /^https?:\/\//i.test(n.link) ? BTN(n.kind === "training" ? "Watch or read it" : n.kind === "tool" ? "Open it" : "See more", n.link) : "")
      + (win ? P(`Know someone like this? Send them your link: ${A(refLink(c.code), refLink(c.code))}`) : "")
      + (n.author ? P(`<span style="color:#6b7280">Posted by ${esc(n.author)}</span>`) : ""), AFF_REASON) };
}
