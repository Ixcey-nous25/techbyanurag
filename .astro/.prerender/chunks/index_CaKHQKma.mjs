import { t as __exportAll } from "./rolldown-runtime_D3KUYPsf.mjs";
import { S as addAttribute, _ as renderTemplate, l as renderComponent, v as maybeRenderHead } from "./server_CYv7wWA5.mjs";
import { a as renderScript, n as $$SiteHeader, o as createAstro, r as $$BaseLayout, s as createComponent, t as $$SiteFooter } from "./SiteFooter_Dx6J8yQD.mjs";
// src/components/VulnCanvas.astro
createAstro("https://techbyanurag.me");
var $$VulnCanvas = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$VulnCanvas;
	const defaultNodes = [
		{
			id: "auth",
			label: "Auth bypass",
			severity: "critical"
		},
		{
			id: "idor",
			label: "IDOR",
			severity: "high"
		},
		{
			id: "xss",
			label: "Stored XSS",
			severity: "medium"
		},
		{
			id: "rce",
			label: "RCE chain",
			severity: "critical"
		},
		{
			id: "ssrf",
			label: "SSRF",
			severity: "high"
		},
		{
			id: "ratelimit",
			label: "Rate-limit bypass",
			severity: "low"
		},
		{
			id: "saml",
			label: "SAML flaw",
			severity: "critical"
		},
		{
			id: "traversal",
			label: "Path traversal",
			severity: "high"
		}
	];
	const { nodes = defaultNodes } = Astro.props;
	return renderTemplate`${maybeRenderHead($$result)}<div id="vuln-canvas-wrap" class="relative h-[420px] w-full overflow-hidden rounded-xl border border-ink-700/80 bg-ink-900/70 sm:h-[520px]"><canvas id="vuln-canvas" class="block h-full w-full"${addAttribute(JSON.stringify(nodes), "data-nodes")}></canvas><div class="pointer-events-none absolute left-4 top-4"><p class="font-mono text-xs text-slate-500">vulnerability graph — drag to rotate · scroll to zoom</p></div><div class="absolute bottom-4 left-4 flex flex-wrap gap-3">${Object.entries({
		critical: "#f87171",
		high: "#fbbf24",
		medium: "#22d3ee",
		low: "#34d399"
	}).map(([name, color]) => renderTemplate`<span class="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400"><span class="h-2 w-2 rounded-full"${addAttribute(`background:${color}`, "style")}></span>${name}</span>`)}</div><div id="vuln-tooltip" class="pointer-events-none absolute hidden rounded-md border border-mint-500/40 bg-ink-950/95 px-3 py-1.5 font-mono text-xs text-mint-300 shadow-lg"></div></div>${renderScript($$result, "/src/components/VulnCanvas.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/components/VulnCanvas.astro", void 0);
// src/pages/labs/index.astro
var labs_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Index,
	file: () => $$file,
	url: () => $$url
});
var $$Index = createComponent(($$result, $$props, $$slots) => {
	return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, {
		"title": "Labs — Anurag Network",
		"description": "Interactive 3D vulnerability breakdowns and research tooling."
	}, { "default": ($$result) => renderTemplate`${renderComponent($$result, "SiteHeader", $$SiteHeader, {})}${maybeRenderHead($$result)}<main class="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24"><p class="font-mono text-xs text-mint-400">// labs — subdomain-ready module</p><h1 class="mt-2 font-display text-3xl font-600 text-slate-50 sm:text-4xl">Vulnerability <span class="text-glow text-mint-400">breakdowns</span></h1><p class="mt-3 max-w-xl text-sm text-slate-400">An interactive graph of recent findings. Drag to rotate the cluster, scroll to zoom, and hover any node for its classification. This module is wired for its own subdomain (labs.techbyanurag.me) and can be pointed there without touching the main site.</p><div class="mt-10">${renderComponent($$result, "VulnCanvas", $$VulnCanvas, {})}</div><div class="mt-10 grid gap-4 sm:grid-cols-3">${[
		{
			t: "Chain analysis",
			d: "Each node maps to a write-up showing how individual flaws combine into real impact."
		},
		{
			t: "Live tooling",
			d: "Future builds will pipe scan output straight into this graph as it happens."
		},
		{
			t: "Standalone deploy",
			d: "The canvas ships as a self-contained module ready for its own subdomain."
		}
	].map((c) => renderTemplate`<div class="rounded-xl border border-ink-700/80 bg-ink-900/60 p-5"><h2 class="font-display text-base font-500 text-slate-100">${c.t}</h2><p class="mt-2 text-sm text-slate-400">${c.d}</p></div>`)}</div></main>${renderComponent($$result, "SiteFooter", $$SiteFooter, {})}` })}`;
}, "/src/pages/labs/index.astro", void 0);
var $$file = "/workspaces/techbyanurag/src/pages/labs/index.astro";
var $$url = "/labs";
// \0virtual:astro:page:src/pages/labs/index@_@astro
var page = () => labs_exports;
export { page };
