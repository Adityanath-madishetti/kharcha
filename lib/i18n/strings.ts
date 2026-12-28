// The app's own words that are shown in the user's extra language, under the
// English. English is the key; the hint says where the words appear, so the
// translation reads as an app label rather than a word-for-word guess.
// `npm run i18n` writes any new string into lib/i18n/ui.json (Sarvam 105B,
// checked by code), which is committed: nothing is translated while the app
// runs. A test checks that every <T> in the app is listed here and translated.

export const UI_TEXT = {
  // bottom tabs
  Khata: "bottom tab: the home screen, the household account book (khata)",
  Analysis: "bottom tab: charts about this month's spending",
  Ask: "bottom tab: ask before you buy something",
  "Knows you": "bottom tab: things the app remembers about the user (rent, goals)",
  Plan: "bottom tab: plan this month's spending ahead of time (a noun, one short word)",
  // Home
  "Left to spend": "headline over the money still available in this month's budget (a noun phrase, not an instruction)",
  Spent: "legend: money already spent this month (noun)",
  "Set aside": "legend: money reserved for payments and goals (noun)",
  Budget: "legend: the monthly budget amount (noun)",
  "Add a kharcha": "card title: add an expense",
  "Pick any way": "small hint: choose any of the ways below",
  "Scan it": "button: photograph a bill",
  "Say it": "button: speak the expense out loud",
  "Type it": "button: type the expense",
  "Monthly bill": "button: check a monthly bill from a milkman or newspaper vendor",
  "Still to come": "heading: payments still due this month",
  Recent: "heading: recently added expenses",
  "Add your first kharcha": "heading: add your first expense",
  // Add
  "How do you want to add it?": "question above the ways to add an expense",
  "Snap a bill": "button: take a photo of a bill",
  "Check a monthly bill": "screen title and button: check a monthly milk or newspaper bill",
  "Pick a photo from gallery": "button: choose a photo from the phone's gallery",
  "Reading your bill": "screen title while the app reads the photo",
  "Check before saving": "screen title: check the details before saving",
  "Is this right?": "heading over the details read from a bill",
  Items: "heading: the items on the bill",
  "Edit bill": "screen title: change a saved bill",
  Bill: "screen title: one saved bill",
  "All spending": "screen title: list of all expenses",
  // Analysis
  "Spending caps": "heading: spending limits the user set per category",
  "What moved": "heading: categories that went up or down compared with last month",
  "Paid more than usual": "heading: items bought at a higher price than usual",
  "The small ones": "heading: small everyday purchases that add up (tea, snacks)",
  "Price creep": "heading: items whose price has slowly risen",
  "Where it went": "heading: spending broken down by category",
  "Over budget": "status badge: spending is over the monthly budget",
  "Over pace": "status badge: spending faster than the month allows",
  "On track": "status badge: spending is on track this month",
  "Inside budget": "status badge: the month ended within budget",
  "No budget": "status badge: no budget set for this month",
  Over: "small status badge: over the limit",
  Inside: "small status badge: within the limit",
  // Ask
  "Ask Kharcha": "screen title: ask the app (Kharcha is the app's name)",
  Yes: "answer badge: yes, you can afford it",
  "Yes, but it's tight": "answer badge: you can afford it but little money will be left",
  "Not this month": "answer badge: you cannot afford it this month",
  "Set a budget first": "answer badge: set a monthly budget first",
  "Yes, but over your limit": "answer badge: affordable, but it crosses the user's own category limit",
  "Hear it": "button: play the answer aloud",
  "Thinking of buying something?": "heading above the box where the user types what they want to buy",
  "Ask something else": "button: ask another question",
  // Knows you
  Payments: "heading: regular payments such as rent and EMIs",
  Goals: "heading: saving goals",
  "Keep in mind": "heading: notes the app keeps in mind",
  "Kharcha should know…": "heading above the box where the user tells the app about rent, goals and limits (Kharcha is the app's name)",
  // Monthly bill check
  "The vendor's card": "heading: the monthly card the milkman or vendor gives",
  "How the delivery works": "heading: the user's usual delivery arrangement",
  "The check": "heading: the result of checking the bill",
  "Try with a sample card": "button: try the feature with an example card",
  // Plan tab
  "Plan your month": "screen title: plan this month's spending before it happens",
  "Plan with Kharcha": "card title: talk to the app to plan the month (Kharcha is the app's name)",
  "Your plan": "heading: the list of changes the user made to this month's plan",
  "Lock in the plan": "button: save the month's plan",
  "As usual": "chart legend: what happens if the month goes like the last few months",
  "Your month, day by day": "heading over a calendar of expected spending for each day",
  Habits: "heading: regular spending habits found in the user's bills, like food delivery or autos",
  "Runs out": "status pill: the money will run out before the month ends",
  "Lasts the month": "status pill: the money will last the whole month",
  Learning: "status pill: the app doesn't have enough bills yet to judge",
  // Language and sign-in
  Language: "menu item and screen title: choose the app language",
  "Try with sample data": "button: try the app with example data, no sign-up",
  // Example sentences offered in the user's language (keep the ₹ figures as digits)
  "Can I afford ₹3,000 headphones?": "an example question a user might ask, first person",
  "Rent is ₹8,000 on the 5th": "an example note a user tells the app: rent of 8,000 rupees is due on the 5th of each month",
  "Paid ₹60 for an auto yesterday": "an example expense a user says: paid 60 rupees for an auto-rickshaw yesterday",
  "There's a wedding on the 15th, I need ₹6,000.": "an example the user tells the month planner: a wedding on the 15th of this month will cost 6,000 rupees",
} as const;

export type UiString = keyof typeof UI_TEXT;
export const UI_STRINGS = Object.keys(UI_TEXT) as UiString[];
