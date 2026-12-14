import { fetchDom, fetchText, htmlToLines, directorsFromText, hhmm, ymd, dateRange, clean, type Theater, type Screening } from "../lib.ts";

// 表の見出しが「10/31(土)～11/6(金)」や「11/14(土)」、行が作品、セルが上映時刻
export const waseda: Theater = {
  id: "waseda",
  name: "早稲田松竹",
  area: "高田馬場",
  url: "http://wasedashochiku.co.jp/",
  async scrape({ today }) {
    const $ = await fetchDom("http://wasedashochiku.co.jp/");
    const out: Screening[] = [];
    $("table.top-schedule-area").each((_, tbl) => {
      const head = $(tbl).find("thead").text();
      // 「12/12(土)･14(月)･16(水)」のように、2日目からは月が省略されることがある
      let month = 0;
      const ds: string[] = [];
      for (const m of head.matchAll(/(?:(\d{1,2})\/)?(\d{1,2})\s*[(（][日月火水木金土]/g)) {
        if (m[1]) month = +m[1];
        if (month) ds.push(ymd(month, +m[2], today));
      }
      if (!ds.length) return;
      const dates = /[~～〜]/.test(head) && ds.length === 2 ? dateRange(ds[0], ds[1]) : ds;
      $(tbl)
        .find("tr.schedule-item")
        .each((_, tr) => {
          let title = clean($(tr).find("th").text());
          let program: string | undefined;
          const pm = /^【(.+?)】(.+)$/.exec(title);
          if (pm) [program, title] = [pm[1], pm[2]];
          $(tr)
            .find("td")
            .each((_, td) => {
              const sub = $(td).find("sub");
              const subText = clean(sub.text());
              sub.remove();
              const t = clean($(td).text());
              if (!/\d+:\d+/.test(t)) return;
              const em = /～\s*(\d+:\d+)/.exec(subText);
              const note = clean(subText.replace(/～\s*\d+:\d+/, "")) || undefined;
              for (const date of dates) out.push({ date, start: hhmm(t), end: em ? hhmm(em[1]) : undefined, title, program, note });
            });
        });
    });
    directorsFromText(out, htmlToLines($.html()));
    // 監督はトップからリンクされた作品ページ(「■監督・脚本 ○○」)に書いてある
    const pages = new Set<string>();
    $("a[href*='/archives/schedule/']").each((_, a) => {
      pages.add(new URL($(a).attr("href")!, "https://wasedashochiku.co.jp/").href.replace(/#.*$/, ""));
    });
    for (const p of [...pages].slice(0, 6)) {
      const html = await fetchText(p).catch(() => "");
      if (html) directorsFromText(out, htmlToLines(html), 30);
    }
    return out;
  },
};
