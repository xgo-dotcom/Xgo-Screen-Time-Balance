"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = __dirname;
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log("FAIL:", name); } }
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const readme = fs.readFileSync(path.join(dir, "README.md"), "utf8");

// Exactly 9 files
const expected = ["index.html","README.md","test.js","LICENSE","CODEOWNERS","CONTRIBUTING.md","BRANCH-PROTECTION.md","CODE_OF_CONDUCT.md","icon.webp"];
const actual = fs.readdirSync(dir).filter(f => fs.statSync(path.join(dir, f)).isFile()).sort();
ok(JSON.stringify(actual) === JSON.stringify([...expected].sort()), "exactly 9 files: " + actual.join(","));
expected.forEach(f => ok(fs.existsSync(path.join(dir, f)), "exists " + f));
const lic = fs.readFileSync(path.join(dir, "LICENSE"), "utf8");
ok(/All Rights Reserved/.test(lic) && /Joel Garland/.test(lic) && /2026/.test(lic), "licence ARR Joel 2026");
ok(!/MIT License|Apache License/.test(lic), "licence not permissive");
ok(fs.readFileSync(path.join(dir,"CODEOWNERS"),"utf8").includes("* @mrj101-dotcom"), "codeowners Joel");
const contrib = fs.readFileSync(path.join(dir,"CONTRIBUTING.md"),"utf8");
ok(/permission/i.test(contrib) && /pull request/i.test(contrib) && /Joel merges/i.test(contrib), "contributing ask-first PR Joel-merges");
ok(/Screen Time Balance/.test(contrib), "contributing renamed");
ok(/ask first/i.test(contrib) && /open an issue/i.test(contrib), "contributing ask-first open issue");
ok(!/Speck Cipher|Crypto Shield/.test(contrib + readme + html), "no leftover sibling branding");
ok(fs.readFileSync(path.join(dir,"BRANCH-PROTECTION.md"),"utf8").includes("main"), "branch protection doc");
ok(fs.readFileSync(path.join(dir,"CODE_OF_CONDUCT.md"),"utf8").length > 100, "code of conduct present");

// Safety: no network / eval / external resources
["fetch(","XMLHttpRequest","WebSocket","eval(","http://","<script src","@import","url(http"]
  .forEach(s => ok(!html.includes(s), "no " + s));
ok(!html.replace(/href="https:\/\/(?:buy\.stripe\.com|checkout\.stripe\.com|www\.paypal\.com)\/[^"]+"/g, 'href=""').includes("https://"), "no https:// except Stripe/PayPal subscription links");
ok(!/<link(?![^>]*href="data:image\/webp;base64,)[^>]*>/.test(html), "no external links (embedded favicon only)");
ok(html.includes("localStorage"), "localStorage only persistence");
ok(!/getUserMedia|geolocation|Notification\.|serviceWorker/.test(html), "no device APIs / monitoring hooks");

// Title, version, price, honest limits
ok(html.includes("<title>Xgo Screen Time Balance v1000.0</title>"), "title v1000.0");
ok(html.includes("v1000.0"), "version label");
ok(html.includes("A$20/month") && readme.includes("A$20/month"), "A$20/month in app and readme");
["Manual entry only","does not track device","no tracking","monitoring","No accounts","not medical advice","localStorage only"]
  .forEach(s => ok(html.toLowerCase().includes(s.toLowerCase()), "honest limit: " + s));
["Manual entry only","does not track","no tracking","not medical advice","All Rights Reserved"]
  .forEach(s => ok(readme.toLowerCase().includes(s.toLowerCase()), "readme honest: " + s));
ok(html.includes("© 2026 Joel Garland / Xgo"), "copyright footer");

// Pages + rail
["home","entry","chart","balance","goals","export","settings"]
  .forEach(p => { ok(html.includes('id="page-'+p+'"'), "page " + p); ok(html.includes('data-page="'+p+'"'), "rail " + p); });
ok(html.includes('class="rail"') && /overflow-y:auto/.test(html), "left scrolling rail");
ok(html.includes("padding-left:64px"), "body offset for rail");
ok(html.includes('name="viewport"') && html.includes("width=device-width"), "viewport meta");
ok(/max-width:480px/.test(html), "phone media query");
ok(html.includes("aria-current"), "aria-current rail");
ok(html.includes("Local/offline-first privacy"), "privacy note");
ok(html.includes("data stays on this device"), "data stays on device");
ok(html.includes("overflow-x:hidden") && html.includes("max-width:100%"), "no-overflow guard");
ok(html.includes(":focus-visible"), "focus visible");
ok(html.includes("prefers-reduced-motion"), "reduced motion");
ok(readme.includes("## New specifications v1000.0"), "readme spec section");
ok(readme.includes("guide.png") && readme.includes("promo.mp4"), "readme guide+promo");
ok(readme.includes("moelzy merges"), "readme permission rules");

// Controls present
["entryGrid","weekChart","catChart","dayTable","tipsBox","goalInput","saveGoal","goalBar","goalOut","exportBox","refreshExport","copyExport","downloadExport","resetAll","clearBtn","sampleBtn","sampleBtnHome","textSize","homeStats","chartStats"]
  .forEach(id => ok(html.includes('id="'+id+'"'), "control #" + id));
ok((html.match(/addEventListener/g) || []).length >= 10, "event listeners wired");
ok(html.includes("data-goto"), "goto buttons wired");
ok(html.includes("data-goal"), "quick goal buttons");
ok(/class="chart"/.test(html) && html.includes("bar-wrap"), "plain HTML/CSS chart markup");
ok(!/chart\.js|d3|canvas/i.test(html.replace(/canvas,svg/g,"").replace(/data:image\/webp;base64,[A-Za-z0-9+/=]+/g,"")), "no chart library / canvas");

// Extract and run pure logic
const script = html.split("<script>")[1].split("</script>")[0];
const logic = script.split("var state=")[0];
const sandbox = { console };
vm.runInNewContext(logic + "\nthis.__={DAYS,DAY_NAMES,CATEGORIES,DEFAULT_GOAL,clampMinutes,emptyWeek,sampleWeek,dayTotal,dailyTotals,weekTotal,categoryTotal,categoryTotals,dailyAverage,activeDays,activeAverage,maxDay,minActiveDay,topCategory,categoryShare,formatMinutes,chartHeights,goalStatus,balanceTips,exportData};", sandbox);
const L = sandbox.__;

ok(L.DAYS.length === 7 && L.DAYS[0] === "Mon" && L.DAYS[6] === "Sun", "7 days Mon-Sun");
ok(L.DAY_NAMES.length === 7 && L.DAY_NAMES[0] === "Monday", "7 day names");
ok(L.CATEGORIES.length === 6, "6 categories");
["Work","Social","Video","Games","Learning","Other"].forEach(n =>
  ok(L.CATEGORIES.some(c => c.name === n), "category " + n));
L.CATEGORIES.forEach(c => ok(!!c.id && !!c.color, "category sane " + c.id));
ok(L.DEFAULT_GOAL === 240, "default goal 240");

ok(L.clampMinutes(-5) === 0, "clamp negative");
ok(L.clampMinutes(9999) === 1440, "clamp over day");
ok(L.clampMinutes("abc") === 0, "clamp NaN");
ok(L.clampMinutes(61.6) === 62, "clamp rounds");
ok(L.clampMinutes("") === 0, "clamp empty");

const empty = L.emptyWeek();
ok(L.weekTotal(empty) === 0 && L.dailyAverage(empty) === 0, "empty week zero");
ok(L.dailyTotals(empty).length === 7 && L.dailyTotals(empty).every(t => t === 0), "empty daily totals");
ok(L.activeDays(empty) === 0 && L.activeAverage(empty) === 0, "empty active days");
ok(L.chartHeights(empty).every(h => h === 0), "empty chart heights zero");
ok(L.balanceTips(empty, 240).length === 1, "empty tips prompt entry");
ok(L.topCategory(empty).minutes === 0, "empty top category zero");
ok(L.categoryShare(empty, "work") === 0, "empty share zero-safe");

const sample = L.sampleWeek();
ok(L.dayTotal(sample, "Mon") === 330, "sample Mon total 330");
ok(L.dayTotal(sample, "Sat") === 440, "sample Sat total 440");
ok(L.weekTotal(sample) === 2535, "sample week total 2535");
ok(L.dailyTotals(sample).reduce((a,b)=>a+b,0) === L.weekTotal(sample), "daily totals sum to week");
ok(L.categoryTotal(sample, "work") === 935, "sample work total");
const ct = L.categoryTotals(sample);
ok(Object.values(ct).reduce((a,b)=>a+b,0) === L.weekTotal(sample), "category totals sum to week");
ok(L.dailyAverage(sample) === Math.round(2535/7), "daily average maths");
ok(L.activeDays(sample) === 7, "sample 7 active days");
ok(L.activeAverage(sample) === L.dailyAverage(sample), "active average full week");
ok(L.maxDay(sample).day === "Sat" && L.maxDay(sample).minutes === 440, "max day Sat");
ok(L.minActiveDay(sample).day === "Sun", "min active day Sun");
ok(L.topCategory(sample).id === "work", "top category work");
ok(L.categoryShare(sample, "work") === Math.round(935/2535*100), "category share maths");
const heights = L.chartHeights(sample);
ok(heights.length === 7 && Math.max(...heights) === 100, "chart max bar 100%");
ok(heights[5] === 100 && heights[0] === Math.round(330/440*100), "chart heights proportional");
ok(heights.every(h => h >= 0 && h <= 100), "chart heights in range");

// Editing inputs changes totals/chart (simulates typing)
const edited = L.emptyWeek();
edited.Mon.work = 120; edited.Mon.social = 30;
ok(L.dayTotal(edited, "Mon") === 150, "edited day total");
edited.Tue.video = 300;
ok(L.weekTotal(edited) === 450, "edited week total");
ok(L.chartHeights(edited)[1] === 100 && L.chartHeights(edited)[0] === 50, "chart updates from inputs");
ok(L.topCategory(edited).id === "video", "top category updates");

ok(L.formatMinutes(0) === "0 min", "format 0");
ok(L.formatMinutes(45) === "45 min", "format minutes");
ok(L.formatMinutes(60) === "1 hr", "format hour");
ok(L.formatMinutes(150) === "2 hr 30 min", "format hr+min");

const gs = L.goalStatus(sample, 240);
ok(gs.overDays === 7 && gs.underDays === 0, "goal over days sample");
ok(gs.percentOfGoal === Math.round(L.dailyAverage(sample)/240*100), "goal percent maths");
const gs2 = L.goalStatus(edited, 200);
ok(gs2.overDays === 1 && gs2.underDays === 1, "goal over/under edited");
ok(L.goalStatus(sample, 0).percentOfGoal === 0, "goal zero safe");

const tips = L.balanceTips(sample, 240);
ok(tips.length >= 4, "sample tips generated");
ok(tips.some(t => /Work/.test(t)), "tip names top category");
ok(tips.some(t => /over your/.test(t)), "tip mentions over limit");
ok(tips.some(t => /Sat/.test(t)), "tip mentions heaviest day");
ok(!tips.some(t => /diagnos|disease|treatment/i.test(t)), "tips make no medical claims");

const exp = L.exportData(sample, 240);
ok(exp.app === "Xgo Screen Time Balance" && exp.version === "v1000.0", "export identity");
ok(exp.manualEntryOnly === true, "export manual flag");
ok(exp.weekTotalMinutes === 2535 && exp.dailyTotals.length === 7, "export totals");
ok(JSON.parse(JSON.stringify(exp)).goalDailyMinutes === 240, "export JSON round-trips");

/* Xgo style + picture guide */
ok(html.includes("xgo-watermark"), "style: watermark");
ok((html.match(/data:image\/webp;base64,/g)||[]).length >= 2, "style: embedded icon data URI (favicon + watermark)");
ok(html.includes("AI-generated illustration"), "style: AI-generated illustration label");
ok(html.includes("xgo-diagram"), "style: diagram");
ok(html.includes("How it works — picture guide"), "style: picture guide");
ok(html.includes("Set daily limit") && html.includes("Review balance"), "style: diagram steps");
ok(html.includes("font-size:15.5px"), "style: smaller clearer font 15.5px");

console.log(`\n${pass}/${pass+fail} tests pass`);
process.exit(fail ? 1 : 0);
