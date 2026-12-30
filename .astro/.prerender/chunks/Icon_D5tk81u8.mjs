import { S as addAttribute, _ as renderTemplate, v as maybeRenderHead } from "./server_CYv7wWA5.mjs";
import { o as createAstro, s as createComponent } from "./SiteFooter_Dx6J8yQD.mjs";
// src/components/Icon.astro
createAstro("https://techbyanurag.me");
var $$Icon = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Icon;
	const paths = {
		target: "M12 2 2 7l10 5 10-5-10-5Zm-10 10 10 5 10-5M2 17l10 5 10-5",
		terminal: "M4 17l6-6-6-6M12 19h8",
		lock: "M12 15v2m-6 4h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2Zm10-10V7a4 4 0 0 0-8 0v4",
		shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z",
		graph: "M3 3v18h18M8 16v-5m4 5V8m4 8v-3",
		notes: "M4 4h16v16H4zM8 9h8M8 13h8M8 17h5",
		arrow: "M5 12h14m-6-6 6 6-6 6"
	};
	const { name, class: className = "h-5 w-5", strokeWidth = 1.5 } = Astro.props;
	return renderTemplate`${maybeRenderHead($$result)}<svg${addAttribute(className, "class")} fill="none" stroke="currentColor"${addAttribute(strokeWidth, "stroke-width")} viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round"${addAttribute(paths[name], "d")}></path></svg>`;
}, "/src/components/Icon.astro", void 0);
export { $$Icon as t };
