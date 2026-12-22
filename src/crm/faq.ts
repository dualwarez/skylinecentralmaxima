import { AMENITIES, COMPETITORS, DEFAULT_RATE_PER_SQFT, DISTANCE_SORTED_DESTINATIONS, FUTURE_LINKS, SITE_MAP_URL, TRAVEL_TIMES, UNIT_CONFIG, calculateUnitQuote, travelValue } from "@/deck/data";

/** on_file: from the plans or brochure. indicative: can change. general: a common rule, not project data. ask: nobody has given us this yet. */
export type FaqStatus = "on_file" | "indicative" | "general" | "ask";
export type Faq = { key: string; topic: string; question: string; answer: string; keywords: string; status: FaqStatus };
export type SavedFaq = { id: string; key: string | null; topic: string; question: string; answer: string; keywords: string };

export const FAQ_TOPICS = ["Price", "Flats", "Project", "Location", "Amenities", "Shops", "Loan and charges", "Booking", "Objections"] as const;

/** Smallest and largest total area (sq ft) per type, from the developer's floor plans dated 29-11-2025. */
const TOTAL_AREA = { "1 RK": [244, 244], "1 BHK": [376, 447], "2 BHK": [556, 646] } as const;
const lakh = (rupees: number) => `₹${(rupees / 100_000).toFixed(1).replace(/\.0$/, "")} lakh`;
function priceOf(type: keyof typeof TOTAL_AREA) {
  const price = (area: number) => lakh(calculateUnitQuote(area, DEFAULT_RATE_PER_SQFT, UNIT_CONFIG[type].developmentChargeLakhs).totalRupees);
  const from = price(TOTAL_AREA[type][0]), to = price(TOTAL_AREA[type][1]);
  return from === to ? `about ${from}` : `about ${from} to ${to}`;
}
const CONFIRM = "Our sales manager gives the final price at site.";
const LATER = (what: string) => `Not confirmed yet, so please don't guess. Say: "${what}"`;
const far = (km: number, approx?: boolean) => `${approx ? "about " : ""}${km} km`;
const placesIn = (category: string) => DISTANCE_SORTED_DESTINATIONS.filter(place => place.category === category).map(place => `${place.name}: ${far(place.km, "approx" in place)}`).join("\n");
const travel = TRAVEL_TIMES.map(item => { const { value, unit } = travelValue(item); return `${item.place}: ${value} ${unit}`; }).join("\n");
const link = (tag: string) => { const item = FUTURE_LINKS.find(entry => entry.tag === tag)!; return `${item.name}: ${item.detail}. Status: ${item.status.toLowerCase()}.`; };

type Row = [key: string, question: string, answer: string, keywords: string, status?: FaqStatus];
const rows: Record<(typeof FAQ_TOPICS)[number], Row[]> = {
  Price: [
    ["price-all", "What is the price? What does it start from?", `1 RK: ${priceOf("1 RK")}\n1 BHK: ${priceOf("1 BHK")}\n2 BHK: ${priceOf("2 BHK")}\nIndicative, including development charge. ${CONFIRM}`, "rate cost kitna kitne ka daam kimat keemat paisa budget starting amount bhav price list", "indicative"],
    ["price-1rk", "What is the price of a 1 RK?", `1 RK is ${priceOf("1 RK")}, indicative, for 244 sq ft total area. It is the lowest entry price here. ${CONFIRM}`, "1rk one room kitchen studio sasta cheapest kam budget rate cost", "indicative"],
    ["price-1bhk", "What is the price of a 1 BHK?", `1 BHK is ${priceOf("1 BHK")}, indicative, depending on size (376 to 447 sq ft total area). ${CONFIRM}`, "1bhk one bhk ek bhk rate cost kitne", "indicative"],
    ["price-2bhk", "What is the price of a 2 BHK?", `2 BHK is ${priceOf("2 BHK")}, indicative, depending on size (556 to 646 sq ft total area). ${CONFIRM}`, "2bhk two bhk do bhk rate cost kitne", "indicative"],
    ["rate", "What is the rate per square foot?", `Indicative ₹${DEFAULT_RATE_PER_SQFT.toLocaleString("en-IN")} per sq ft on total area, plus development charge. ${CONFIRM}`, "psf per sqft foot rate bhav square", "indicative"],
    ["development", "What is the development charge?", "Indicative: ₹3 lakh for 1 RK and 1 BHK, ₹4 lakh for 2 BHK. The prices quoted here already include it.", "extra charges other hidden additional infrastructure", "indicative"],
    ["all-inclusive", "Is this the all-inclusive price? What is extra?", "The figure covers the flat and the development charge. GST, stamp duty and registration are extra. The sales manager gives a written cost sheet at site.", "total final package hidden charges box price all in cost sheet", "indicative"],
    ["discount", "Is there any discount or offer?", LATER("Offers change, and the best one is given at site. Shall I fix a visit for you?"), "offer scheme kam negotiate negotiation deal festival diwali chhoot last price", "ask"],
    ["floor-rise", "Is there a floor rise or extra for a better view?", LATER("The price can depend on the floor and view. Our sales manager will show you the exact figure."), "higher floor plc premium upar view charge", "ask"],
  ],
  Flats: [
    ["types", "Which flats do you have?", "1 RK, 1 BHK and 2 BHK. Tower 1 has 1 RK and 1 BHK. Tower 2 has 1 BHK and 2 BHK. Jodi (joined) flat options are also available.", "configuration bhk types kaun se flat options kya kya size"],
    ["sizes", "What are the flat sizes?", "Total area (RERA carpet in brackets):\n1 RK: 244 sq ft (212)\n1 BHK: 376 to 447 sq ft (320 to 396)\n2 BHK: 556 to 646 sq ft (481 to 581)", "area carpet square feet kitna bada big small built up sqft"],
    ["size-1rk", "How big is the 1 RK?", "Total 244 sq ft, RERA carpet 212 sq ft.\nLiving room 8'0\" x 13'9\"\nKitchen 7'0\" x 9'5\"\nToilet 7'0\" x 4'0\"", "1rk room size area dimension carpet"],
    ["size-1bhk-t1", "How big is the 1 BHK in Tower 1?", "Total 376 to 408 sq ft, RERA carpet 320 to 352 sq ft.\nLiving room 8'0\" x 13'9\"\nBedroom from 8'6\" x 9'5\" to 9'5\" x 11'10\"\nKitchen about 6'2\" x 9'5\"", "1bhk room size area dimension carpet bedroom hall kitchen"],
    ["size-1bhk-t2", "How big is the 1 BHK in Tower 2?", "Total 414 to 447 sq ft, RERA carpet 371 to 396 sq ft.\nLiving room 9'0\" x 14'0\"\nBedroom from 8'6\" x 10'0\" to 9'0\" x 10'6\"\nKitchen from 7'0\" x 10'0\" to 7'0\" x 10'6\"", "1bhk room size area dimension carpet bedroom hall kitchen bigger"],
    ["size-2bhk", "How big is the 2 BHK?", "Total 556 to 646 sq ft, RERA carpet 481 to 581 sq ft.\nLiving room about 9'0\" x 14'0\"\nBedrooms from 8'0\" x 10'6\"; the largest is 14'0\" x 12'6\"\nKitchen from 7'0\" x 9'6\"\nTwo toilets", "2bhk room size area dimension carpet bedroom hall kitchen"],
    ["carpet", "What is carpet area, and what is total area?", "RERA carpet is the area inside the flat's walls that you can use. Total area on our plans also adds the F.P./E.P. area, balcony and service slab. Always say which one you are quoting.", "difference usable built up super saleable rera carpet matlab"],
    ["balcony", "Is there a balcony?", "Some Tower 2 flats from the 3rd floor up have a balcony about 3'3\" to 3'6\" wide. Other flats have F.P./E.P. area instead. The sales manager will show which plan has one.", "gallery deck terrace balkani sit out"],
    ["jodi", "Can I join two flats? What is a jodi flat?", "Yes, jodi options are available: two flats next to each other, bought together for more space. The sales manager will show which ones can be joined.", "jodi combine merge 3bhk bigger large family joint two flats"],
    ["3bhk", "Do you have a 3 BHK?", "No separate 3 BHK. A jodi flat (two flats together) suits a family that needs that much space.", "3bhk three bedroom teen bhk 4bhk large"],
    ["bathrooms", "How many bathrooms are there?", "1 RK has one toilet. 1 BHK plans show a separate bath and toilet. 2 BHK has two, and the master bedroom has an attached bath.", "toilet washroom bath attached wc master"],
    ["ventilation", "Is there good light and ventilation?", "Yes. Cross-ventilated living areas in the 1 BHK, and large windows for natural light in the 2 BHK.", "hawa air sunlight window cross ventilation khidki"],
    ["kitchen", "What is the kitchen like?", "1 BHK homes have a dedicated kitchen utility space, with storage provisions planned in. Sizes range from about 6'2\" x 9'5\" to 7'0\" x 10'6\".", "platform modular utility storage rasoi"],
    ["vastu", "Are the flats Vastu friendly? Which way do they face?", LATER("Different flats face different ways. Our sales manager will show you the plan with directions."), "vaastu direction facing east west north south entrance disha", "ask"],
    ["fittings", "What fittings and finishes are included?", LATER("I'll have the full specification list shared with you at site."), "specification tiles flooring fitting paint door lift brand sanitary interior furnished semi", "ask"],
    ["available", "Is a certain flat or floor available?", "Availability changes every day, so please don't promise a flat on the phone. Say: \"Tell me the floor and size you prefer, and our closing manager will show you what is open when you visit.\"", "availability unit number khali vacant left stock inventory floor kaunsa bacha", "general"],
    ["sample", "Can I see a sample flat?", LATER("Please visit our site office. The team will show you the plans and the site."), "show flat ready demo dekhna model", "ask"],
  ],
  Project: [
    ["about", "What is Skyline Central Maxima?", "A residential and commercial project at Kalyanphata, Shil, Thane. Two towers with 1 RK, 1 BHK and 2 BHK homes, jodi options and road-facing shops.", "project details information kya hai batao naam name about introduction overview"],
    ["builder", "Who is the builder?", "The developer is M/s. Om Rajlaxmi Infra. Skyline is the strategic partner for the project.", "developer company owner kaun hai promoter skyline om rajlaxmi trust background"],
    ["builder-past", "What has the builder completed before?", LATER("Our sales manager will share the developer's profile and past work with you."), "previous projects experience track record history delivered reputation", "ask"],
    ["towers", "How many towers and floors are there?", "Two towers. Our flats list runs up to the 17th floor in both, and the final floor count is being confirmed with the developer.", "building height storey manzil tower wings kitne floor", "indicative"],
    ["flats-count", "How many flats are there in total?", "327 homes: 168 in Tower 1 and 159 in Tower 2. A typical floor has 10 flats.", "units total number per floor kitne flat density"],
    ["rera", "Is the project RERA approved?", "Yes, the RERA certificate is approved. The client can check any project on the MahaRERA website, maharera.maharashtra.gov.in.", "maharera registered legal approval approved certificate registration sarkari"],
    ["rera-no", "What is the RERA number?", LATER("I'll send you the RERA number and certificate through our sales manager."), "maharera number registration no certificate id", "ask"],
    ["possession", "When is possession?", "Indicative December 2032. The date in the RERA registration and the sale agreement is the final one.", "ready handover delivery kab milega date completion move in shift complete chabi", "indicative"],
    ["stage", "What is the construction status?", LATER("Work status changes every week. Come and see the site yourself, I can fix a visit today."), "work progress under construction kaam kitna hua started foundation", "ask"],
    ["ready", "Is it ready to move in?", "No, it is a new project with indicative possession in December 2032.", "ready possession shift immediately turant abhi rent", "indicative"],
    ["legal", "Is the title clear? Are the papers in order?", LATER("The RERA certificate is approved. Our sales manager will show you the title and approval papers at site."), "title documents oc cc commencement occupancy na land kagaz legal papers approval", "ask"],
    ["refuge", "Is there a refuge floor?", "Tower 1 has a refuge area on the 8th and 13th floors. Tower 2 details are being confirmed.", "fire safety refuge emergency"],
  ],
  Location: [
    ["where", "Where is the project? What is the address?", `Kalyanphata, Shil, Thane, near the Kalyan–Shilphata Road.\nMap: ${SITE_MAP_URL}`, "address location map kaha kahan hai jagah pata google direction landmark shilphata kalyan phata area"],
    ["reach", "How far are the main places?", `${travel}\nApproximate, from the brochure and road distance.`, "distance travel time duri kitna door connectivity far near commute"],
    ["station", "Which railway station is nearest?", `${placesIn("Rail")}\nBy road, approximate.`, "train local station diva mumbra dombivli kalyan railway central line harbour"],
    ["school", "Which schools are nearby?", `${placesIn("Education")}\nBy road, approximate.`, "school college education bacche children kids padhai"],
    ["hospital", "Which hospitals are nearby?", `${placesIn("Healthcare")}\nBy road, approximate.`, "hospital doctor medical clinic emergency aspatal health"],
    ["shopping", "Which malls and shops are nearby?", `${placesIn("Shopping")}\nBy road, approximate.`, "mall market dmart d mart grocery bazaar shopping lodha xperia kirana"],
    ["airport", "How far is the airport?", `${placesIn("Airport")} by road, approximate.`, "airport navi mumbai flight nmia panvel"],
    ["metro", "Is a metro coming nearby?", `${link("M12")} Please don't promise an opening date.`, "metro line 12 kalyan taloja mmrda station upcoming"],
    ["airoli", "What about the Airoli–Katai road?", `${link("ELV")} Please don't promise an opening date.`, "airoli katai naka tunnel elevated freeway road navi mumbai"],
    ["bullet", "Is the bullet train nearby?", link("HSR"), "bullet train high speed rail thane ahmedabad hsr"],
    ["offices", "How far are office areas like Mahape and Airoli?", "Mahape Business District: 18 min\nAiroli IT Parks: 22 min\nBrochure travel times, so traffic can change them.", "job work it park office company midc navi mumbai mahape airoli rabale"],
    ["growth", "Will the area grow? Is it good for investment?", "Metro Line 12, the Airoli–Katai road and the Kalyan–Shilphata corridor are all being built around this area. Tell the client about these works, but never promise a return or a resale price.", "investment appreciation future return roi profit resale value rate badhega growth", "general"],
    ["rent", "How much rent can I get?", LATER("Rent depends on the flat and the market at that time. Our sales manager can discuss it."), "rental income yield kiraya tenant bhada", "ask"],
    ["water", "How is the water supply?", LATER("I'll have our sales manager confirm the water arrangement for you."), "pani water tanker supply electricity bijli power backup", "ask"],
    ["bus", "Is there bus, auto or road transport?", "The site is about 1 minute from the Kalyan–Shilphata Road, a main road linking Kalyan, Dombivli, Thane and Navi Mumbai.", "bus auto rickshaw transport public road highway traffic"],
  ],
  Amenities: [
    ["amenities", "What amenities are there?", AMENITIES.join("\n"), "facilities suvidha club features kya kya milega clubhouse"],
    ["gym", "Is there a gym?", "Yes, a hi-tech gymnasium.", "gym fitness exercise workout"],
    ["kids", "Is there a play area for children?", "Yes, a kids play area. There is also a landscaped garden with seating and a gazebo.", "children play garden park bacche khelne"],
    ["jogging", "Is there a garden or a walking track?", "Yes, a landscaped garden, a jogging track, and a seating area with a gazebo.", "walk jogging garden senior citizen park green"],
    ["pool", "Is there a swimming pool or clubhouse?", "It is not on our amenities list, so don't promise it. We have a gym, kids play area, landscaped garden, jogging track and gazebo seating.", "swimming pool club house party hall banquet"],
    ["parking", "Is parking available? What does it cost?", LATER("I'll have our sales manager confirm the parking options and charges."), "car bike parking gaadi stilt podium garage", "ask"],
    ["security", "What about security?", LATER("I'll have our sales manager explain the security arrangements."), "cctv guard gate safety watchman intercom", "ask"],
    ["maintenance", "How much is the monthly maintenance?", LATER("The maintenance amount will be in your cost sheet. Our sales manager will explain it."), "monthly society charges maintenance outgoing deposit", "ask"],
  ],
  Shops: [
    ["shops", "Do you have shops or commercial space?", "Yes, road-facing retail spaces planned for visibility at a busy junction. They suit consultants, doctors and professional services.", "shop dukan retail office commercial showroom clinic business"],
    ["shop-price", "What are the shop price and size?", LATER("Shop sizes and prices are given by our sales manager. Which business is it for?"), "shop dukan rate price area commercial cost", "ask"],
  ],
  "Loan and charges": [
    ["loan", "Can I get a home loan?", "Most buyers use a home loan, and we have a loan person who helps with the bank process. Approval depends on the bank and the client's income papers.", "bank finance emi loan karz sbi hdfc approved", "general"],
    ["loan-amount", "How much loan can I get?", "General rule: banks lend up to about 90% of the value for loans up to ₹30 lakh, 80% up to ₹75 lakh, and 75% above that. The exact amount depends on income and credit score.", "percentage eligibility down payment ltv kitna loan income salary cibil", "general"],
    ["emi", "What will the EMI be?", "Rough guide at 8.5% for 20 years: about ₹870 a month for every ₹1 lakh of loan. So ₹30 lakh is about ₹26,000 a month. The bank confirms the real rate.", "monthly instalment installment kist interest emi calculator", "general"],
    ["loan-papers", "Which papers are needed for a loan?", "Usually PAN, Aadhaar, photos and 6 to 12 months of bank statements. Salaried: salary slips and Form 16. Self-employed: 2 to 3 years of IT returns and business proof.", "documents kagaz papers salary slip itr pan aadhaar", "general"],
    ["down-payment", "How much money do I need to start?", LATER("The booking amount is fixed by the sales manager. As a guide, plan for the part the bank does not fund, plus stamp duty and registration."), "booking amount token down payment advance pehle kitna initial", "ask"],
    ["gst", "Is GST extra?", "Yes. General rule for a flat under construction: 1% if it counts as affordable housing (value up to ₹45 lakh and within the size limit), otherwise 5%. The cost sheet shows the exact amount.", "gst tax extra percentage", "general"],
    ["stamp-duty", "What are stamp duty and registration?", "General rule: stamp duty in city areas near Thane is usually 7% (1% less for a woman buyer), and registration is 1% up to ₹30,000. Please confirm on the cost sheet, as rates can change.", "stamp duty registration charges government sarkari woman mahila", "general"],
    ["subsidy", "Is there a PMAY or government subsidy?", "It depends on the client's income, on whether they already own a home, and on the scheme rules at that time. Our loan person can check. Please don't promise it.", "pmay pradhan mantri awas yojana subsidy sarkari scheme", "general"],
    ["payment-plan", "What is the payment plan?", LATER("Our sales manager will explain the payment schedule with your cost sheet."), "clp construction linked schedule slab installment plan subvention payment", "ask"],
  ],
  Booking: [
    ["visit", "How do I fix a site visit?", "Ask for a day and time, then save the call as \"Site visit fixed\". The client gets a visit code to show at reception.", "site visit appointment aana dekhna kab milna code"],
    ["site-time", "What are the site office timings?", LATER("Tell me a time that suits you and I'll confirm it with the site team."), "timing open hours sunday office kab khula", "ask"],
    ["pickup", "Is there pick-up and drop for a visit?", LATER("Let me check with the site team and tell you."), "cab pickup drop car transport gaadi lene", "ask"],
    ["book-how", "How do I book a flat?", "Visit the site, choose the flat with the closing manager, then pay the booking amount and give your papers. The agreement is registered after that.", "booking process procedure steps kaise book", "general"],
    ["book-papers", "Which papers are needed to book?", "Usually PAN, Aadhaar, passport-size photos and a cheque or online payment for every buyer. The closing manager confirms the list.", "documents kyc pan aadhaar photo cheque kagaz", "general"],
    ["cancel", "What if I cancel after booking?", LATER("The cancellation terms are in the booking form and agreement. Our sales manager will explain them before you pay."), "cancel refund return money wapas cancellation", "ask"],
    ["nri", "Can an NRI buy here?", "General rule: yes, an NRI can buy a residential flat in India. Payment must come through an NRE, NRO or normal bank channel. The sales manager will guide them.", "nri abroad foreign dubai videsh", "general"],
    ["brochure", "Can you send a brochure on WhatsApp?", "Say yes and note it in the remark. Our sales manager will send the brochure and the map from the office number.", "whatsapp pdf photo video bhejo send details plan layout", "general"],
  ],
  Objections: [
    ["why", "Why should I buy here?", "1. The 1 RK has a low entry price, from about ₹27.4 lakh (indicative).\n2. 2 BHK homes are up to 646 sq ft total area.\n3. Jodi options and road-facing shops.\n4. Metro Line 12 and the Kalyan–Shilphata corridor are being built nearby.", "benefit advantage special usp reason kyu kyon fayda best", "indicative"],
    ["expensive", "It is too expensive for me.", "Ask their budget first. Then offer the smaller home: 1 RK from about ₹27.4 lakh, 1 BHK from about ₹40.6 lakh (indicative). Talk in monthly EMI, not in total price.", "mehnga costly budget kam expensive afford zyada", "indicative"],
    ["far", "It is too far.", "Ask where they work. Mahape is about 18 min and Airoli about 22 min by the brochure, and the main Kalyan–Shilphata Road is 1 minute away. Offer a visit so they can check the travel themselves.", "door dur far distance remote outside"],
    ["late-possession", "Possession is too late.", "Accept it honestly: it is indicative December 2032. Talk about choosing the flat they like from the plans. If they need a home now, note it and close politely.", "late delay wait 2032 der long time", "indicative"],
    ["compare", "How are you different from other projects nearby?", "Never speak badly of another project. Say what we have: a low 1 RK entry price, jodi flats, road-facing shops and the Metro Line 12 corridor. Some others offer earlier possession, so accept that if the client says it.", "competition competitor other project dusra compare better haware lotus arihant provident lodha", "general"],
    ...COMPETITORS.map((item, index): Row => [`rival-${index}`, `What about ${item.name}?`, `Published price: ${item.price}\nPossession: ${item.possession}\nTheir strong point: ${item.edge}\nPublic figures, mostly on carpet area, so not a like-for-like comparison. For your own reference; don't quote it as fact.`, "competitor other project compare difference", "indicative"]),
    ["thinking", "I will think about it.", "Ask what is on their mind: price, distance or possession. Answer that one thing, offer a visit without any commitment, then save a follow-up with a date.", "sochna sochenge later baad family discuss busy", "general"],
    ["just-looking", "I am not interested.", "Thank them politely. Ask once if someone in the family is looking. Then save the call as Lost with the reason.", "nahi chahiye not interested no mat karo call", "general"],
    ["who-gave", "Where did you get my number?", "Say: \"You or someone you know had asked about homes in this area. If you don't want calls, I'll note it right now.\" Then save the call as Lost.", "number kaha se mila spam dnd kisne diya privacy", "general"],
  ],
};

export const BUILT_IN_FAQS: Faq[] = FAQ_TOPICS.flatMap(topic => rows[topic].map(([key, question, answer, keywords, status = "on_file"]) => ({ key, topic, question, answer, keywords, status })));

/** Built-in answers with the office's own on top. A saved answer replaces the built-in one with the same key. */
export function mergeFaqs(saved: SavedFaq[]): Faq[] {
  const own = new Map(saved.filter(item => item.key).map(item => [item.key!, item]));
  const extra = saved.filter(item => !item.key).map(({ id, topic, question, answer, keywords }): Faq => ({ key: `own-${id}`, topic, question, answer, keywords, status: "on_file" }));
  return [...extra, ...BUILT_IN_FAQS.map((item): Faq => { const change = own.get(item.key); return change ? { ...item, question: change.question, answer: change.answer, keywords: `${item.keywords} ${change.keywords}`, status: "on_file" } : item; })];
}

// Search --------------------------------------------------------------------
const FILLER = new Set("a an the is are was i me my we you your it this that of to in on at for and or do does did can will what whats which how much many there any have has with from be if so please tell about sir madam ji hai he h hain ka ki ke ko kya kia kitna kitne kitni kaise kab kahan kaha me mein mai se par pe aur ya koi mujhe muje hoga hogi rahega milega milegi chahiye bata batao batana karna sakta sakte iska iski wala wali bhi to toh na".split(" "));
/** Everyday words, in English or Hindi, that mean the same thing here. */
const SAME: Record<string, string> = { paisa: "price", paise: "price", daam: "price", dam: "price", kimat: "price", keemat: "price", cost: "price", rate: "price", bhav: "price", amount: "price", flat: "flats", ghar: "flats", makan: "flats", home: "flats", dukan: "shop", dukaan: "shop", gadi: "parking", gaadi: "parking", car: "parking", bike: "parking", pani: "water", paani: "water", bijli: "electricity", skool: "school", iskool: "school", aspatal: "hospital", kiraya: "rent", bhada: "rent", kist: "emi", installment: "emi", mehnga: "expensive", mehenga: "expensive", mahanga: "expensive", dur: "far", door: "far", chabi: "possession", kabza: "possession", handover: "possession", makaan: "flats", manzil: "floor", mala: "floor", bilder: "builder", vastu: "vastu", vaastu: "vastu", refund: "cancel", wapas: "cancel", jim: "gym", jym: "gym" };
/** What a bare question word most likely asks: "kitne ka hai" is the price, "kab" is possession. */
const BARE: Record<string, string> = { kitna: "price", kitne: "price", kitni: "price", much: "price", kab: "possession", when: "possession", kahan: "address", kaha: "address", where: "address" };

/** Folds spellings that sound alike, so "posesion", "parkng" and "gaadi" still land. */
function sound(word: string) {
  return word.replace(/ph/g, "f").replace(/ee|ii/g, "i").replace(/oo|uu/g, "u").replace(/aa/g, "a").replace(/z/g, "j").replace(/w/g, "v").replace(/c(?=[eiy])/g, "s").replace(/ck|c|q/g, "k").replace(/(.)\1+/g, "$1");
}
function words(text: string) {
  return text.toLowerCase().replace(/(\d)\s*(bhk|rk|bedroom)/g, "$1$2").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
}
function pairs(word: string) {
  const padded = `^${word}$`;
  return Array.from({ length: padded.length - 1 }, (_, index) => padded.slice(index, index + 2));
}
/** How alike two words are, 0 to 1. */
function alike(a: string, b: string) {
  if (a === b) return 1;
  const short = Math.min(a.length, b.length);
  if (/\d/.test(a) || /\d/.test(b)) return 0;
  if (short >= 3 && (a.startsWith(b) || b.startsWith(a))) return 0.88;
  if (short >= 4 && (a.includes(b) || b.includes(a))) return 0.7;
  const left = pairs(a), right = pairs(b);
  const rest = [...right];
  let hits = 0;
  for (const pair of left) { const at = rest.indexOf(pair); if (at >= 0) { hits += 1; rest.splice(at, 1); } }
  return (2 * hits) / (left.length + right.length);
}

type Indexed = { faq: Faq; question: string[]; keywords: string[]; answer: string[] };
export function indexFaqs(faqs: Faq[]) {
  const fold = (text: string) => [...new Set(words(text).filter(word => !FILLER.has(word)).flatMap(word => SAME[word] ? [sound(word), sound(SAME[word])] : [sound(word)]))];
  const items: Indexed[] = faqs.map(faq => ({ faq, question: fold(faq.question), keywords: fold(`${faq.keywords} ${faq.topic}`), answer: fold(faq.answer) }));
  const seen = new Map<string, number>();
  for (const item of items) for (const word of new Set([...item.question, ...item.keywords])) seen.set(word, (seen.get(word) ?? 0) + 1);
  return { items, seen };
}

/** Always returns something: the best matches first, and `sure` says whether the top one is a real match or only a guess. */
export function searchFaqs({ items, seen }: ReturnType<typeof indexFaqs>, query: string, limit = 6): { results: Faq[]; sure: boolean } {
  const typed = words(query);
  if (!typed.length) return { results: [], sure: true };
  const useful = typed.filter(word => !FILLER.has(word));
  const bare = typed.filter(word => BARE[word]).map(word => BARE[word]!);
  const asked = (useful.length ? useful : bare.length ? bare : typed).map(word => sound(SAME[word] ?? word));
  const rarity = (word: string) => 1 + Math.log(items.length / (1 + (seen.get(word) ?? 0)));
  const best = (word: string, pool: string[]) => pool.reduce((top, other) => Math.max(top, alike(word, other)), 0);
  const scored = items.map(item => {
    let score = 0, strongest = 0;
    for (const word of asked) {
      const inQuestion = best(word, item.question), inKeywords = best(word, item.keywords), inAnswer = best(word, item.answer);
      // Squared, so a near miss counts far less than a real match but never nothing.
      score += rarity(word) * Math.max(1.25 * inQuestion ** 2, inKeywords ** 2, 0.55 * inAnswer ** 2);
      strongest = Math.max(strongest, inQuestion, inKeywords, inAnswer * 0.9);
    }
    return { faq: item.faq, score, strongest };
  }).sort((a, b) => b.score - a.score);
  return { results: scored.slice(0, limit).map(item => item.faq), sure: (scored[0]?.strongest ?? 0) >= 0.6 };
}
