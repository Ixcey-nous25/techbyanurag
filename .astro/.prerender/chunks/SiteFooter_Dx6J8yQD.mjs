import { S as addAttribute, T as createRenderInstruction, _ as renderTemplate, m as renderSlot, v as maybeRenderHead, y as renderHead } from "./server_CYv7wWA5.mjs";
import { J as UnavailableAstroGlobal, Q as AstroError, y as InvalidComponentArgs } from "./errors-data_CmQl8wrV.mjs";
// node_modules/@astrojs/runtime/dist/internal/server/astro-component.js
function baseCreateComponent(cb, moduleId, propagation) {
	const name = moduleId?.split("/").pop()?.replace(".astro", "") ?? "";
	const fn = function(result, props, slots) {
		if (arguments.length !== 3 || !result || typeof result !== "object") throw new AstroError({
			...InvalidComponentArgs,
			message: InvalidComponentArgs.message(name)
		});
		return cb(result, props, slots);
	};
	Object.defineProperty(fn, "name", {
		value: name,
		writable: false
	});
	fn.isAstroComponentFactory = true;
	fn.moduleId = moduleId;
	fn.propagation = propagation;
	return fn;
}
function createComponentWithOptions(opts) {
	return baseCreateComponent(opts.factory, opts.moduleId, opts.propagation);
}
function createComponent(arg1, moduleId, propagation) {
	if (typeof arg1 === "function") return baseCreateComponent(arg1, moduleId, propagation);
	else return createComponentWithOptions(arg1);
}
// node_modules/@astrojs/runtime/dist/internal/server/astro-global.js
var ASTRO_GENERATOR = `Astro v7.5.5`;
function createError(name) {
	return new AstroError({
		...UnavailableAstroGlobal,
		message: UnavailableAstroGlobal.message(name)
	});
}
function createAstro(site) {
	return {
		get site() {
			console.warn(`Astro.site inside getStaticPaths is deprecated and will be removed in a future major version of Astro. Use import.meta.env.SITE instead`);
			return site ? new URL(site) : void 0;
		},
		get generator() {
			console.warn(`Astro.generator inside getStaticPaths is deprecated and will be removed in a future major version of Astro.`);
			return ASTRO_GENERATOR;
		},
		get callAction() {
			throw createError("callAction");
		},
		get clientAddress() {
			throw createError("clientAddress");
		},
		get cookies() {
			throw createError("cookies");
		},
		get csp() {
			throw createError("csp");
		},
		get currentLocale() {
			throw createError("currentLocale");
		},
		get getActionResult() {
			throw createError("getActionResult");
		},
		get isPrerendered() {
			throw createError("isPrerendered");
		},
		get locals() {
			throw createError("locals");
		},
		get originPathname() {
			throw createError("originPathname");
		},
		get params() {
			throw createError("params");
		},
		get preferredLocale() {
			throw createError("preferredLocale");
		},
		get preferredLocaleList() {
			throw createError("preferredLocaleList");
		},
		get props() {
			throw createError("props");
		},
		get redirect() {
			throw createError("redirect");
		},
		get request() {
			throw createError("request");
		},
		get response() {
			throw createError("response");
		},
		get rewrite() {
			throw createError("rewrite");
		},
		get routePattern() {
			throw createError("routePattern");
		},
		get self() {
			throw createError("self");
		},
		get slots() {
			throw createError("slots");
		},
		get url() {
			throw createError("url");
		},
		get session() {
			throw createError("session");
		},
		get cache() {
			throw createError("cache");
		},
		get logger() {
			throw createError("logger");
		}
	};
}
// node_modules/@astrojs/runtime/dist/internal/server/render/script.js
/**
* Relies on the `renderScript: true` compiler option
* @experimental
*/
async function renderScript(result, id) {
	const inlined = result.inlinedScripts.get(id);
	let content = "";
	if (inlined != null) {
		if (inlined) content = `<script type="module">${inlined}<\/script>`;
	} else {
		const resolved = await result.resolve(id);
		content = `<script type="module" src="${result.userAssetsBase ? (result.base === "/" ? "" : result.base) + result.userAssetsBase : ""}${resolved}"><\/script>`;
	}
	return createRenderInstruction({
		type: "script",
		id,
		content
	});
}
// src/config/site.ts
var site = {
	name: "Anurag Network",
	tagline: "Cybersecurity portfolio & hub",
	description: "Offensive security portfolio, vulnerability breakdowns, and study notes by Anurag.",
	url: "https://techbyanurag.me",
	modules: {
		main: "/",
		labs: "https://labs.techbyanurag.me",
		notes: "https://notes.techbyanurag.me"
	},
	analytics: {
		enabled: true,
		domain: "techbyanurag.me"
	}
};
var $$BaseLayout = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$BaseLayout;
	const { title = `${site.name} — Cybersecurity Portfolio & Hub`, description = site.description } = Astro.props;
	const canonical = new URL(Astro.url.pathname, Astro.site);
	const ogImage = new URL("/favicon.svg", Astro.site);
	return renderTemplate`<html lang="en" class="antialiased"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="description"${addAttribute(description, "content")}><meta name="generator"${addAttribute(Astro.generator, "content")}><link rel="canonical"${addAttribute(canonical, "href")}><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="sitemap" href="/sitemap-index.xml"><meta property="og:type" content="website"><meta property="og:title"${addAttribute(title, "content")}><meta property="og:description"${addAttribute(description, "content")}><meta property="og:url"${addAttribute(canonical, "content")}><meta property="og:image"${addAttribute(ogImage, "content")}><meta name="twitter:card" content="summary"><meta name="twitter:title"${addAttribute(title, "content")}><meta name="twitter:description"${addAttribute(description, "content")}><meta name="theme-color" content="#050807"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"><title>${title}</title>${site.analytics.enabled && renderTemplate`<script defer${addAttribute(`https://scripts.simpleanalyticscdn.com/latest.js`, "src")}${addAttribute(site.analytics.domain ? `domain:${site.analytics.domain}` : void 0, "data-mode")}><\/script>`}${renderHead($$result)}</head><body class="min-h-screen bg-ink-950 text-slate-200">${renderSlot($$result, $$slots["default"])}</body></html>`;
}, "/src/layouts/BaseLayout.astro", void 0);
var $$SiteHeader = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$SiteHeader;
	const links = [
		{
			href: "/#background",
			label: "Background"
		},
		{
			href: "/#victories",
			label: "Victories"
		},
		{
			href: "/#focus",
			label: "Focus"
		},
		{
			href: "/labs",
			label: "Labs"
		},
		{
			href: "/notes",
			label: "Notes"
		},
		{
			href: "/architecture",
			label: "Architecture"
		}
	];
	const current = Astro.url.pathname.replace(/\/$/, "") || "/";
	return renderTemplate`${maybeRenderHead($$result)}<header class="sticky top-0 z-50 border-b border-ink-700/60 bg-ink-950/80 backdrop-blur-md"><div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6"><a href="/" class="flex items-center gap-2 font-display text-lg font-600 tracking-tight text-slate-100"><span class="inline-flex h-7 w-7 items-center justify-center rounded bg-mint-500/15 font-mono text-sm font-500 text-mint-400 ring-1 ring-mint-500/40 transition hover:bg-mint-500/25">&gt;_</span><span class="transition hover:text-mint-300">Anurag<span class="text-mint-400">.Network</span></span></a><nav class="hidden items-center gap-1 md:flex">${links.map((link) => renderTemplate`<a${addAttribute(link.href, "href")}${addAttribute(`rounded-md px-3 py-1.5 font-mono text-sm transition ${current === link.href.replace(/\/$/, "") ? "bg-mint-500/10 text-mint-300" : "text-slate-400 hover:bg-ink-800 hover:text-slate-100"}`, "class")}>${link.label}</a>`)}</nav><button id="nav-toggle" class="inline-flex items-center justify-center rounded-md p-2 text-slate-300 transition hover:bg-ink-800 md:hidden" aria-label="Toggle navigation menu" aria-expanded="false"><svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16"></path></svg></button></div><nav id="nav-mobile" class="hidden border-t border-ink-700/60 px-4 pb-4 pt-2 md:hidden">${links.map((link) => renderTemplate`<a${addAttribute(link.href, "href")} class="block rounded-md px-3 py-2 font-mono text-sm text-slate-300 transition hover:bg-ink-800 hover:text-mint-300">${link.label}</a>`)}</nav></header>${renderScript($$result, "/src/components/SiteHeader.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/components/SiteHeader.astro", void 0);
// src/components/SiteFooter.astro
var $$SiteFooter = createComponent(($$result, $$props, $$slots) => {
	const year = (/* @__PURE__ */ new Date()).getFullYear();
	return renderTemplate`${maybeRenderHead($$result)}<footer class="border-t border-ink-700/60 bg-ink-900/50"><div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:px-6 md:flex-row"><p class="font-mono text-xs text-slate-500">&copy; ${year} Anurag Network — built for the offense, defended by design.</p><div class="flex items-center gap-4 font-mono text-xs"><a href="/labs" class="text-slate-400 transition hover:text-mint-300">Labs</a><a href="/notes" class="text-slate-400 transition hover:text-mint-300">Notes</a><span class="inline-flex items-center gap-1.5 text-slate-500"><span class="h-1.5 w-1.5 animate-pulse rounded-full bg-mint-400"></span>systems nominal</span></div></div></footer>`;
}, "/src/components/SiteFooter.astro", void 0);
export { renderScript as a, site as i, $$SiteHeader as n, createAstro as o, $$BaseLayout as r, createComponent as s, $$SiteFooter as t };
