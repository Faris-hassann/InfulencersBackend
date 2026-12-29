-- Hub cards: consultation services and reports move out of the hub's own record
-- and become cards with an image, like courses and research. The copy comes from
-- the current hub records, so edits made in the dashboard are kept.
INSERT INTO "hub_programs" ("kind", "slug", "titleEn", "titleAr", "position", "content")
SELECT 'consultations', COALESCE(NULLIF(c->>'id', ''), 'consultation-' || n), c->'title'->>'en', c->'title'->>'ar', n,
  jsonb_build_object(
    'badge', '{"en":"Consultation","ar":"استشارة"}'::jsonb, 'date', '{"en":"","ar":""}'::jsonb,
    'seoTitle', jsonb_build_object('en', left(c->'title'->>'en', 120) || ' | Influencer Planet', 'ar', left(c->'title'->>'ar', 120) || ' | كوكب المؤثرين'),
    'summary', jsonb_build_object('en', left(c->'scope'->>'en', 1000), 'ar', left(c->'scope'->>'ar', 1000)),
    'facts', jsonb_build_array(
      jsonb_build_object('label', '{"en":"Who it is for","ar":"لمن هذه الاستشارة"}'::jsonb, 'value', jsonb_build_object('en', left(c->'audience'->>'en', 1000), 'ar', left(c->'audience'->>'ar', 1000))),
      jsonb_build_object('label', '{"en":"Format","ar":"شكل الاستشارة"}'::jsonb, 'value', c->'format')),
    'overview', '[]'::jsonb, 'outlineTitle', '{"en":"Session outline","ar":"محاور الجلسة"}'::jsonb, 'outline', '[]'::jsonb,
    'pointsTitle', '{"en":"What you receive","ar":"ما الذي تحصل عليه"}'::jsonb, 'points', c->'deliverables',
    'images', CASE c->>'id'
      WHEN 'personal-branding' THEN '[{"src":"/assets/hubs/3.webp","alt":{"en":"A content creator filming herself on a phone with a ring light","ar":"صانعة محتوى تصور نفسها بالهاتف أمام إضاءة دائرية"},"width":520,"height":550,"focus":"50% 0%"}]'::jsonb
      WHEN 'content-strategy' THEN '[{"src":"/assets/about/aboutusMobile2.webp","alt":{"en":"A team reviewing a marketing strategy around a table","ar":"فريق يراجع استراتيجية تسويق حول طاولة"},"width":1280,"height":853,"focus":""}]'::jsonb
      WHEN 'career-development' THEN '[{"src":"/assets/about/aboutusMobile1.webp","alt":{"en":"A male content creator recording an episode in his studio","ar":"صانع محتوى يسجل حلقة داخل الاستوديو"},"width":640,"height":357,"focus":""}]'::jsonb
      WHEN 'brand-collaboration' THEN '[{"src":"/assets/hubs/4.webp","alt":{"en":"A consultant listening to a client during a session","ar":"مستشارة تستمع إلى عميل خلال جلسة استشارية"},"width":498,"height":550,"focus":"50% 0%"}]'::jsonb
      WHEN 'ethics-reputation' THEN '[{"src":"/assets/about/aboutusMobile3.webp","alt":{"en":"People connected across a digital globe","ar":"أشخاص متصلون عبر كرة أرضية رقمية"},"width":1280,"height":720,"focus":""}]'::jsonb
      ELSE '[{"src":"/assets/hubs/4.webp","alt":{"en":"A consultant listening to a client during a session","ar":"مستشارة تستمع إلى عميل خلال جلسة استشارية"},"width":498,"height":550,"focus":"50% 0%"}]'::jsonb END,
    'coverage', '[]'::jsonb, 'paper', 'null'::jsonb)
FROM "hubs", jsonb_array_elements("content"->'consultations') WITH ORDINALITY AS list(c, n)
WHERE "slug" = 'consultation-hub';

INSERT INTO "hub_programs" ("kind", "slug", "titleEn", "titleAr", "position", "content")
SELECT 'reports', 'report-' || n, r->'title'->>'en', r->'title'->>'ar', n,
  jsonb_build_object(
    'badge', '{"en":"Report","ar":"تقرير"}'::jsonb, 'date', '{"en":"","ar":""}'::jsonb,
    'seoTitle', jsonb_build_object('en', left(r->'title'->>'en', 120) || ' | Influencer Planet', 'ar', left(r->'title'->>'ar', 120) || ' | كوكب المؤثرين'),
    'summary', r->'text', 'facts', '[]'::jsonb, 'overview', '[]'::jsonb,
    'outlineTitle', '{"en":"Contents","ar":"المحتويات"}'::jsonb, 'outline', '[]'::jsonb,
    'pointsTitle', '{"en":"Key findings","ar":"أبرز النتائج"}'::jsonb, 'points', '[]'::jsonb,
    'images', jsonb_build_array(jsonb_build_object('src', r->>'image', 'alt', r->'title', 'width', NULL, 'height', NULL, 'focus', CASE WHEN r->>'image' LIKE '/assets/hubs/%' THEN '50% 0%' ELSE '' END)),
    'coverage', '[]'::jsonb, 'paper', 'null'::jsonb, 'link', r->>'href', 'topic', r->>'topic', 'publishedOn', r->>'date')
FROM "hubs", jsonb_array_elements("content"->'reports') WITH ORDINALITY AS list(r, n)
WHERE "slug" = 'knowledge-hub';

-- The two events the website had in its code.
INSERT INTO "hub_programs" ("kind", "slug", "titleEn", "titleAr", "position", "content") VALUES ('events', 'cairo-international-book-fair', 'Influencer Planet at the Cairo International Book Fair', 'كوكب المؤثرين في معرض القاهرة الدولي للكتاب', 1, '{"facts":[{"label":{"en":"Date","ar":"التاريخ"},"value":{"en":"January 2026","ar":"يناير ٢٠٢٦"}},{"label":{"en":"Programme","ar":"البرنامج"},"value":{"en":"Book signings and reader dialogues","ar":"حفلات توقيع ولقاءات مفتوحة مع القراء"}},{"label":{"en":"Languages","ar":"اللغات"},"value":{"en":"Arabic and English","ar":"العربية والإنجليزية"}}],"overview":[],"outline":[],"points":[],"coverage":[],"paper":null,"badge":{"en":"Event","ar":"فعالية"},"date":{"en":"January 2026","ar":"يناير ٢٠٢٦"},"seoTitle":{"en":"Cairo International Book Fair | Influencer Planet","ar":"معرض القاهرة الدولي للكتاب | كوكب المؤثرين"},"summary":{"en":"Dr. Germien Amer’s books on influence, responsibility and digital culture have been showcased across four consecutive editions of the Cairo International Book Fair in Arabic and English, including book signings and reader dialogues.","ar":"تُعرض إصدارات د. جرمين عامر في معرض القاهرة الدولي للكتاب باللغتين العربية والإنجليزية عبر أربع دورات متتالية، مع حفلات توقيع ولقاءات مفتوحة مع القراء."},"outlineTitle":{"en":"Programme","ar":"البرنامج"},"pointsTitle":{"en":"Highlights","ar":"أبرز النقاط"},"images":[{"src":"/assets/founder/germien-amer-book-signing.webp","alt":{"en":"Dr. Germien Amer signing her book","ar":"د. جرمين عامر توقع كتابها"},"width":1268,"height":1241,"focus":""}]}'::jsonb);
INSERT INTO "hub_programs" ("kind", "slug", "titleEn", "titleAr", "position", "content") VALUES ('events', 'leaders-platform-awards', 'Leaders Platform Awards & Media Ethics Panels', 'منصة القادة وندوات أخلاقيات الإعلام الرقمي', 2, '{"facts":[{"label":{"en":"Date","ar":"التاريخ"},"value":{"en":"February 2025","ar":"فبراير ٢٠٢٥"}}],"overview":[],"outline":[],"points":[{"en":"Corporate communication transformation","ar":"التحول في الاتصال المؤسسي"},{"en":"Green media","ar":"الإعلام الأخضر"},{"en":"AI literacy","ar":"الذكاء الاصطناعي"},{"en":"Egypt’s first age-segmented code of conduct for influencers","ar":"أول ميثاق مهني وأخلاقي للمؤثرين"}],"coverage":[],"paper":null,"badge":{"en":"Event","ar":"فعالية"},"date":{"en":"February 2025","ar":"فبراير ٢٠٢٥"},"seoTitle":{"en":"Leaders Platform Awards & Media Ethics Panels | Influencer Planet","ar":"منصة القادة وندوات أخلاقيات الإعلام الرقمي | كوكب المؤثرين"},"summary":{"en":"Keynote appearances and panels addressing corporate communication transformation, green media, AI literacy, and Egypt’s first age-segmented code of conduct for influencers.","ar":"مشاركات رئيسية وندوات حول التحول في الاتصال المؤسسي والإعلام الأخضر والذكاء الاصطناعي وأول ميثاق مهني وأخلاقي للمؤثرين."},"outlineTitle":{"en":"Programme","ar":"البرنامج"},"pointsTitle":{"en":"Topics discussed","ar":"موضوعات النقاش"},"images":[{"src":"/assets/founder/germien-amer-leaders-award.webp","alt":{"en":"Dr. Germien Amer receiving an award at the Leaders Platform","ar":"د. جرمين عامر تتسلم جائزة في منصة القادة"},"width":1280,"height":700,"focus":""}]}'::jsonb);

-- Headings of the new card sections.
UPDATE "hubs" SET "content" = jsonb_set("content", '{texts,cardsTitle}', '{"en":"Community Events & Initiatives","ar":"فعاليات ومبادرات المجتمع"}'::jsonb) WHERE "slug" = 'community-hub';
UPDATE "hubs" SET "content" = jsonb_set("content", '{texts,reportsTitle}', '{"en":"Reports","ar":"التقارير"}'::jsonb) WHERE "slug" = 'knowledge-hub';
