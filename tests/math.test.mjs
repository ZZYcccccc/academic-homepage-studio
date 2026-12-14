import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import katex from "../assets/katex/katex.min.js";
import { publicFiles } from "../tools/export.mjs";

const read = name => readFileSync(new URL("../assets/" + name, import.meta.url), "utf8");
const { marked, resourceMath } = runInNewContext(read("marked.umd.js") + "\n" + read("math.js") +
  "\n;({ marked, resourceMath })");
function formulas(source) {
  const result = [];
  marked.walkTokens(resourceMath.lexer(source), t => { if (t.type === "math") result.push(t); });
  return result;
}
const render = token => katex.renderToString(token.text, resourceMath.options(token.display));

test("Markdown math retains exact source through bilingual text, lists, tables and emphasis", () => {
  const inline = String.raw`$x_i^2 + y_i^2 = \frac{a_b}{c_d}$`;
  const block = String.raw`$$
\begin{aligned}
\int_0^1 x^2\,dx &= \lim_{n\to\infty}\sum_{i=1}^n \frac{i^2}{n^3}\\
                  &= \frac{1}{3}
\end{aligned}
$$`;
  const pairs = formulas("行内 **" + inline + "** and $x+y$。\n" + block +
    "\n\n- $y_1$\n- $y_2$\n\n| 式 |\n| --- |\n| $x^2$ |\n");
  assert.deepEqual(pairs.map(t => t.code || t.raw), [inline, "$x+y$", block, "$y_1$", "$y_2$", "$x^2$"]);
  assert.deepEqual(pairs.map(t => t.display), [false, false, true, false, false, false]);
  for (const token of pairs) {
    const output = render(token);
    assert.match(output, /<annotation encoding="application\/x-tex">/);
    assert.equal(output.includes('class="katex-display"'), token.display);
  }
});

test("escaped dollars, prices, inline and fenced code stay literal", () => {
  const input = [
    String.raw`\$x\$ and \$20, prices $5 and $10.`,
    "`$code$`",
    "~~~tex\n$$z$$\n~~~",
    "    $indented$",
    String.raw`中文 $a+\text{\$50}$。`
  ].join("\n\n");
  assert.deepEqual(formulas(input).map(t => t.raw), [String.raw`$a+\text{\$50}$`]);
});

test("matrix, roots, limits, sums, integrals and nested aligned rows render offline", () => {
  for (const body of [
    String.raw`A = \begin{bmatrix}1&2\\3&4\end{bmatrix}`,
    String.raw`\sqrt{a^2+b^2}=\sqrt[3]{c}`,
    String.raw`\lim_{x\to0}\frac{\sin x}{x}=1`,
    String.raw`\int_0^1\sum_{i=1}^n f_i(x)\,dx`,
    String.raw`\begin{aligned}a&=b+c\\&=d\end{aligned}`
  ]) {
    const [token] = formulas("$$" + body + "$$");
    assert.equal(token.text, body);
    assert.match(render(token), /katex-html/);
  }
});

test("incomplete and invalid TeX are isolated from later formulas and Markdown", () => {
  const [bad, missing, next] = formulas("$\\frac{1}{$\n\n$$x^2\n\nAfter **$y$**.");
  assert.throws(() => render(bad), /parse error/i);
  assert.equal(missing.missing, true);
  assert.equal(missing.code || missing.raw, "$$x^2");
  assert.match(render(next), /katex-html/);
  assert.throws(() => render(formulas("$\\unknowncommand$")[0]), /Undefined control sequence/);
});

test("untrusted expressions cannot request images, add HTML or persist macros", () => {
  for (const input of [String.raw`\includegraphics{https://example.org/x}`,
    String.raw`\href{https://example.org/}{x}`, String.raw`\htmlId{remote}{x}`]) {
    assert.doesNotMatch(render(formulas("$" + input + "$")[0]), /<(img|a)\b|id="remote"/);
  }
  render(formulas("$\\gdef\\foo{42}\\foo$")[0]);
  assert.throws(() => render(formulas("$\\foo$")[0]), /Undefined control sequence/);
  assert.throws(() => render(formulas("$\\def\\loop{\\loop}\\loop$")[0]), /Too many expansions/);
});

test("public and offline bundles include the renderer, license and embedded WOFF2 fonts", () => {
  const files = publicFiles({
    profile: {}, education: [], experience: [], socialLinks: {}, teaching: [], studentGroups: [],
    publications: [], paperSearch: {}, newsItems: [], resources: [], resourceCategories: {}
  });
  for (const file of ["math.js", "katex/katex.min.css", "katex/katex.min.js", "katex/LICENSE.txt"]) {
    assert.ok(files.has("assets/" + file));
  }
  const css = read("katex/katex.min.css");
  assert.doesNotMatch(css, /url\((?!data:font\/woff2;base64,)/);
  const fonts = [...css.matchAll(/url\(data:font\/woff2;base64,([^)]+)\)/g)];
  assert.ok(fonts.length >= 15);
  for (const [, data] of fonts) assert.equal(Buffer.from(data, "base64").subarray(0, 4).toString(), "wOF2");
});
