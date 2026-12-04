// The page that asks who you want to be. It stands in for Google's account chooser and is the demo's front page.

const ROLES = {
  director: "Захирал",
  admin: "Сургалтын алба",
  manager: "Сургалтын алба",
  info: "Мэдээллийн ажилтан",
  teacher: "Багш",
  engineer: "Инженер",
  student: "Сурагч",
};
const escape = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const row = (person, link) => `
  <li><a href="${escape(link(person.id))}">
    <b>${escape(ROLES[person.role])}</b>
    <span>${escape(person.full_name || person.email)}${person.group_code ? `, ${escape(person.group_code)}` : ""}</span>
    ${person.note ? `<small>${escape(person.note)}</small>` : ""}
  </a></li>`;

const section = (title, people, link) => {
  if (!people.length) return "";
  const first = people.filter((p) => p.note);
  const rest = people.filter((p) => !p.note);
  const others = rest.length
    ? `<details${first.length ? "" : " open"}><summary>Бусад ${rest.length} хүн</summary>
      <ul class="small">${rest.map((p) => row(p, link)).join("")}</ul></details>`
    : "";
  return `
    <section>
      <h2>${title}</h2>
      <ul>${first.map((p) => row(p, link)).join("")}</ul>
      ${others}
    </section>`;
};

/** Shown while the sites are being built; it looks again by itself. */
export const waitPage = `<!doctype html><html lang="mn"><meta charset="utf-8"><meta http-equiv="refresh" content="3"><title>Жишээ академи</title>
<body style="font: 18px/1.5 Inter, system-ui, sans-serif; display: grid; place-items: center; min-height: 90vh; color: #17211d; background: #f1f5f3">
<p>Жишээ академийг бэлдэж байна. Нэг минут орчим хүлээгээрэй.</p>`;

export const peoplePage = (people, link = (id) => `/enter/${id}`) => `<!doctype html>
<html lang="mn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Жишээ академи</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { font: 16px/1.5 Inter, "Segoe UI", system-ui, sans-serif; color: #17211d; background: #f1f5f3; padding: 48px 24px; }
  main { max-width: 1040px; margin: auto; display: grid; gap: 40px 48px; grid-template-columns: 1fr 1fr; align-items: start; }
  header { grid-column: 1 / -1; max-width: 60ch; }
  h1 { font-size: 32px; line-height: 1.2; letter-spacing: -0.02em; margin-bottom: 8px; }
  header p { color: #55645e; }
  h2 { font-size: 18px; margin-bottom: 12px; }
  ul { list-style: none; padding: 0; display: grid; gap: 8px; }
  a { display: grid; gap: 2px; padding: 14px 18px; background: #fff; border-radius: 12px; color: inherit; text-decoration: none; border: 1px solid #dfe7e3; }
  a:hover { border-color: #10a37f; background: #f4fbf8; }
  a:focus-visible, summary:focus-visible { outline: 3px solid #10a37f; outline-offset: 2px; }
  small { font-size: 14px; color: #55645e; }
  details { margin-top: 12px; }
  summary { cursor: pointer; padding: 8px 4px; color: #0b7a5e; font-weight: 600; }
  .small { max-height: 420px; overflow: auto; padding: 4px; }
  .small a { padding: 8px 14px; font-size: 14px; }
  @media (max-width: 760px) { body { padding: 28px 16px; } main { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<main>
  <header>
    <h1>Жишээ академи</h1>
    <p>Хэн болж орохоо сонгоно уу. Эндхийн хүн, анги, мөнгө бүгд зохиомол тул юуг ч чөлөөтэй дарж, өөрчилж болно.</p>
  </header>
  ${section(
    "Ажилтны сайт",
    people.filter((p) => p.role !== "student"),
    link,
  )}
  ${section(
    "Сурагчийн сайт",
    people.filter((p) => p.role === "student"),
    link,
  )}
</main>
</body>
</html>`;
