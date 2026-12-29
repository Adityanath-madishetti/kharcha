# Kharcha

Your ghar ka khata on your phone. Kharcha reads your bills (even handwritten ones in Telugu or Hindi), keeps track of what you've already promised to pay, and tells you whether you can afford something before you buy it.

**Live app:** https://kharcha-black-nu.vercel.app

To look around without signing up, tap **Try with sample data** on the sign-in screen.

Built for the Sarvam AI Year-End Hackathon, track "Save More Money". All the AI in the app comes from Sarvam.

## Why it exists

Most expense apps tell you what you spent last month. They don't account for rent due next week or the trip you're saving for, so "money left" looks healthy until the rent goes out. Getting bills into those apps is tedious too, and Indian bills are often handwritten, in Indian languages, or just a UPI screenshot. Kharcha makes adding a bill take seconds, and the number it shows has already taken out what's coming.

## Getting started

**Two ways in**

- **Sign in** with Google, or with an email and password. Your data is private to your account.
- **Try with sample data.** No sign-up. You get your own private copy of a sample account: three months of bills for one person in Hyderabad, a ₹23,000 monthly budget, rent, a goal, spending caps and a note. Tap **Leave** when you're done and your copy is deleted.

**Language.** English is always on screen. You can add one more language beside it: Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Odia or Punjabi. The sample account starts with Telugu. Whatever you pick, you can speak or write to Kharcha in any of 22 Indian languages, and answers can be read aloud in your language.

**Adding what you spent.** Use the four buttons on the home tab:

- **Scan it:** a photo or PDF of a printed bill, a handwritten slip, or a payment screenshot (GPay, PhonePe, a Swiggy order, a bank SMS). Kharcha reads the shop, date, total and each item. A UPI screenshot gives a shop and total with no items, and that's fine.
- **Say it:** "Auto to office, forty rupees", in any Indian language, up to 30 seconds.
- **Type it:** only the amount is required.
- **Monthly bill:** snap the card where the milk, paper or water vendor marks each day. Kharcha checks the bill against your arrangement and catches things like days you were away but were still billed.

Every way of adding ends on a **Check before saving** screen. Nothing involving money is saved until you've seen it and tapped save. Bills keep their original script, and **Show in English** translates item and shop names next to the original.

## The five tabs

| Tab | What it does | What it uses |
|---|---|---|
| **Khata** (home) | Your month on one screen: what's left to spend, what's still to pay, where money went, recent bills, and the add buttons | This month's budget, your bills, and payments and goals from Knows you |
| **Plan** | A chat about your money, plus a forecast of how the month will end | Your last 3 months of bills, everything on Knows you, and the web when you ask |
| **Analysis** | What changed this month and why, worked out on its own | This month's and last month's bills, and your spending caps |
| **Ask** | "Can I afford this?", answered before you spend | Budget, bills, payments, goals, caps and notes |
| **Knows you** | Kharcha's memory of your life: rent, goals, limits and notes | What you tell it, and plans you save |

The **Help** page explains every screen in more detail. Open it from the "?" at the top of Plan, Analysis, Ask and Knows you, or from the account menu on Khata.

### Khata

The big number is **Left to spend**:

> Left to spend = this month's budget − spent so far − payments still to pay this month − this month's saving for your goals

With a ₹30,000 budget, ₹12,000 spent, ₹8,000 rent not yet paid and ₹2,000 to set aside for a goal, you have ₹8,000 left, not ₹18,000. Below the number: **Still to come** (unpaid payments and goal saving), alerts when a spending cap is nearly used or an item cost more than usual, where your money went, and your recent bills.

### Plan

**The chat** works in any language, typed or spoken. It reads your own bills to answer, and asking never changes anything. It can do five kinds of things:

1. **Look back:** "Where did my money go this month?", "How much did I spend on Swiggy in November?"
2. **Check prices and bills:** "Where are tomatoes cheapest for me?", "Check my latest bill" (totals that don't add up, repeated items, delivery and platform fees, tax lines, overcharges).
3. **Plan what-ifs:** "There's a wedding on the 15th, I need ₹6,000", "No Swiggy except Fridays", "Keep food delivery under ₹1,000", "What should I cut to save ₹2,000 more?", or compare two options side by side.
4. **Search the real web:** "Is a restaurant service charge compulsory?", with links to the pages it read.
5. **Open the right screen:** "Take me to my Swiggy bills".

Each answer shows the steps it took, cards with the figures, and a short written reply you can listen to.

**The forecast** shows how the month is likely to end if you keep spending the way you did over the last 3 months: budget, minus goal saving, fixed payments, regular spending and everyday small spending, down to what's left or how much you'd be short. A calendar shows what's expected each day. Near the end of a month, it looks at next month instead.

**Saving a plan.** A what-if from the chat only changes the forecast, as a preview. To keep it, tap **Review & save**, then **Save the plan**. Each change becomes a card on Knows you:

| What you planned | Saved as | Effect |
|---|---|---|
| A one-off cost ("wedding on the 15th") | A **payment** on that date | Comes off left to spend in that month |
| A limit ("food delivery under ₹1,000") | A **spending cap** | Tracked every month from now on |
| A habit change ("Swiggy only on Fridays") | A **keep in mind** note, "Plan for January" | A reminder that Ask and the chat read. It doesn't move the home number or block spending |

If you never save, nothing is kept.

### Analysis

Analysis opens and does the work on its own. It shows whether you're on pace for the month, how each spending cap is going, the category that rose most and why ("8 orders against 4, about ₹300 each both times: more often, not dearer"), items you paid more for than usual, small repeats that add up, prices creeping up, and every category against last month. A short note names the real driver. On a calm month it says so in one line and doesn't invent criticism.

### Ask

Type or say what you're thinking of buying: "Can I afford ₹3,000 headphones?". Kharcha checks it against everything it knows and answers with one of four verdicts: **Yes**, **Yes, but it's tight**, **Not this month**, or **Yes, but over your limit** (you can afford it, but it breaks a spending cap). It shows left to spend and the daily amount before and after, and speaks the answer in your language. Asking saves nothing.

### Knows you

Write or say one sentence in any language under **Kharcha should know…**. It becomes a card that you check, fix and save. Saving a plan also adds cards here. There are four kinds:

| Kind | Example | Time window | Changes left to spend? |
|---|---|---|---|
| **Payment**, monthly | Rent ₹8,000 on the 5th | Every month, until you tap **Mark paid** for that month | Yes |
| **Payment**, one-off | Wedding gift on 15 January | Only in the month of its date | Yes, in that month |
| **Goal** | Goa trip ₹20,000 by March, added in December | Split evenly from the month it was added to the goal month: ₹5,000 a month, December to March | Yes, each month's share |
| **Spending cap** | Food delivery at most ₹1,000 a month | Every month, counted fresh each month | No. Shows as a progress bar here and in Analysis, and Ask and the forecast respect it |
| **Keep in mind** | "Salary comes on the 1st" | No time window | No. Ask and the Plan chat read it |

## How months and knowledge work

Kharcha is not a "this month only" app. Some things reset monthly, and the rest carries across months.

- **Per month:** the budget (Khata asks for it at the start of each month), left to spend, what's still to pay, each goal's monthly share, how much of each cap is used, and the Analysis view of this month against last.
- **Across months:** all your bills, and everything on Knows you. Nothing is deleted automatically. A one-off payment dated in March, or a goal due in March, sits quietly on Knows you and starts counting when its month comes. Items stay until you delete them.

How the pieces feed each other:

- **Your bills** teach Kharcha your habits and the prices you usually pay. These drive the forecast, Analysis, price alerts and the Plan chat.
- **Knows you** feeds Left to spend (payments and goals), Ask (everything), the forecast (payments, goals and caps) and Analysis (caps).
- **Plan** writes back to Knows you, but only when you save a plan.

## What's different

- **Reads the bills Indians actually get.** Handwritten slips in Telugu or Hindi, printed bills, mixed ones and UPI screenshots all become line items, through one path.
- **A number you can trust.** Left to spend has already taken out rent, EMIs and goal savings, so it doesn't fall apart when rent is due.
- **Answers before you spend.** Ask checks a purchase against your budget, payments, goals and limits, not just your balance.
- **Price memory across shops and scripts.** టమాటా, tamatar and tomato are the same item. Kharcha flags when you paid more than usual, tells you where something is cheapest for you, and spots prices creeping up.
- **Rehearse the month before you live it.** A forecast built from your own habits, with what-ifs you can try and compare. Sarvam Prism ranks which spending is a want rather than a need when you ask what to cut.
- **Catches bill mistakes.** Hidden fees, mismatched tax lines, totals that don't add up, and milk billed on days you were away.
- **Indian languages throughout.** Speak, read and listen in your language, and your bills keep their original script.
- **No invented numbers.** Every figure is worked out by code from your own data. The AI only writes words around figures it was given. A reply stops before the first sentence with a number the code didn't produce, and if even the first sentence fails, you see plain text written by the code instead.

## Little things it notices

These happen on their own, from your own bills:

- **While you save a bill:** "₹40/kg — you usually pay ₹28/kg at Rythu Bazaar. ₹12 more." Prices are compared per kg, litre or piece, so 500 g and 2 kg bills still match, and టమాటా, tamatar and Tomatoes count as one item.
- **When the bill doesn't add up:** "Items add up to ₹520, but the bill says ₹560", before you save.
- **When you ask before buying:** "This would be your 3rd Swiggy purchase in 7 days. You usually have about 1 a week." Ask also reads "₹120 a day for 4 days" as ₹480, and you can tap the price to correct it.
- **In Analysis:** whether a rise came from buying more often or from paying more ("8 orders against 4, same price"); small spends that add up ("chai 19 × ₹20 = ₹380"); prices creeping up ("sunflower oil +16% since October"); and the day your money runs out at this pace.
- **On a monthly vendor card:** "₹310 more than your arrangement", with the days the card shows milk while you were away.
- **When you speak an expense:** "yesterday" becomes the right date, and an amount you didn't actually say is left blank rather than guessed.
- **In search:** typing "tamata" in All spending also finds టమాటా.

## Sarvam AI inside

- **Sarvam Vision / Document AI** (`sarvam-vision-v1`): reads bill photos, handwritten slips, screenshots and vendor cards.
- **Sarvam Dictate** (`dictate-v1`): turns a spoken expense into a bill.
- **Saaras** (`saaras:v4`): speech to text for Ask, Knows you, Plan and the monthly bill check.
- **Sarvam 105B** (`sarvam-105b`): runs the Plan chat and its tools (on Token Factory), turns your sentences into Knows-you cards, and writes the answers in Ask and Analysis.
- **Sarvam Managed Agents web search**: looks things up on the real web for the Plan chat, with sources.
- **Sarvam Prism** (`sarvam-prism`): judges which regular spending is a want rather than a need.
- **Mayura translate** (`mayura:v1`): "Show in English", and matching the same item across languages.
- **Sarvam Transliterate**: finds టమాటా when you search "tamata".
- **Bulbul** (`bulbul:v4-flash`): reads answers aloud in your language.

## Learn more

Every screen is explained in the in-app Help page: https://kharcha-black-nu.vercel.app/help

---

## For developers

How it's built, which file calls which Sarvam product, why the numbers can be trusted, and how to run it yourself: [docs/TECHNICAL.md](docs/TECHNICAL.md).
