import type { Page } from "playwright";

export interface PageScanResult {
  title: string;
  headings: string[];
  links: Array<{ text: string; href: string }>;
  buttons: string[];
  fields: Array<{ label: string; type: string; selector?: string }>;
  sections: Array<{ id: string; label: string }>;
  sectionTexts: Array<{ label: string; text: string }>;
  visibleText: string;
}

export async function scanPage(page: Page): Promise<PageScanResult> {
  return page.evaluate(() => {
    const text = (element: Element): string => (element.textContent ?? "").replace(/\s+/g, " ").trim();
    const isVisible = (element: Element): boolean => {
      const htmlElement = element as HTMLElement;
      const style = window.getComputedStyle(htmlElement);
      if (style.display === "none" || style.visibility === "hidden" || htmlElement.hidden) return false;
      const rect = htmlElement.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const links = [...document.querySelectorAll<HTMLAnchorElement>("a[href]")]
      .filter(isVisible)
      .map((anchor) => ({ text: text(anchor), href: anchor.href }))
      .filter((link) => link.href);
    const buttons = [...document.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button, input[type='button'], input[type='submit']")]
      .filter(isVisible)
      .map((button) => (button instanceof HTMLInputElement ? button.value : text(button)))
      .filter(Boolean);
    const fields = [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")]
      .filter(isVisible)
      .filter((field) => !["hidden", "submit", "button", "file"].includes(field.type))
      .map((field) => {
        const label = field.getAttribute("aria-label") || field.getAttribute("placeholder") || field.name || field.id || field.type;
        const selector = field.id
          ? `#${CSS.escape(field.id)}`
          : field.name
            ? `[name="${CSS.escape(field.name)}"]`
            : field.getAttribute("placeholder")
              ? `[placeholder="${CSS.escape(field.getAttribute("placeholder") ?? "")}"]`
              : undefined;
        return { label, type: field.type || "text", selector };
      })
      .filter((field) => field.label);
    const headings = [...document.querySelectorAll("h1, h2, h3")]
      .filter(isVisible)
      .map(text)
      .filter(Boolean)
      .slice(0, 24);
    const sections = [...document.querySelectorAll<HTMLElement>("main section[id], [data-view-panel][id]")]
      .filter(isVisible)
      .map((section) => {
        const heading = section.querySelector("h1, h2, h3");
        return {
          id: section.id,
          label: heading ? text(heading) : section.id
        };
      })
      .filter((section) => section.id);
    const sectionTexts = [...document.querySelectorAll<HTMLElement>("main section, [data-view-panel], article, main")]
      .filter(isVisible)
      .map((section) => {
        const heading = section.querySelector("h1, h2, h3");
        return {
          label: heading ? text(heading) : section.id || section.getAttribute("aria-label") || "Main content",
          text: text(section).slice(0, 1000)
        };
      })
      .filter((section) => section.text)
      .slice(0, 16);
    const visibleText = text(document.body).slice(0, 4000);
    return { title: document.title, headings, links, buttons, fields, sections, sectionTexts, visibleText };
  });
}
