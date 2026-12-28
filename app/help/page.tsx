import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { BackLink, Screen } from "@/components/kharcha/ui";

// Help: how the whole app works, tab by tab, in plain words. Public, so a
// judge or a new user can read it before signing in. Keep it in step with the
// screens: every label in quotes here is a real label in the app.

export const metadata = { title: "Help · Kharcha" };

const SECTIONS = [
  ["start", "What Kharcha is"],
  ["begin", "Getting started"],
  ["tabs", "The five tabs at a glance"],
  ["khata", "Khata: your month on one screen"],
  ["add", "Adding what you spent"],
  ["confirm", "The “Check before saving” screen"],
  ["monthly", "Checking a monthly bill (milk, paper, water)"],
  ["bills", "Your bills: All spending, one bill, edit, delete"],
  ["plan", "Plan: chat with Kharcha"],
  ["forecast", "Plan: the forecast, calendar and regular spending"],
  ["analysis", "Analysis: what changed this month"],
  ["ask", "Ask: can I afford this?"],
  ["knows", "Knows you: rent, goals, caps, notes"],
  ["language", "Language"],
  ["trust", "Your data, and why you can trust the numbers"],
  ["sarvam", "Where Sarvam AI is used"],
  ["faq", "Questions people ask"],
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex scroll-mt-4 flex-col gap-3 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata">
      <h2 id={`${id}-h`} className="text-[22px] leading-tight font-extrabold">{title}</h2>
      {children}
      <a href="#contents" className="self-start text-[13px] font-bold text-plum">Back to contents</a>
    </section>
  );
}
const P = ({ children }: { children: ReactNode }) => <p className="text-[16px] leading-relaxed text-ink">{children}</p>;
const H3 = ({ children }: { children: ReactNode }) => <h3 className="pt-1 text-[17px] font-extrabold">{children}</h3>;
const Ul = ({ children }: { children: ReactNode }) => <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[16px] leading-relaxed">{children}</ul>;
const Ol = ({ children }: { children: ReactNode }) => <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[16px] leading-relaxed">{children}</ol>;
const Tip = ({ children }: { children: ReactNode }) => <p className="rounded-[14px] bg-cream px-3.5 py-2.5 text-[15px] leading-relaxed">{children}</p>;
const Q = ({ q, children }: { q: string; children: ReactNode }) => (
  <details className="rounded-[14px] border-[1.5px] border-line bg-cream/50 px-3.5 py-2.5">
    <summary className="cursor-pointer text-[16px] font-bold">{q}</summary>
    <div className="pt-2 text-[15px] leading-relaxed">{children}</div>
  </details>
);
const L = (s: string) => <b>&ldquo;{s}&rdquo;</b>;

// Where the back arrow goes: the tab whose "?" opened Help, else Home.
// A fixed list, so the query string can never send anyone elsewhere.
const FROM: Record<string, string> = { plan: "/plan", ask: "/ask", knows: "/knows", analysis: "/analysis", login: "/login" };

export default async function HelpPage({ searchParams }: PageProps<"/help">) {
  const { from } = await searchParams;
  const back = (typeof from === "string" && FROM[from]) || "/";
  return (
    <Screen>
      <Band title="Help" subtitle="How Kharcha works, tab by tab" left={<BackLink href={back} icon={<ChevronLeft className="size-6" strokeWidth={2.2} />} />} />
      <main className="flex flex-col gap-5 px-5 pt-1.5 pb-10">
        <nav id="contents" aria-label="Contents" className="flex scroll-mt-4 flex-col gap-2 rounded-[20px] border-2 border-ink bg-white p-4 shadow-khata">
          <h2 className="text-[20px] font-extrabold">Contents</h2>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-[16px]">
            {SECTIONS.map(([id, title]) => (
              <li key={id}><a href={`#${id}`} className="font-semibold text-plum">{title}</a></li>
            ))}
          </ol>
        </nav>

        <Section id="start" title="What Kharcha is">
          <P>Kharcha is a <i>khata</i>, the expense book many Indian homes keep, on your phone. You tell it what you spend, and it keeps your month honest: how much is really left, what is still to pay, and whether you can afford something <b>before</b> you buy it.</P>
          <P>Three things make it different from a normal expense app:</P>
          <Ul>
            <li><b>Getting bills in is easy.</b> Photograph a printed bill, a handwritten slip in Telugu or Hindi, or a UPI screenshot. Or just say what you bought, in any Indian language.</li>
            <li><b>It knows what&apos;s coming.</b> Tell it your rent, EMIs and savings goals, and &ldquo;left to spend&rdquo; takes them out first, so the number is the truth and not a number that collapses when rent is due.</li>
            <li><b>It answers before you spend.</b> Ask &ldquo;Can I afford ₹3,000 headphones?&rdquo;, or chat with it on the Plan tab about your bills and your month.</li>
          </Ul>
          <Tip><b>One rule runs through the whole app:</b> nothing involving money is saved until you have seen it and tapped save. Machines misread; you always get to check.</Tip>
        </Section>

        <Section id="begin" title="Getting started">
          <H3>Three ways in</H3>
          <Ul>
            <li>{L("Sign in with Google")}: one tap.</li>
            <li>{L("Continue with email")}: sign in, or make an account with an email and a password of at least 8 characters.</li>
            <li>{L("Try with sample data")}: no sign-up at all. You get a private copy of a sample account to explore.</li>
          </Ul>
          <H3>What the sample data contains</H3>
          <P>Three months of bills for one imaginary person in Hyderabad: the two months before this one, and this month up to today. The budget is ₹23,000 a month. You&apos;ll find:</P>
          <Ul>
            <li>Chai at a stall for ₹20 most days, autos about every fourth day, and Swiggy orders (4 a month before, 8 this month, each with a ₹39 delivery fee and a ₹10 platform fee).</li>
            <li>Weekly handwritten slips from Rythu Bazaar in Telugu (tomato ₹34 a kg), and this month three supermarket bills where tomato cost ₹58 a kg.</li>
            <li>A kirana shop twice a month, where sunflower oil crept up from ₹145 to ₹168 a litre.</li>
            <li>Fuel, a phone recharge, a movie, and one big clothes bill.</li>
            <li>On Knows you: rent ₹9,000 on the 5th, electricity ₹1,400 on the 20th, a Goa trip goal, spending caps on eating out (₹3,000) and groceries (₹4,000), and a note, &ldquo;Ordering in less&rdquo;.</li>
          </Ul>
          <P>The sample is private to you: other visitors get their own copy. Change anything you like. {L("Leave sample data")} (on Home, or in the menu behind your initial) deletes your copy and signs you out.</P>
          <H3>Your first minute with a real account</H3>
          <Ol>
            <li>Set this month&apos;s budget on Home: one amount for the whole month.</li>
            <li>Add your rent, EMIs and goals on Knows you, so left to spend is true.</li>
            <li>Add spending as it happens: scan, say it or type it.</li>
          </Ol>
        </Section>

        <Section id="tabs" title="The five tabs at a glance">
          <P>The bar at the bottom of the screen has five tabs:</P>
          <Ul>
            <li><b>Khata</b>: your month on one screen. What&apos;s left to spend, what&apos;s still to pay, where money went, recent entries, and the buttons to add spending.</li>
            <li><b>Plan</b>: a chat with Kharcha about your money, and a forecast of how the month will go.</li>
            <li><b>Analysis</b>: what changed this month and why, worked out from your bills.</li>
            <li><b>Ask</b>: &ldquo;Can I afford this?&rdquo; answered against your real budget, payments and goals.</li>
            <li><b>Knows you</b>: the things Kharcha should remember: payments, goals, spending caps and notes.</li>
          </Ul>
          <P>Screens like adding a bill or viewing one have a back or close button at the top instead of the tab bar. The menu behind your initial (top right on Khata) has Language, What Kharcha knows, All spending, this Help page, and Sign out.</P>
        </Section>

        <Section id="khata" title="Khata: your month on one screen">
          <H3>The big number: “Left to spend”</H3>
          <P>This is how much you can still spend this month, after everything that is already spoken for. It is worked out like this:</P>
          <Tip>Left to spend = this month&apos;s budget − what you&apos;ve spent so far − payments still to pay this month − this month&apos;s saving for your goals.</Tip>
          <P>Example: budget ₹30,000, spent ₹12,000, rent ₹8,000 not paid yet, ₹2,000 to set aside for a goal. Left to spend is ₹8,000, not ₹18,000. Under it you see how much that is a day until the month ends.</P>
          <P>If you&apos;ve spent more than the budget, it says {L("Over budget by")}. If you&apos;re only short because of payments and goals still to come, it says {L("Short by")}.</P>
          <H3>The coloured bar</H3>
          <P>It shows your budget split into {L("Spent")}, {L("To pay")} (payments not yet paid) and {L("Set aside")} (goal saving). The rest is what&apos;s left.</P>
          <H3>“Add a kharcha”</H3>
          <P>Four buttons: {L("Scan it")}, {L("Say it")}, {L("Type it")} and {L("Monthly bill")}. See <a href="#add" className="font-bold text-plum">Adding what you spent</a>.</P>
          <H3>“Still to come”</H3>
          <P>Payments due this month that you haven&apos;t marked paid, and the saving for each goal. {L("Manage")} takes you to Knows you. A red &ldquo;was due&rdquo; means the date has passed and it isn&apos;t marked paid yet.</P>
          <H3>Alerts</H3>
          <Ul>
            <li><b>Spending cap alert</b>: when one of your caps is 90% used or more, for example &ldquo;Eating out: ₹2,800 of your ₹3,000 limit used&rdquo;.</li>
            <li><b>Price alert</b>: when a recent bill had an item clearly dearer than what you usually pay, for example &ldquo;Tomato cost ₹58/kg at Ratnadeep. You usually pay ₹34/kg at Rythu Bazaar.&rdquo; It needs at least 2 earlier purchases, and the price must be at least 15% and ₹5 more. This is plain arithmetic on your own bills.</li>
          </Ul>
          <H3>“Where ₹X went” and “Recent”</H3>
          <P>Your top spending categories this month with their share, and your last five entries. Tap any entry to open the bill. {L("See all")} opens All spending.</P>
          <P>On the first day of a new month, Home asks for that month&apos;s budget again, because each month has its own.</P>
        </Section>

        <Section id="add" title="Adding what you spent">
          <P>Every way of adding ends on the same check screen, so you always see and can fix what was read before it&apos;s saved.</P>
          <H3>Scan it</H3>
          <P>Take a photo of a printed bill, a handwritten slip (Telugu, Hindi, English or mixed) or a payment screenshot (GPay, PhonePe, Paytm, a Swiggy order, a bank SMS). {L("Pick a photo from gallery")} also takes PDFs. Files can be JPEG, PNG, WebP or PDF, up to 4 MB.</P>
          <P><b>Sarvam Doc AI</b> reads it in 5 to 25 seconds: the shop, date, total and each item with its quantity, price and category. A UPI or bank screenshot gives a shop and a total but no items; that&apos;s normal, not an error.</P>
          <P>If it can&apos;t read the picture, nothing is saved and you get tips: hold still, keep the whole bill in frame, face a light.</P>
          <H3>Say it</H3>
          <P>Tap {L("Tap and speak")} and say what you bought, where and what you paid, in any Indian language or English, for up to 30 seconds. For example &ldquo;Auto to office, forty rupees&rdquo; or the same in Telugu. <b>Sarvam Dictate</b> turns it into a bill. An amount is kept only if you actually said it; anything it didn&apos;t catch is left blank for you to fill.</P>
          <H3>Type it</H3>
          <P>Only the amount is needed. Add where, a note and items if you like.</P>
          <H3>Monthly bill</H3>
          <P>For milk, newspaper or water cans paid once a month. See <a href="#monthly" className="font-bold text-plum">Checking a monthly bill</a>.</P>
        </Section>

        <Section id="confirm" title="The “Check before saving” screen">
          <P>This is where you check what was read or heard, and fix anything wrong. Nothing is saved until you tap {L("Save to khata")}.</P>
          <Ul>
            <li><b>Shop, date and total</b> at the top. The total is required.</li>
            <li><b>Items</b>: each with a name, quantity, amount and category. Remove one with ×, or {L("Add item")}.</li>
            <li><b>“Show in English”</b>: switches item and shop names to English using <b>Sarvam Translate</b>. Both are kept; the original writing is never replaced. The English name is also how Kharcha matches &ldquo;టమాటా&rdquo;, &ldquo;tamatar&rdquo; and &ldquo;tomato&rdquo; as the same item.</li>
            <li><b>Price notes</b>: under an item that cost more than you usually pay, for example &ldquo;₹58/kg, you usually pay ₹34/kg at Rythu Bazaar. ₹48 more.&rdquo;</li>
            <li><b>When the items don&apos;t add up to the total</b>, it says by how much (often tax or a line that wasn&apos;t read) and offers one-tap fixes: add the gap as &ldquo;Other&rdquo;, or change the total.</li>
          </Ul>
          <P>The bill&apos;s category is the category with the most money in it. There are 12: Groceries, Vegetables &amp; fruit, Dining &amp; delivery, Transport, Fuel, Bills &amp; utilities, Rent, Shopping, Health, Education, Entertainment, Other.</P>
        </Section>

        <Section id="monthly" title="Checking a monthly bill (milk, paper, water)">
          <P>For things delivered to your door and paid once a month. It catches days you were away but were still billed, a changed rate, and totals that don&apos;t add up.</P>
          <Ol>
            <li><b>The vendor&apos;s card</b>: snap the card where the vendor marks each day. Sarvam Doc AI reads every date in 10 to 20 seconds. You can check and fix every date it read.</li>
            <li><b>How the delivery works</b>: write or say it, for example &ldquo;1 litre a day, 1½ on Sundays, ₹62 a litre, we were away 10 to 14&rdquo;. {L("Fill in")} lets Sarvam 105B fill the boxes from your sentence; check each one. {L("Same as last time")} brings back last month&apos;s arrangement.</li>
            <li><b>The check</b>: worked out on your phone. For example &ldquo;₹310 more than your arrangement: the card shows milk on 10–14 Nov when you were away.&rdquo;</li>
          </Ol>
          <P>{L("Try with a sample card")} runs the whole thing on a sample milk card. To add the bill to your khata, tap the add button; it goes through the normal check screen first.</P>
        </Section>

        <Section id="bills" title="Your bills: All spending, one bill, edit, delete">
          <H3>All spending</H3>
          <P>Every entry, newest first, grouped by day with a day total. Search by shop or item in any script. If your bills are in Telugu and you type &ldquo;tamata&rdquo;, <b>Sarvam Transliterate</b> also finds &ldquo;టమాటా&rdquo;. Category chips show only one kind of spending.</P>
          <H3>One bill</H3>
          <P>Tap any entry to see the shop, date, category, total, how it was added (photo, voice, typed, monthly check) and every item with its original writing and English name.</P>
          <H3>Edit and delete</H3>
          <P>{L("Edit")} opens the same check screen; {L("Save changes")} updates left to spend at once. {L("Delete this bill")} asks first; the money goes back into what&apos;s left this month.</P>
        </Section>

        <Section id="plan" title="Plan: chat with Kharcha">
          <P>The Plan tab is a chat. Ask anything about your money, in any language, by typing in the box at the bottom or tapping the mic. Kharcha reads your own bills to answer. <b>Asking never changes anything.</b></P>
          <H3>What you can ask</H3>
          <Ul>
            <li><b>About your spending</b>: &ldquo;Where did my money go this month?&rdquo;, &ldquo;How much did I spend on Swiggy in November?&rdquo;, &ldquo;What did I buy on the 14th?&rdquo;, &ldquo;Why was December more expensive than November?&rdquo;</li>
            <li><b>About prices you paid</b>: &ldquo;Where are tomatoes cheapest for me?&rdquo;</li>
            <li><b>Check a bill</b>: &ldquo;Check my latest bill&rdquo; or &ldquo;Check my last Swiggy bill&rdquo;. It checks whether the lines add up to the total, repeated items, service charge, packaging, delivery and platform fees with their share of the bill, tax lines (and whether CGST and SGST match), and items that cost more than you usually pay.</li>
            <li><b>Things from the real web</b>: &ldquo;Is a restaurant service charge compulsory?&rdquo;, &ldquo;Petrol price in Hyderabad today?&rdquo;, &ldquo;Price of a Jio 84-day plan?&rdquo; It searches with Sarvam&apos;s web search, reads the pages, and shows them as links so you can check. This takes 5 to 20 seconds.</li>
            <li><b>Planning</b>: &ldquo;There&apos;s a wedding on the 15th, I need ₹6,000&rdquo;, &ldquo;No Swiggy except Fridays&rdquo;, &ldquo;Keep food delivery under ₹1,000&rdquo;, &ldquo;What should I cut to save ₹2,000 more?&rdquo;</li>
            <li><b>Comparing</b>: &ldquo;Compare stopping Swiggy with capping dining at ₹2,000&rdquo; gives a side-by-side table and changes nothing.</li>
            <li><b>Going somewhere</b>: &ldquo;Take me to my Swiggy bills&rdquo; opens All spending, already searched.</li>
          </Ul>
          <H3>What you see on each answer</H3>
          <Ul>
            <li><b>Steps</b>, as it works: each with a coloured label saying what did it: {L("Your bills")} (reading your data), {L("Sarvam web search")}, {L("Sarvam Prism")} (judging which spending is a want, not a need) or {L("Your plan")}. Afterwards they fold into one line you can tap to open.</li>
            <li><b>Cards</b> with the facts: a list of bills, totals with bars, prices by shop, a bill check, web pages, or a comparison. Every figure on a card comes straight from your data or the web page, never from the AI&apos;s own words. Tap a bill on a card to open it.</li>
            <li><b>The answer</b>, written by Sarvam 105B in your language.</li>
            <li><b>A line under it</b>: &ldquo;Sarvam 105B · 2 tools · 1.4 s&rdquo; (which model answered, how many tools it used, how long it took), and {L("Listen · Bulbul")} to hear it read aloud.</li>
          </Ul>
          <Tip><b>No made-up numbers.</b> Before an answer is shown, the app checks that every number in it came from your data, a web page, or your own message. If the AI writes a number it can&apos;t back up, that sentence is removed. If nothing is left, you get a plain answer written by the app instead, marked &ldquo;Written by Kharcha from your data&rdquo;.</Tip>
          <H3>When you ask for a plan change</H3>
          <P>A change, like the wedding, is added to the forecast as a <b>preview</b>. A bar appears above the box: &ldquo;Your plan for January · not saved yet&rdquo;, with how the month now ends. Tap {L("Review & save")} to see the changes. Remove one with ×, or tap {L("Save the plan")} and then {L("Yes, save it")}.</P>
          <P>Saving puts it on Knows you: a one-off becomes a payment on its date (it counts only in that month); a limit you asked for becomes a spending cap (it says which old cap it replaces); habit changes become one note, &ldquo;Plan for January&rdquo;, that Ask takes into account. If you never save, nothing is kept.</P>
          <H3>The chat thread</H3>
          <P>Your chat stays on this phone, tied to your account, so you can leave and come back. {L("New chat")} at the bottom starts over. Signing out clears it from the phone. Messages can be up to 1,000 characters.</P>
        </Section>

        <Section id="forecast" title="Plan: the forecast, calendar and regular spending">
          <H3>What the forecast is</H3>
          <P>Under the chat&apos;s first message is a <b>forecast</b>: a guess at what will happen to your money if you keep spending the way you did over your last 3 months. It is not a record. If it shows next month, that month hasn&apos;t happened and has no bills; the amounts are what Kharcha expects.</P>
          <P>It looks at next month when this month has a week or less left, because there&apos;s little left to plan. While this month has more than a day left, you can switch between {L("Rest of December")} and the next month at the top.</P>
          <H3>“How Kharcha worked this out”</H3>
          <P>The card shows the sum line by line, for example:</P>
          <Ul>
            <li>Budget for January ₹23,000 (if January has no budget yet, December&apos;s is used, and it says so)</li>
            <li>− Saving for your goal (the Goa trip)</li>
            <li>− Fixed payments: rent and electricity from Knows you, on their dates</li>
            <li>− Regular spending: the places you pay at again and again (below)</li>
            <li>− Everyday small spending: the other small things, spread evenly, about the same each day</li>
            <li>− One-off expenses in your plan: anything you added through the chat, like a wedding on the 15th</li>
            <li>= what&apos;s left at the end of the month, or how much you&apos;re short</li>
          </Ul>
          <P>When the forecast is for the rest of this month, there is also a line for what you&apos;ve <b>already spent</b>. A line that would be ₹0 is left out, so you may see fewer lines than this.</P>
          <P>The line chart shows the money left for spending going down day by day. If it drops below the dashed ₹0 line, the money runs out on that day, and the card says {L("Runs out")}.</P>
          <H3>The calendar</H3>
          <P>Tap {L("See January day by day, and your regular spending")} to open it. Each box is one day. The number is what Kharcha expects you to spend that day (&ldquo;1.2k&rdquo; means about ₹1,200). <b>Yellow</b> means a fixed payment is due, like rent on the 5th. <b>Red</b> means by that day spending has passed your budget. The <b>dots</b> are the kinds of spending expected that day, with their colours explained above the calendar. Tap a day to see exactly what&apos;s expected on it and how much is left after it.</P>
          <H3>Your regular spending</H3>
          <P>A place counts as regular when you paid there at least 3 times, in at least 2 different weeks, over your last 3 months. For each one you see what you usually spend there, how often, on which days of the week, and what that comes to next month. For example: &ldquo;You usually spend about ₹200 here each time, about twice a week, mostly on Friday and Saturday. In January that comes to 9 times.&rdquo; The amount on the right of each place is what those visits add up to in that month. The usual days are named only when there is a clear pattern.</P>
          <P>The buttons {L("Try going half as often")} and {L("Try January without it")} let you test an idea: the forecast changes straight away so you can see the effect. Once a try is on, its button turns solid and says so. Your tries are kept on this phone as an unsaved plan, listed in {L("Your plan")} at the bottom of the screen, where you can remove each one. Nothing reaches your account until you tap {L("Review & save")} and confirm.</P>
          <P>Big one-off bills from the past (like a ₹4,500 clothes shopping trip) are left out of the forecast, because they aren&apos;t expected to repeat. If something unusual is coming, tell the chat.</P>
        </Section>

        <Section id="analysis" title="Analysis: what changed this month">
          <P>Analysis looks at your bills and tells you what&apos;s worth knowing. Every figure is plain arithmetic on your own bills. A card only appears when it has something true to say, so a new account shows fewer cards; a list tells you when each one unlocks. Switch between {L("this month")} and {L("last month")} at the top.</P>
          <P>Rent, utility bills and payments you marked paid are left out of pace and &ldquo;what moved&rdquo;, because they aren&apos;t choices you make day to day.</P>
          <Ul>
            <li><b>Pace</b>: whether you&apos;re on track. From about day 7 it can say {L("On track")}, {L("Over pace")} (&ldquo;On pace to run out around the 24th&rdquo;) or {L("Over budget")}, with a chart of this month against last month. A short note by Sarvam 105B names the biggest thing going on; it may only use the numbers it was given. On a calm month it says so in one line.</li>
            <li><b>Spending caps</b>: each cap from Knows you with how much is used. The black tick shows where an even pace would be today.</li>
            <li><b>What moved</b>: the category that rose most against the same days last month, and why: more orders, or dearer ones. For example &ldquo;Swiggy: 8 orders against 4, about ₹300 each both times. More often, not dearer.&rdquo;</li>
            <li><b>Paid more than usual</b>: items you paid more for than your usual price, and how much extra in total.</li>
            <li><b>The small ones</b>: small repeats that add up, like &ldquo;Chai 20 × ₹20 = ₹400 this month&rdquo;, and what share of your goal saving that is.</li>
            <li><b>Price creep</b>: an item whose price has risen steadily, like &ldquo;Sunflower oil ₹145 in October → ₹168 now, +16%&rdquo;.</li>
            <li><b>Where it went</b>: every category, with a tick for last month&apos;s same days.</li>
          </Ul>
        </Section>

        <Section id="ask" title="Ask: can I afford this?">
          <P>Type or say what you&apos;re thinking of buying, with its price, in any language: &ldquo;Can I afford ₹3,000 headphones?&rdquo;. Kharcha checks it against your budget, payments still to come and goal saving, and answers:</P>
          <Ul>
            <li>{L("Yes")}, {L("Yes, but it's tight")} (your daily allowance would fall below half), {L("Not this month")} (you&apos;d go below zero) or {L("Yes, but over your limit")} (it would break a spending cap).</li>
            <li>The facts: left to spend before → after, the daily amount before → after, and what&apos;s already taken out. If you&apos;ve been buying the same thing more than usual, it says so (&ldquo;This would be your 4th Swiggy purchase in 7 days&rdquo;).</li>
            <li>The answer in your language and English, written by Sarvam 105B with every number checked, and {L("Hear it")} to listen with Bulbul.</li>
          </Ul>
          <P>If it reads the price wrong, tap the price to correct it. For something every day (&ldquo;₹120 a day for lunch&rdquo;) it counts the days left. Asking saves nothing.</P>
        </Section>

        <Section id="knows" title="Knows you: rent, goals, caps, notes">
          <P>Write or say anything Kharcha should know, in any language, under {L("Kharcha should know…")}. Sarvam 105B turns it into cards; you check and fix them, then save. Nothing is saved before {L("Looks right — save")}. There are four kinds:</P>
          <Ul>
            <li><b>Payment</b>: rent, EMIs, fees. &ldquo;Rent is ₹8,000 on the 5th.&rdquo; Monthly or once. A payment comes off left to spend until you tap {L("Mark paid")}, which can also add it to your khata as a bill. {L("Mark not paid")} undoes that.</li>
            <li><b>Goal</b>: &ldquo;Save ₹24,000 for a Goa trip by March.&rdquo; Kharcha sets aside an equal amount each month until the date, and takes it off left to spend.</li>
            <li><b>Spending cap</b>: &ldquo;Keep groceries under ₹4,000.&rdquo; Shows how much of the cap is used this month, and warns on Home when you get close.</li>
            <li><b>Keep in mind</b>: anything else, like &ldquo;There&apos;s a wedding this month&rdquo; or &ldquo;Trying to order in less&rdquo;. It doesn&apos;t change any numbers, but Ask takes it into account.</li>
          </Ul>
          <P>Every card can be edited or forgotten.</P>
        </Section>

        <Section id="language" title="Language">
          <P>English always shows. You can add one more: Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Odia or Punjabi. Tap the globe chip on Khata or the sign-in screen, or Language in the menu.</P>
          <Ul>
            <li>Main labels, tab names and buttons show in your language under the English.</li>
            <li>Ask&apos;s answer and the Analysis note come in both languages. Ask and Plan can read answers aloud (Odia is shown but not read aloud yet).</li>
            <li>Whatever you pick, you can speak or write to Kharcha in any of 22 Indian languages.</li>
            <li>Bills keep the words they were written in.</li>
          </Ul>
        </Section>

        <Section id="trust" title="Your data, and why you can trust the numbers">
          <Ul>
            <li><b>You confirm before anything is saved.</b> Scans, voice, notes, plans: you see it and tap save first.</li>
            <li><b>The AI never makes up figures.</b> Every number on screen is worked out by plain code from your bills. The AI only reads (bills, voice, notes) and writes words around numbers it was given, and those words are checked.</li>
            <li><b>Your bills are yours.</b> They&apos;re stored in a database where each account can only ever read its own rows. Sample-data guests each get a separate copy, deleted when they leave.</li>
            <li><b>On your phone</b>, Kharcha keeps your Plan chat, unsaved plan changes and your monthly-bill arrangement, tied to your account. Signing out clears them.</li>
            <li><b>The AI key</b> stays on the server; your browser never sees it.</li>
          </Ul>
        </Section>

        <Section id="sarvam" title="Where Sarvam AI is used">
          <P>All the AI in Kharcha is from <b>Sarvam AI</b>, built for Indian languages:</P>
          <Ul>
            <li><b>Sarvam Doc AI</b> (sarvam-vision-v1): reads bill photos, handwritten slips, screenshots and monthly vendor cards.</li>
            <li><b>Sarvam Dictate</b> (dictate-v1): turns a spoken expense into a bill.</li>
            <li><b>Saaras</b> (saaras:v4): turns speech into text for Ask, Knows you, Plan and the monthly bill check.</li>
            <li><b>Sarvam 105B</b> (sarvam-105b): reads your notes into cards, finds the price in a question, writes Ask&apos;s answer and the Analysis note, fills in the monthly arrangement, and runs the Plan chat with its tools.</li>
            <li><b>Sarvam Managed Agents</b> (web search): looks things up on the real web for the Plan chat, with the pages it read.</li>
            <li><b>Sarvam Prism</b> (sarvam-prism): judges which of your regular spending is a want rather than a need, for &ldquo;what should I cut?&rdquo;.</li>
            <li><b>Sarvam Translate</b> (mayura:v1): &ldquo;Show in English&rdquo;, and the English names that match the same item across languages.</li>
            <li><b>Sarvam Transliterate</b>: finds Telugu or Hindi words when you search in English letters.</li>
            <li><b>Bulbul</b> (bulbul:v4-flash): reads answers aloud in your language.</li>
          </Ul>
        </Section>

        <Section id="faq" title="Questions people ask">
          <Q q="Why does Plan show next month's dates when nothing has happened yet?">It&apos;s a forecast. When this month has a week or less left, Kharcha looks ahead to next month and guesses how it will go from your last 3 months. No bills exist for it; the amounts are expectations.</Q>
          <Q q="Why is left to spend lower than budget minus spent?">Because payments you haven&apos;t paid yet and your goal saving are taken out first. See them under &ldquo;Still to come&rdquo; on Khata.</Q>
          <Q q="Why doesn't Analysis count my rent?">Pace and &ldquo;what moved&rdquo; leave out rent, utility bills and payments marked paid, because they aren&apos;t day-to-day choices. They still count in your totals and left to spend.</Q>
          <Q q="The scan read something wrong. What do I do?">Fix it on the check screen before saving. If it&apos;s already saved, open the bill and tap Edit.</Q>
          <Q q="My UPI screenshot gave no items. Is that an error?">No. UPI and bank screenshots only show a shop and a total, so that&apos;s all there is to read. They still count in your budget.</Q>
          <Q q="Can I change this month's budget?">Not yet. The budget is set once at the start of each month on Khata.</Q>
          <Q q="Does Kharcha connect to my bank?">No. You add spending yourself, by photo, voice or typing. Nothing is read from your bank or SMS.</Q>
          <Q q="Is the sample data shared with other people?">No. Each visitor gets a private copy, deleted when they leave.</Q>
          <Q q="The Plan chat said it couldn't answer, or showed “Written by Kharcha from your data”.">That happens when the AI&apos;s answer had a number it couldn&apos;t back up, so the app replaced it with a plain answer from your data. Try asking again, or more specifically.</Q>
        </Section>

        <p className="text-center text-[14px] text-muted-ink">
          <Link href={back} className="font-bold text-plum">{back === "/" ? "Back to Khata" : "Go back"}</Link>
        </p>
      </main>
    </Screen>
  );
}
