-- DEMO questions using only labels visible in the chart. needs_review = true. Edit/replace via Question Builder.
insert into public.questions (category_id, code, type, label_bn, label_en, sort_order)
select c.id, v.code, 'text', v.bn, v.en, v.ord from (values
 ('general_condition','thirst','পিপাসা','Thirst',10),
 ('general_condition','appetite','ক্ষুধা','Appetite',20),
 ('general_condition','sleep','ঘুম','Sleep',30),
 ('general_condition','perspiration','ঘাম','Perspiration',40)
) as v(cat,code,bn,en,ord) join public.question_categories c on c.code = v.cat
on conflict (code) do nothing;
insert into public.questionnaires (name, version, is_published) values ('Demo case taking', 1, true) on conflict do nothing;
