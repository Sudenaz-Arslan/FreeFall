import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
// Sahne panosu bu dosyayi fetch("/agent-thoughts.json") ile okuyacak
const PATH = process.env.THOUGHTS_PATH ?? "../packages/nextjs/public/agent-thoughts.json";
const log = [];
export const agents = {};
export const stats = { attempts: 0, sold: 0, missed: 0, lastConfirmMs: 0 };
const push = (line) => { log.unshift({ t: Date.now(), line }); log.length = Math.min(log.length, 30); console.log(line); };
export function say(a, thought, important = false) {
    a.thought = thought;
    if (important)
        push(`${a.emoji} ${a.name}: ${thought}`);
}
export const note = push;
let last = 0;
export function flush(block, listings) {
    if (Date.now() - last < 250)
        return;
    last = Date.now();
    try {
        mkdirSync(dirname(PATH), { recursive: true });
        writeFileSync(PATH, JSON.stringify({ updatedAt: last, block: block.toString(), agents: Object.values(agents), stats, listings, log }, null, 2));
    }
    catch (e) {
        console.error("thoughts dosyasi yazilamadi:", e.message);
    }
}
