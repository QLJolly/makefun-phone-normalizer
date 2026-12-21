import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// Calling code -> [has trunk 0, allowed national lengths]
const TABLE: Record<string, [boolean, number[]]> = {
  "1": [false, [10]],
  "20": [true, [8, 9, 10]],
  "27": [true, [9]],
  "30": [false, [10]],
  "31": [true, [9]],
  "32": [true, [8, 9]],
  "33": [true, [9]],
  "34": [false, [9]],
  "39": [false, [6, 7, 8, 9, 10, 11]],
  "40": [true, [9]],
  "41": [true, [9]],
  "44": [true, [9, 10]],
  "45": [false, [8]],
  "46": [true, [7, 8, 9]],
  "47": [false, [8]],
  "48": [false, [9]],
  "49": [true, [6, 7, 8, 9, 10, 11]],
  "51": [true, [8, 9]],
  "52": [false, [10]],
  "55": [true, [10, 11]],
  "56": [false, [9]],
  "60": [true, [8, 9, 10]],
  "61": [true, [9]],
  "64": [true, [8, 9, 10]],
  "65": [false, [8]],
  "66": [true, [8, 9]],
  "81": [true, [9, 10]],
  "82": [true, [8, 9, 10]],
  "84": [true, [9, 10]],
  "86": [true, [10, 11]],
  "90": [true, [10]],
  "91": [true, [10]],
  "92": [true, [9, 10]],
  "94": [true, [9]],
  "212": [true, [9]],
  "234": [true, [8, 10]],
  "254": [true, [9]],
  "351": [false, [9]],
  "353": [true, [7, 8, 9]],
  "380": [true, [9]],
  "420": [false, [9]],
  "852": [false, [8]],
  "886": [true, [8, 9]],
  "966": [true, [9]],
  "971": [true, [8, 9]],
  "972": [true, [8, 9]],
};

const EXT = /^(?:extension|ext\.?|x|#)[ \t]*[0-9]{1,6}[ \t]*$/i;
// Length bitmask per code, built once so the hot path is one AND.
const MASK: Record<string, number> = {};
for (const code in TABLE) {
  let m = 0;
  for (const len of TABLE[code][1]) m |= 1 << len;
  MASK[code] = m;
}

function normalize(line: string): string {
  // Step 1: extension tail
  let end = line.length;
  for (let i = 0; i < line.length; i++) {
    const c = line.charCodeAt(i);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 35) {
      if (!EXT.test(line.slice(i))) return "INVALID";
      end = i;
      break;
    }
  }
  // Step 2: characters (char codes: digits, +, or noise 9/32/40/41/45/46/47)
  let digits = "";
  let plus = false;
  for (let i = 0; i < end; i++) {
    const c = line.charCodeAt(i);
    if (c >= 48 && c <= 57) digits += line[i];
    else if (c === 43) {
      if (plus || digits.length > 0) return "INVALID";
      plus = true;
    } else if (c !== 9 && c !== 32 && c !== 40 && c !== 41 && c !== 45 && c !== 46 && c !== 47)
      return "INVALID";
  }
  if (digits.length === 0) return "INVALID";
  // Step 3: international prefix
  let rest: string;
  if (plus) rest = digits;
  else if (digits.startsWith("00")) rest = digits.slice(2);
  else if (digits.startsWith("011")) rest = digits.slice(3);
  else if (digits[0] === "0") return "INVALID";
  else if (digits.length === 10 && digits[0] >= "2" && digits[0] <= "9")
    return "+1" + digits;
  else rest = digits;
  // Step 4: calling code (no code is a prefix of another)
  let code = "";
  for (const len of [3, 2, 1]) {
    const cand = rest.slice(0, len);
    if (cand.length === len && TABLE[cand]) { code = cand; break; }
  }
  if (!code) return "INVALID";
  let national = rest.slice(code.length);
  // Step 5: trunk prefix
  if (TABLE[code][0] && national.charCodeAt(0) === 48) national = national.slice(1);
  // Step 6: national number
  if (!(MASK[code] & (1 << national.length))) return "INVALID";
  if (national[0] === "0" && code !== "39") return "INVALID";
  if (code === "1" && (national[0] < "2" || national[0] > "9")) return "INVALID";
  return "+" + code + national;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
for (const name of readdirSync(inDir)) {
  if (!name.endsWith(".in")) continue;
  const text = readFileSync(join(inDir, name), "utf8");
  const lines = text.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  const out = lines.map((l) => normalize(l.endsWith("\r") ? l.slice(0, -1) : l));
  writeFileSync(join(outDir, name.slice(0, -3) + ".out"), out.join("\n") + (out.length ? "\n" : ""));
}
