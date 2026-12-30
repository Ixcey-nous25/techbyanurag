import { t as __exportAll } from "./rolldown-runtime_D3KUYPsf.mjs";
import { S as addAttribute, _ as renderTemplate, l as renderComponent, v as maybeRenderHead } from "./server_CYv7wWA5.mjs";
import { n as $$SiteHeader, o as createAstro, r as $$BaseLayout, s as createComponent, t as $$SiteFooter } from "./SiteFooter_Dx6J8yQD.mjs";
import { n as render, t as getCollection } from "./_astro_content_Bd_z1blE.mjs";
// src/pages/notes/[...id].astro
var ____id__exports = /* @__PURE__ */ __exportAll({
	default: () => $$Component,
	file: () => $$file,
	getStaticPaths: () => getStaticPaths,
	url: () => $$url
});
createAstro("https://techbyanurag.me");
async function getStaticPaths() {
	return (await getCollection("notes")).map((note) => ({
		params: { id: note.id },
		props: { note }
	}));
}
var $$Component = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Component;
	const { note } = Astro.props;
	const { Content } = await render(note);
	return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, {
		"title": `${note.data.title} — Anurag Network`,
		"description": note.data.description
	}, { "default": ($$result) => renderTemplate`${renderComponent($$result, "SiteHeader", $$SiteHeader, {})}${maybeRenderHead($$result)}<main class="mx-auto max-w-3xl px-4 py-16 sm:px-6 md:py-24"><a href="/notes" class="font-mono text-xs text-slate-500 transition hover:text-mint-300">&larr; back to notes</a><header class="mt-6 border-b border-ink-700/60 pb-8"><h1 class="font-display text-3xl font-600 leading-tight text-slate-50 sm:text-4xl">${note.data.title}</h1><p class="mt-3 text-sm text-slate-400">${note.data.description}</p><div class="mt-4 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-500"><span${addAttribute(`rounded-full border px-2.5 py-0.5 ${note.data.difficulty === "advanced" ? "border-alert-400/40 text-alert-400" : note.data.difficulty === "intermediate" ? "border-signal-400/40 text-signal-400" : "border-mint-500/40 text-mint-400"}`, "class")}>${note.data.difficulty}</span><time${addAttribute(note.data.pubDate.toISOString(), "datetime")}>${note.data.pubDate.toISOString().slice(0, 10)}</time>${note.data.tags.map((tag) => renderTemplate`<span>#${tag}</span>`)}</div></header><article class="prose-note mt-8">${renderComponent($$result, "Content", Content, {})}</article></main>${renderComponent($$result, "SiteFooter", $$SiteFooter, {})}` })}`;
}, "/src/pages/notes/[...id].astro", void 0);
var $$file = "/workspaces/techbyanurag/src/pages/notes/[...id].astro";
var $$url = "/notes/[...id]";
// \0virtual:astro:page:src/pages/notes/[...id]@_@astro
var page = () => ____id__exports;
export { page };
