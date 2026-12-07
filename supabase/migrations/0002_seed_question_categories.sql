-- Category skeleton read from the chart "হোমিওপ্যাথিক রোগীলিপি (Case taking) ও রেপার্টাইজেশনের জন্য লক্ষণ সংগ্রহের চার্ট".
-- All rows are needs_review = true: the PDF text extraction is garbled, so an administrator must verify against the original image.
insert into public.question_categories (code,label_bn,label_en,sort_order) values
 ('patient_identity','রোগীর পরিচিতি','Patient identification',10),
 ('present_complaint','বর্তমান কষ্টের বিবরণ','Present complaint details',20),
 ('general_condition','সার্বদৈহিক অবস্থা','General physical condition',30),
 ('general_symptoms','সাধারণ লক্ষণ','General symptoms',40),
 ('sexual_history','যৌন','Sexual history (explicit consent required)',50),
 ('mental','মন','Mental symptoms',60),
 ('past_history','পূর্বরোগের ইতিহাস','Past disease history',70),
 ('family_history','বংশীয় ইতিহাস','Family history',80),
 ('miasm','মায়াজম','Miasm classification',90)
on conflict (code) do nothing;
