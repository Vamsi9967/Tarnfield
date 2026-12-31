// Sample data. Every business, person and number here is made up.
// Later, the real agents will produce this same shape from the documents.

export const AGE_LIMIT = 60; // Appetite guide, rule 4.2
export const THIS_YEAR = 2026;

export const larkmoor = {
  id: "larkmoor",
  name: "Larkmoor Hotel Group",
  broker: "Hollis Reed",
  brokerContact: "Dan",
  coverNeeded: "Jan 4",
  value: "$84.6M",
  summary: "14 hotels in Ohio. $84.6M insured value. Cover needed by Jan 4.",
  documents: [
    { name: "Application form", detail: "PDF, 6 pages" },
    { name: "Locations and values", detail: "Spreadsheet, 16 rows" },
    { name: "Claims history", detail: "PDF, 2 pages" },
    { name: "Covering note", detail: "Email from Dan Hollis" },
  ],
  form: [
    ["Business name", "Larkmoor Hotel Group"],
    ["Type of business", "Hotels"],
    ["Years trading", "31"],
    ["Number of locations", "12"],
    ["Employees", "640"],
  ],
  // The rows shown from the locations spreadsheet
  rows: [
    { row: 12, address: "88 Kettle Road, Akron", built: 1995, value: "$5.1M" },
    { row: 13, address: "19 Orchard Way, Toledo", built: 1992, value: "$4.7M" },
    { row: 14, address: "412 Marlow Street, Dayton", built: 1966, value: "$5.8M" },
    { row: 15, address: "7 Harbour Row, Sandusky", built: 2011, value: "$6.2M" },
  ],
  claims: [
    { year: 2021, claims: "1, storm damage", paid: "$32,000" },
    { year: 2022, claims: "Not in any document", paid: "Missing", missing: true },
    { year: 2023, claims: "None", paid: "$0" },
    { year: 2024, claims: "1, kitchen fire", paid: "$168,000" },
    { year: 2025, claims: "1, guest injury", paid: "$12,000" },
  ],
  email:
    "Hi Dan,\nThanks for sending us Larkmoor Hotel Group. Two things before we can go further:\n1. The form says 12 locations, but the spreadsheet lists 14. Which is right?\n2. Could you send the claims history for 2022? We have the other four years.\nThanks, Priya",
  // Year each of the 14 buildings was built
  built: [2021, 2018, 2017, 2014, 2012, 2011, 2008, 2005, 2004, 2000, 1997, 1995, 1992, 1966],
  facts: [
    { id: "locations", name: "Locations", value: "14. The form said 12, and Dan confirmed 14.", open: "The form says 12. The spreadsheet lists 14.", source: "Broker email, 11:04 am", openSource: "Form and spreadsheet", problem: "Doesn't match" },
    { id: "claims", name: "Claims history", value: "2021 to 2025", open: "2022 is missing", source: "Broker email, 11:04 am", openSource: "Claims history, page 1", problem: "Missing" },
    { id: "value", name: "Total insured value", value: "$84.6M", source: "Spreadsheet, row 16" },
    { id: "oldest", name: "Oldest building", value: "412 Marlow Street, Dayton. Built 1966.", source: "Spreadsheet, row 14" },
    { id: "claimstotal", name: "Claims in five years", value: "3 claims, $212,000", source: "Claims history, page 1" },
    { id: "largest", name: "Largest claim", value: "Kitchen fire, 2024, $168,000", source: "Claims history, page 2" },
    { id: "sprinklers", name: "Sprinklers", value: "In all 14 buildings", source: "Spreadsheet, column H" },
    { id: "type", name: "Type of business", value: "Hotels", source: "Application form, page 2" },
    { id: "name", name: "Business name", value: "Larkmoor Hotel Group", source: "Application form, page 2" },
    { id: "years", name: "Years trading", value: "31", source: "Application form, page 2" },
    { id: "employees", name: "Employees", value: "640", source: "Application form, page 2" },
    { id: "state", name: "State", value: "Ohio", source: "Spreadsheet, column C" },
    { id: "cover", name: "Cover wanted", value: "Property and general liability", source: "Covering note" },
    { id: "start", name: "Cover starts", value: "January 4, 2027", source: "Covering note" },
    { id: "broker", name: "Broker", value: "Hollis Reed", source: "Covering note" },
    { id: "contact", name: "Broker contact", value: "Dan Hollis", source: "Covering note" },
    { id: "newest", name: "Newest building", value: "Built 2021", source: "Spreadsheet, row 2" },
    { id: "highest", name: "Largest building value", value: "$8.9M", source: "Spreadsheet, row 5" },
    { id: "kitchens", name: "Hotels with kitchens", value: "11", source: "Application form, page 4" },
    { id: "pools", name: "Hotels with pools", value: "6", source: "Application form, page 4" },
  ],
  keyFacts: [
    { title: "412 Marlow Street is 60 years old", text: "It was one of the two locations missing from the form.", source: "Spreadsheet, row 14" },
    { title: "A kitchen fire in 2024 cost $168,000", text: "The largest of 3 claims in five years.", source: "Claims history, page 2" },
    { title: "Nothing says when the wiring was replaced", text: "We looked in every document. The guide doesn't ask for it.", source: null },
  ],
  mainFacts: ["The building's age", "The kitchen fire", "The unknown wiring"],
  chips: ["Building age", "Unknown wiring", "Kitchen fire", "Sprinklers"],
  ai: {
    answer: "Quote",
    why: "60 is still inside rule 4.2. All 14 buildings have sprinklers, and 13 are 34 or younger.",
    unsure: "The wiring at 412 Marlow Street. No document gives a date.",
  },
};

export const fernhill = {
  id: "fernhill",
  name: "Fernhill Bakeries",
  broker: "Tidewater Risk",
  coverNeeded: "Jan 7",
  value: "$22.3M",
  summary: "9 bakeries in Indiana. $22.3M insured value. Cover needed by Jan 7.",
  built: [2019, 2016, 2015, 2010, 2007, 2003, 1999, 1994, 1988],
  facts: [],
  factCount: 20,
  checks: [
    { title: "Nothing missing", text: "All 20 facts were found.", source: "Fact list, 20 of 20" },
    { title: "Nothing conflicting", text: "Form and spreadsheet both say 9 locations.", source: "Spreadsheet, row 11" },
    { title: "Nothing on a limit", text: "The oldest building is 38. The guide accepts up to 60.", source: "Appetite guide, rule 4.2" },
  ],
  keyFacts: [
    { title: "The oldest building is 38 years old", text: "The guide accepts up to 60.", source: "Spreadsheet, row 10" },
    { title: "One claim in five years, $4,200", text: "A broken shop window in 2023.", source: "Claims history, page 1" },
    { title: "All 9 bakeries have sprinklers", text: "The guide asks for them where there are ovens.", source: "Spreadsheet, column H" },
  ],
  mainFacts: ["The building ages", "The claims history", "The sprinklers"],
  chips: ["Building age", "Claims history", "Sprinklers", "Insured value"],
  ai: {
    answer: "Quote",
    why: "The file is complete, every fact matches, and nothing comes close to a limit. One small claim in five years.",
    unsure: "Nothing on this file.",
  },
};

export const files = { larkmoor, fernhill };

export const inbox = [
  { id: "larkmoor", from: "Dan Hollis", firm: "Hollis Reed", subject: "New submission: Larkmoor Hotel Group", preview: "3 files attached", time: "9:12 am", count: "3 files", kind: "New submission", tone: "info", next: "A file is started. The agents read the documents by themselves.",
    body: "Hi team,\n\nHere's a new submission for Larkmoor Hotel Group, who run hotels in Ohio. They're looking for property and general liability cover, starting January 4.\n\nThe application form, the locations and the claims history are attached. Call me if you need anything else.\n\nDan",
    files: [["Application form", "PDF, 6 pages"], ["Locations and values", "Spreadsheet"], ["Claims history", "PDF, 2 pages"]] },
  { from: "Ruth Amari", firm: "Tidewater Risk", subject: "Re: Stanfield Printing, building values", preview: "The missing values are attached", time: "9:05 am", count: "1 file", kind: "Broker's reply", tone: "ok", next: "Added to the Stanfield Printing file. The agents are checking it again.",
    body: "Hi Priya,\n\nThe building values you asked for are attached.\n\nRuth", files: [["Building values", "Spreadsheet"]] },
  { from: "Leo Grant", firm: "Marsh Lane Brokers", subject: "Can we talk on Thursday?", preview: "I'd like to go over the renewals", time: "8:51 am", count: "No files", kind: "Not a submission", tone: "neutral", next: "Left in the inbox. Nothing started.",
    body: "Hi,\n\nI'd like to go over the renewals. Does Thursday work?\n\nLeo", files: [] },
  { from: "Nina Cole", firm: "Corbin and Daughters", subject: "Quick question about a bakery", preview: "Would you look at a client of ours?", time: "8:30 am", count: "No files", kind: "Not sure", tone: "warn", next: "It could be a new submission, but nothing is attached. A person should decide.",
    body: "Hi,\n\nWould you look at a client of ours? They run a small bakery.\n\nNina", files: [] },
];

// Rows that fill out the queue. They are examples and don't open.
export const sampleRows = {
  check: [
    { name: "Brightwell Cold Storage", know: "The application form isn't signed.", state: ["warn", "1 problem"], broker: "Tidewater Risk", cover: "Jan 6" },
    { name: "Castellan Gyms", know: "The spreadsheet total is $2.1M lower than its rows add up to.", state: ["bad", "1 problem"], broker: "Marsh Lane Brokers", cover: "Jan 8" },
    { name: "Penrose Dental Supply", know: "Building values are missing for 3 of 9 locations.", state: ["warn", "1 problem"], broker: "Hollis Reed", cover: "Jan 11" },
    { name: "Oakline Furniture", know: "Every fact was found, and they all match.", state: ["ok", "Ready to approve"], broker: "Corbin and Daughters", cover: "Jan 15" },
    { name: "Tern Street Markets", know: "Every fact was found, and they all match.", state: ["ok", "Ready to approve"], broker: "Tidewater Risk", cover: "Jan 22" },
  ],
  waiting: [{ name: "Alder Row Clinics", know: "We asked for the claims history.", state: ["neutral", "Waiting"], broker: "Marsh Lane Brokers", cover: "Jan 12" }],
  ready: [
    { name: "Dunmore Logistics", know: "The broker never sent the sprinkler details.", label: "Difficult", value: "$61.0M", cover: "Jan 9" },
    { name: "Northgate Vets", know: "Complete, matching and inside every rule.", label: "Clear", value: "$14.8M", cover: "Jan 18" },
  ],
  referred: [],
};

export const people = {
  priya: { name: "Priya", role: "assistant", home: "/queue/check" },
  mark: { name: "Mark", role: "underwriter", home: "/queue/ready" },
  helen: { name: "Helen", role: "senior underwriter", home: "/queue/referred" },
  owen: { name: "Owen", role: "compliance", home: "/records" },
};
