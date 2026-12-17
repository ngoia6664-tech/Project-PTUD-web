import * as cheerio from "cheerio";

export interface ParsedNewsItem {
  title: string;
  url: string;
  summary: string;
  publishedAtText: string;
  categoryName: string;
}
export interface ParsedNewsDetail {
  title: string;
  publishedAtText: string;
  content: string;
}
const MONTHS: Record<string, string> = {
  Jan: "01",
  Feb: "02",
  Mar: "03",
  Apr: "04",
  May: "05",
  Jun: "06",
  Jul: "07",
  Aug: "08",
  Sep: "09",
  Oct: "10",
  Nov: "11",
  Dec: "12",
};
function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
export function parseKtdbclDate(text: string): Date | null {
  const match = text.trim().match(/^(\d{2})\/([A-Za-z]{3})\/(\d{4})$/);
  if (!match) return null;
  const [, day, monthName, year] = match;
  const month = MONTHS[monthName]; // phải dùng ngoặc vuông
  if (!month) return null;
  return new Date(`${year}-${month}-${day}T00:00:00+07:00`);
}
export function parseActvnList(html: string): ParsedNewsItem[] {
  const $ = cheerio.load(html);
  const items: ParsedNewsItem[] = [];
  $("ul.listLast li").each((index, element) => {
    const li = $(element);
    const title = li.find("h1").first().text().trim();
    const url = li.find("a").first().attr("href");
    const summary = li.find("p").first().text().trim();
    const footer = li.find("p").last().text().split("|");
    const publishedAtText = (footer[0] ?? "").trim();
    const categoryName = (footer[1] ?? "").trim();

    if (!title || !url) return;
    items.push({ title, url, summary, publishedAtText, categoryName });
  });
  return items;
}
export function parseVnDateTime(text: string): Date | null {
  const match = text
    .trim()
    .match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)$/);
  if (!match) return null;
  const [, day, month, year, , minute, second, period] = match;
  let hour = Number(match[4]);
  if (period === "PM" && hour !== 12) hour += 12;
  if (period === "AM" && hour === 12) hour = 0;
  return new Date(
    `${year}-${month}-${day}T${String(hour).padStart(2, "0")}:${minute}:${second}+07:00`,
  );
}
export function parseActvnDetail(html: string): ParsedNewsDetail {
  const $ = cheerio.load(html);
  const title = $("div.newsDetail h1").first().text().trim();
  const publishedAtText = $("div.time-topic")
    .first()
    .text()
    .split("|")[0]
    .trim();
  const getContent = $("#links").text().trim();
  const content = getContent
    .split("\n")
    .map((x) => x.trim())
    .filter((y) => y !== "")
    .join("\n\n");
  return { title, publishedAtText, content };
}
export interface ParsedKtdbclItem {
  title: string;
  url: string;
  summary: string;
  publishedAt: Date | null;
}
export function parseKtdbclHome(html: string): ParsedKtdbclItem[] {
  const $ = cheerio.load(html);
  const items: ParsedKtdbclItem[] = [];
  $("div.com-content-category-blog__item").each((index, element) => {
    const block = $(element);
    const title = collapseSpaces(block.find("h2").first().text().trim());
    const url = collapseSpaces(
      block.find("p.readmore a").first().attr("href") ?? "",
    );
    const summary = collapseSpaces(block.find("p").first().text().trim());
    const dataText = block.find("time").first().attr("datetime");
    const publishedAt: Date | null = dataText ? new Date(dataText) : null;
    if (!title || !url) return;
    items.push({ title, url, summary, publishedAt });
  });
  return items;
}
export interface ParsedKtdbclTableRow {
  title: string;
  url: string;
  publishedAt: Date | null;
}

export function parseKtdbclLichThi(html: string): ParsedKtdbclTableRow[] {
  const $ = cheerio.load(html);
  const rows: ParsedKtdbclTableRow[] = [];

  // chỉ lấy hàng trong tbody (bỏ hàng tiêu đề cột ở thead)
  $("table.category tbody tr").each((index, element) => {
    const row = $(element);
    // TODO 1: tiêu đề = chữ của "th.list-title a" (nhớ collapseSpaces)
    const title = collapseSpaces(
      row.find("th.list-title a").first().text().trim(),
    );
    const url = collapseSpaces(
      row.find("th.list-title a").first().attr("href") ?? "",
    );
    const dateText = collapseSpaces(
      row.find("td.list-date").first().text().trim(),
    );
    const publishedAt = parseKtdbclDate(dateText);
    if (!title || !url) return;
    rows.push({ title, url, publishedAt });
  });
  return rows;
}
export interface ParsedKtdbclArticle {
  title: string;
  publishedAt: Date | null;
  content: string; // chữ của các đoạn <p> trong bài
  attachmentPath: string | null; // đường dẫn PDF, ví dụ "/files/thong-bao/....pdf"
}

export function parseKtdbclArticle(html: string): ParsedKtdbclArticle {
  const $ = cheerio.load(html);

  const title = collapseSpaces($("div.com-content-article h1").first().text());

  const dateText = $("div.com-content-article time").first().attr("datetime");
  const publishedAt: Date | null = dateText ? new Date(dateText) : null;

  const paragraphs: string[] = [];
  $(".com-content-article__body p").each((index, element) => {
    const content = collapseSpaces($(element).text().trim());
    if (content !== "") paragraphs.push(content);
  });
  const content = paragraphs.join("\n\n");

  // ... đoạn attachmentPath của em, giữ nguyên ...
  const iframeSrc = $(".com-content-article__body iframe").first().attr("src");
  let attachmentPath: string | null = null;
  if (iframeSrc) {
    try {
      const file = new URL(
        iframeSrc,
        "https://ktdbcl.actvn.edu.vn",
      ).searchParams.get("file");
      // chỉ nhận file PDF nằm trong thư mục /files/ của trường (không tin mọi giá trị)
      if (file && file.startsWith("/files/") && file.endsWith(".pdf")) {
        attachmentPath = file;
      }
    } catch {
      // địa chỉ hỏng thì bỏ qua, coi như không có file đính kèm
    }
  }
  return { title, publishedAt, content, attachmentPath };
}
