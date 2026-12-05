const reels = require("./reels-data.cjs");
const D = __dirname.split(String.fromCharCode(92)).join("/") + "/tts";
const jobs = [];
for (const r of reels) r.segs.forEach((s, i) => jobs.push({ out: `${D}/${r.id}-${i}.wav`, text: s.say, voice: "Pablo", rate: "+6%" }));
require("fs").writeFileSync(D + "/jobs.json", JSON.stringify(jobs));
console.log(jobs.length);
