import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/application.js";
import { resources } from "../src/resources.js";
import { readFile } from "node:fs/promises";
import { memoryDatabase, authenticatedApp } from "./fixtures.js";

const content = { title: "A useful idea", titleAr: "فكرة مفيدة", description: "<p>A <strong>formatted</strong> description.</p>", descriptionAr: "<p>وصف منسق</p>", imageUrl: "https://example.com/cover.jpg", youtubeUrl: "https://www.youtube.com/watch?v=example", publishedOn: "2026-10-14T12:00:00.000Z" };
const contact = { firstName: "Sara", firstNameAr: "سارة", lastName: "Ali", lastNameAr: "علي", description: "Please get in touch.", descriptionAr: "يرجى التواصل", email: "sara@example.com", phoneNumber: "+20 100 123 4567", createdOn: "2026-10-14T12:00:00.000Z" };
const articleCategory = { nameEn: "Innovation", nameAr: "ابتكار", imageUrl: "https://example.com/category.jpg", createdOn: "2026-10-14T12:00:00.000Z" };
const article = { titleEn: "The Future of AI", titleAr: "مستقبل الذكاء الاصطناعي", descriptionEn: "<p>An article about AI</p>", descriptionAr: "<p>مقال عن الذكاء الاصطناعي</p>", imageUrls: ["https://example.com/ai.jpg"], publishedOn: "2026-10-14T12:00:00.000Z" };
const award = { titleEn: "Excellence 2026", titleAr: "التميز 2026", descriptionEn: "<p>Annual excellence award</p>", descriptionAr: "<p>جائزة التميز السنوية</p>", imageUrls: ["https://example.com/trophy.jpg"], publishedOn: "2026-10-14T12:00:00.000Z" };

// The records the migration adds, so its data is checked against the API rules.
const migration = await readFile(new URL("../prisma/migrations/20261229120000_add_hubs_programs_site_alert/migration.sql", import.meta.url), "utf8");
function seeded(table: string) {
  return [...migration.matchAll(new RegExp(`^INSERT INTO "${table}" \\(([^)]*)\\) VALUES \\((.*)\\);$`, "gm"))].map(([, columns, values]) => {
    const cells = [...values!.matchAll(/'((?:[^']|'')*)'(::jsonb)?|(\d+)/g)].map(([, text, isJson, number]) => {
      if (number) return Number(number);
      const value = text!.replaceAll("''", "'");
      return isJson ? JSON.parse(value) : value;
    });
    return Object.fromEntries(columns!.split(", ").map((column, index) => [column.replaceAll('"', ""), cells[index]])) as Record<string, any>;
  });
}
const seededHubs = seeded("hubs");
const seededPrograms = seeded("hub_programs");

function sampleForResource(slug: string) {
  if (slug === "contacts") return contact;
  if (slug === "join-planet") return { ...contact, source: "Stardom Hub" };
  if (slug === "article-categories") return articleCategory;
  if (slug === "articles") return article;
  if (slug === "awards") return award;
  return content;
}

test("named Helmet middleware preserves the full security header set", async () => {
  const response = await request(createApp(memoryDatabase())).get("/").expect(302);
  const expected = { "cross-origin-opener-policy": "same-origin", "cross-origin-resource-policy": "same-origin", "origin-agent-cluster": "?1", "referrer-policy": "no-referrer", "strict-transport-security": "max-age=31536000; includeSubDomains", "x-content-type-options": "nosniff", "x-dns-prefetch-control": "off", "x-download-options": "noopen", "x-frame-options": "SAMEORIGIN", "x-permitted-cross-domain-policies": "none", "x-xss-protection": "0" };
  for (const [header, value] of Object.entries(expected)) assert.equal(response.headers[header], value, header);
  assert.equal(response.headers["x-powered-by"], undefined);
});

for (const resource of resources.filter(item => !["subscriber", "hub", "hubProgram"].includes(item.model))) {
  const isPerson = resource.model === "contact" || resource.model === "joinPlanet";
  test(`${resource.name}: create, list, view, PUT, PATCH, delete`, async () => {
    const { agent } = await authenticatedApp();
    const path = `/api/${resource.slug}`;
    const data: Record<string, any> = sampleForResource(resource.slug);
    const created = await agent.post(path).send(data).expect(201);
    assert.equal(created.headers.location, `${path}/${created.body.id}`);
    const id = created.body.id;
    const list = await agent.get(path).expect(200);
    assert.equal(list.body.pagination.total, 1);
    assert.equal(list.body.data[0].id, id);
    await agent.get(`${path}/${id}`).expect(200);

    const editableField = resource.model === "articleCategory"
      ? "imageUrl"
      : resource.model === "article" || resource.model === "award"
      ? "descriptionEn"
      : "description";
    const invalidValue = editableField === "imageUrl" ? "not-a-url" : "Incomplete";
    await agent.put(`${path}/${id}`).send({ [editableField]: invalidValue }).expect(400);

    const validNewValue = editableField === "imageUrl"
      ? "https://example.com/updated.jpg"
      : isPerson
      ? "New message"
      : "<p>New description</p>";
    const replacement: Record<string, any> = { ...data, [editableField]: validNewValue };
    const put = await agent.put(`${path}/${id}`).send(replacement).expect(200);
    assert.equal(put.body[editableField], replacement[editableField]);

    const patchedValue = editableField === "imageUrl"
      ? "https://example.com/patched.jpg"
      : isPerson
      ? "Patched message"
      : "<p>Patched description</p>";
    const patch = await agent.patch(`${path}/${id}`).send({ [editableField]: patchedValue }).expect(200);
    assert.equal(patch.body[editableField], patchedValue);

    const identityField = isPerson ? "email" : resource.model === "articleCategory" ? "nameEn" : resource.model === "article" || resource.model === "award" ? "titleEn" : "title";
    assert.equal(patch.body[identityField], data[identityField]);
    assert.equal(patch.body[resource.date], data[resource.date]);

    await agent.patch(`${path}/${id}`).send({}).expect(400);
    await agent.patch(`${path}/${id}`).send({ id: 42 }).expect(400);
    await agent.delete(`${path}/${id}`).expect(204);
    await agent.get(`${path}/${id}`).expect(404);
    await agent.patch(`${path}/${id}`).send({ [editableField]: editableField === "imageUrl" ? "https://example.com/missing.jpg" : "Missing" }).expect(404);
    await agent.delete(`${path}/${id}`).expect(404);
  });
}

test("hubs: the five seeded pages are public, editable by an admin, and cannot be added or removed", async () => {
  const database = memoryDatabase(); const { agent, app } = await authenticatedApp(database);
  assert.equal(seededHubs.length, 5);
  for (const hub of seededHubs) await database.hub.create({ data: hub });
  const list = await request(app).get("/api/hubs?sortBy=position&order=asc").expect(200);
  assert.deepEqual(list.body.data.map((hub: any) => hub.slug), ["educational-hub", "knowledge-hub", "consultation-hub", "stardom-hub", "community-hub"]);
  for (const { slug, ...hub } of seededHubs) {
    const id = list.body.data.find((item: any) => item.slug === slug).id;
    const saved = await agent.put(`/api/hubs/${id}`).send(hub).expect(200);
    assert.deepEqual(saved.body.content, hub.content);
    assert.equal(saved.body.slug, slug);
  }
  const { slug, ...hub } = seededHubs[0]!;
  const reject = (content: object) => agent.patch("/api/hubs/1").send({ content: { ...hub.content, ...content } }).expect(400);
  await reject({ tagline: { en: "Only English", ar: "" } });
  await reject({ headline: { en: "Only English", ar: "" } });
  await reject({ image: "javascript:alert(1)" });
  await reject({ image: "//evil.test/a.png" });
  await reject({ unknown: true });
  await agent.patch("/api/hubs/1").send({ slug: "renamed" }).expect(400);
  await agent.post("/api/hubs").send(hub).expect(404);
  await agent.delete("/api/hubs/1").expect(404);
  await request(app).put("/api/hubs/1").set("X-CMS-Request", "1").send(hub).expect(401);
});

test("courses and research: every seeded record can be created, edited and deleted", async () => {
  const { agent, app } = await authenticatedApp();
  assert.equal(seededPrograms.length, 6);
  for (const program of seededPrograms) {
    const { body } = await agent.post("/api/hub-programs").send(program).expect(201);
    assert.deepEqual(body.content, program.content);
  }
  assert.equal((await request(app).get("/api/hub-programs").expect(200)).body.pagination.total, 6);
  const [program] = seededPrograms;
  await agent.patch("/api/hub-programs/1").send({ titleEn: "New title" }).expect(200);
  for (const invalid of [{ slug: "Not A Slug" }, { kind: "event" }, { content: { ...program!.content, images: [] } }]) await agent.patch("/api/hub-programs/1").send(invalid).expect(400);
  await request(app).post("/api/hub-programs").set("X-CMS-Request", "1").send(program).expect(401);
  await agent.delete("/api/hub-programs/1").expect(204);
});

test("hub cards: every hub has its own kind, and a card can open an existing page", async () => {
  const { agent } = await authenticatedApp();
  const { slug, content, ...program } = seededPrograms[0]!;
  for (const kind of ["consultations", "reports", "stories", "events"]) await agent.post("/api/hub-programs").send({ ...program, content, kind, slug }).expect(201);
  const send = (extra: object) => agent.patch("/api/hub-programs/1").send({ content: { ...content, ...extra } });
  await send({ link: "/code-of-conduct/", topic: "ethics-regulations", publishedOn: "2026-12-25", date: { en: "", ar: "" }, badge: { en: "", ar: "" } }).expect(200);
  for (const invalid of [{ link: "javascript:alert(1)" }, { topic: "other" }, { publishedOn: "soon" }, { date: { en: "May", ar: "" } }]) await send(invalid).expect(400);
});

test("website alert: one record, admin only, public only while it is on", async () => {
  const { agent, app } = await authenticatedApp();
  const alert = { enabled: false, titleEn: "Book fair", titleAr: "معرض الكتاب", messageEn: "Meet us there.", messageAr: "نلتقي هناك.", buttonEn: "Details", buttonAr: "التفاصيل", buttonUrl: "/events/" };
  assert.equal((await request(app).get("/api/site-alert/current").expect(200)).body.alert, null);
  await agent.put("/api/site-alert").send(alert).expect(200);
  assert.equal((await request(app).get("/api/site-alert/current").expect(200)).body.alert, null);
  assert.equal((await agent.get("/api/site-alert").expect(200)).body.alert.titleEn, "Book fair");
  await agent.put("/api/site-alert").send({ ...alert, enabled: true, titleEn: "Second", buttonEn: "", buttonAr: null, buttonUrl: "" }).expect(200);
  const { body } = await request(app).get("/api/site-alert/current").expect(200);
  assert.equal(body.alert.titleEn, "Second"); assert.equal(body.alert.buttonUrl, null); assert.equal(body.alert.id, 1);
  for (const invalid of [{ titleAr: "" }, { buttonUrl: "javascript:alert(1)" }, { buttonAr: "" }, { extra: 1 }]) await agent.put("/api/site-alert").send({ ...alert, ...invalid }).expect(400);
  await request(app).get("/api/site-alert").expect(401);
  await request(app).put("/api/site-alert").set("X-CMS-Request", "1").send(alert).expect(401);
});

test("youtubeUrl is optional in content models", async () => {
  const { agent } = await authenticatedApp();
  const withoutYoutube = { title: "No Video Book", description: "<p>Text only</p>", imageUrl: "https://example.com/cover.jpg", publishedOn: "2026-10-14T12:00:00.000Z" };
  const res = await agent.post("/api/books").send(withoutYoutube).expect(201);
  assert.equal(res.body.youtubeUrl ?? null, null);
});

test("dynamic filter using json filtering", async () => {
  const { agent } = await authenticatedApp();
  await agent.post("/api/books").send({ ...content, title: "Alpha Book" }).expect(201);
  await agent.post("/api/books").send({ ...content, title: "Beta Book" }).expect(201);

  const filterParam = encodeURIComponent(JSON.stringify({ title: "Alpha Book" }));
  const filtered = await agent.get(`/api/books?filter=${filterParam}`).expect(200);
  assert.equal(filtered.body.pagination.total, 1);
  assert.equal(filtered.body.data[0].title, "Alpha Book");
});

test("sanitizes rich text without removing Quill formatting", async () => {
  const { agent } = await authenticatedApp();
  const result = await agent.post("/api/books").send({ ...content, description: '<h2>Title</h2><p class="ql-align-center"><strong>Safe</strong><img src=x onerror=alert(1)><script>alert(1)</script><a href="javascript:alert(1)">Link</a></p>' }).expect(201);
  assert.match(result.body.description, /<h2>Title<\/h2>/); assert.match(result.body.description, /<strong>Safe<\/strong>/); assert.match(result.body.description, /ql-align-center/); assert.doesNotMatch(result.body.description, /script|onerror|javascript|<img/);
  await agent.post("/api/books").send({ ...content, description: "<p><br></p>" }).expect(400);
});

test("validates URLs, dates, contact data, IDs and query parameters", async () => {
  const { agent } = await authenticatedApp();
  for (const invalid of [{ imageUrl: "javascript:alert(1)" }, { youtubeUrl: "https://youtube.com.evil.test/watch" }, { publishedOn: "2026-02-30T12:00:00Z" }, { title: " " }, { extraField: "unknown" }]) await agent.post("/api/books").send({ ...content, ...invalid }).expect(400);
  for (const invalid of [{ email: "invalid" }, { phoneNumber: "abc" }, { firstName: "" }]) await agent.post("/api/contacts").send({ ...contact, ...invalid }).expect(400);
  for (const id of ["0", "-1", "abc", "2147483648"]) await agent.get(`/api/books/${id}`).expect(400);
  for (const query of ["page=0", "pageSize=101", "sortBy=email", "order=wrong", "unknown=true", "filter={invalid-json"]) await agent.get(`/api/books?${query}`).expect(400);
  await agent.post("/api/books").set("Content-Type", "application/json").send("{invalid").expect(400);
});

test("pagination, search, sorting, and summary cover all collections", async () => {
  const { agent } = await authenticatedApp();
  for (const title of ["Zebra", "Alpha", "Beta"]) await agent.post("/api/books").send({ ...content, title }).expect(201);
  const page = await agent.get("/api/books?page=2&pageSize=1&sortBy=title&order=asc").expect(200);
  assert.equal(page.body.data[0].title, "Beta"); assert.equal(page.body.pagination.totalPages, 3);
  const search = await agent.get("/api/books?search=ALPHA").expect(200); assert.equal(search.body.pagination.total, 1);
  const summary = await agent.get("/api/summary").expect(200); assert.equal(summary.body.books, 3); assert.equal(Object.keys(summary.body).length, resources.length);
});

test("Contact Us allows server-created date and keeps description plain", async () => {
  const { agent } = await authenticatedApp(); const { createdOn, ...body } = contact;
  const result = await agent.post("/api/contacts").send({ ...body, description: "<b>Literal message</b>" }).expect(201);
  assert.ok(result.body.createdOn); assert.equal(result.body.description, "<b>Literal message</b>");
});

test("Join our Planet stores the form a request came from and still accepts requests without it", async () => {
  const { agent, app } = await authenticatedApp(); const { createdOn, ...body } = contact;
  await request(app).post("/api/join-planet").send({ ...body, source: "Community Hub" }).expect(201);
  await request(app).post("/api/join-planet").send(body).expect(201);
  await request(app).post("/api/join-planet").send({ ...body, source: "x".repeat(81) }).expect(400);
  const filter = encodeURIComponent(JSON.stringify({ source: "Community Hub" }));
  assert.equal((await agent.get(`/api/join-planet?filter=${filter}`).expect(200)).body.pagination.total, 1);
});

test("newsletter subscription is public, private to list, and does not reveal existing addresses", async () => {
  const database = memoryDatabase(); const { agent, app } = await authenticatedApp(database);
  const first = await request(app).post("/api/subscribers").send({ email: " Reader@Example.com ", language: "ar" }).expect(201);
  const list = await agent.get("/api/subscribers").expect(200);
  assert.equal(list.body.data[0].email, "reader@example.com"); assert.equal(list.body.data[0].language, "ar");
  database.subscriber.create = async () => { throw Object.assign(new Error("Unique"), { code: "P2002" }); };
  const again = await request(app).post("/api/subscribers").send({ email: "reader@example.com", language: "en" }).expect(201);
  assert.deepEqual(again.body, first.body);
  for (const invalid of [{ email: "nope", language: "en" }, { email: "a@example.com", language: "fr" }, { language: "en" }]) await request(app).post("/api/subscribers").send(invalid).expect(400);
  await request(app).get("/api/subscribers").expect(401);
  await request(app).delete("/api/subscribers/1").set("X-CMS-Request", "1").expect(401);
});

test("Swagger redirect, OpenAPI contract, health and unavailable database", async () => {
  const database = memoryDatabase(); const { agent } = await authenticatedApp(database);
  const redirect = await agent.get("/").expect(302); assert.equal(redirect.headers.location, "/swagger");
  assert.equal(redirect.headers["x-content-type-options"], "nosniff");
  assert.equal(redirect.headers["x-frame-options"], "SAMEORIGIN");
  const swaggerRedirect = await agent.get("/swagger").expect(301);
  assert.equal(swaggerRedirect.headers.location, "/swagger/");
  await agent.get("/swagger/").expect(200);
  const swaggerScript = await agent.get("/swagger/swagger-ui-init.js").expect(200);
  assert.match(swaggerScript.text, /X-CMS-Request/);
  assert.doesNotMatch(swaggerScript.text, /"requestInterceptor":\s*"/);
  const document = await agent.get("/openapi.json").expect(200);
  for (const resource of resources) assert.ok(document.body.paths[`/api/${resource.slug}/{id}`].patch);
  await agent.get("/health").expect(200);
  database.$queryRawUnsafe = async () => { throw new Error("Offline"); };
  await agent.get("/health").expect(503);
  database.book.findMany = async () => { throw Object.assign(new Error("Offline"), { code: "P1001" }); };
  const offline = await agent.get("/api/books").expect(503); assert.match(offline.body.message, /DATABASE_URL/);
});
