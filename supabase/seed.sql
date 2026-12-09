-- Run once after schema.sql to load the current menu supplied with the project.
-- Prices are transcribed from the supplied menu reference and should be confirmed by ZA3TR.
-- All seeded photos are temporary stock photos and are flagged as placeholders.

insert into public.menu_categories (id, label, sort_order, is_pending) values
('all', 'كل الأصناف', 0, false),
('fried', 'فرايد تشيكن', 1, false),
('strips', 'استربس', 2, false),
('grill', 'الشواية والشيش', 3, false),
('rice', 'ريزو وتويستر', 4, false),
('family', 'وجبات عائلية', 5, false),
('kids', 'وجبات الأطفال', 6, false),
('shawarma', 'شاورما سوري', 7, true),
('burger', 'برجر', 8, true),
('extras', 'إضافات وصوصات', 9, true)
on conflict (id) do nothing;

insert into public.menu_items (id, name, description, ingredients, price, category_id, image_url, image_alt, is_placeholder_image, is_available, is_published, sort_order) values
('snack-box', 'سناك بوكس', '٢ قطعة بروست مع البطاطس والخبز والصوصات المذكورة في المنيو.', '', 110, 'fried', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لقطع دجاج مقرمشة — ليست صورة طبق زعتر الأصلي', true, true, true, 0),
('dinner-box', 'دينر بوكس', '٣ قطع بروست مع البطاطس والخبز والصوصات المذكورة في المنيو.', '', 140, 'fried', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لدجاج بروست — ليست صورة طبق زعتر الأصلي', true, true, true, 1),
('super-snack', 'سوبر سناك', '٤ قطع بروست مع البطاطس والخبز والصوصات المذكورة في المنيو.', '', 200, 'fried', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لقطع بروست — ليست صورة طبق زعتر الأصلي', true, true, true, 2),
('super-dinner', 'سوبر دينر', '٥ قطع بروست مع البطاطس والخبز والصوصات المذكورة في المنيو.', '', 240, 'fried', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة دجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 3),
('strips-2', '٢ قطعة استربس', 'استربس مع البطاطس والتومية والكاتشب.', '', 75, 'strips', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية للاستربس — ليست صورة طبق زعتر الأصلي', true, true, true, 4),
('strips-3', '٣ قطع استربس', 'استربس مع البطاطس والتومية والكاتشب.', '', 105, 'strips', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية للاستربس — ليست صورة طبق زعتر الأصلي', true, true, true, 5),
('strips-5', '٥ قطع استربس', 'استربس مع البطاطس والتومية والكاتشب.', '', 160, 'strips', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لقطع الدجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 6),
('strips-7', '٧ قطع استربس', 'استربس مع البطاطس والكاتشب والتومية والكول سلو.', '', 220, 'strips', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية للاستربس — ليست صورة طبق زعتر الأصلي', true, true, true, 7),
('quarter-thigh', 'ربع ورك شواية', 'من ركن الشواية — يقدم مع الإضافات الموضحة في المنيو.', '', 100, 'grill', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لفراخ مشوية — ليست صورة طبق زعتر الأصلي', true, true, true, 8),
('quarter-breast', 'ربع صدر شواية', 'من ركن الشواية — يقدم مع الإضافات الموضحة في المنيو.', '', 115, 'grill', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لفراخ مشوية — ليست صورة طبق زعتر الأصلي', true, true, true, 9),
('double-thigh', 'دوبل ورك شواية', 'من ركن الشواية — يقدم مع الإضافات الموضحة في المنيو.', '', 165, 'grill', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة فراخ مشوية — ليست صورة طبق زعتر الأصلي', true, true, true, 10),
('half-grill', 'نصف فرخة شواية', 'من ركن الشواية — تقدم مع الإضافات الموضحة في المنيو.', '', 185, 'grill', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لنصف فرخة مشوية — ليست صورة طبق زعتر الأصلي', true, true, true, 11),
('whole-grill', 'فرخة شواية', 'من ركن الشواية — تقدم مع الإضافات الموضحة في المنيو.', '', 360, 'grill', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لفراخ مشوية — ليست صورة طبق زعتر الأصلي', true, true, true, 12),
('shish-quarter', 'ربع فراخ شيش', 'من ركن شيش الفراخ.', '', 105, 'grill', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لقطع دجاج متبلة — ليست صورة طبق زعتر الأصلي', true, true, true, 13),
('shish-half', 'نصف فراخ شيش', 'من ركن شيش الفراخ.', '', 185, 'grill', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لدجاج متبل ومشوي — ليست صورة طبق زعتر الأصلي', true, true, true, 14),
('shish-whole', 'فرخة شيش', 'من ركن شيش الفراخ.', '', 360, 'grill', 'https://images.unsplash.com/photo-1781332148236-223ee9c7bff1?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة دجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 15),
('rizzo-classic', 'ريزو عادي', 'أرز مبهر مع قطع استربس وصوص الباربكيو.', '', 75, 'rice', 'https://images.unsplash.com/photo-1775039983749-aa6003c8ecf9?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لطبق أرز بالدجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 16),
('rizzo-fire', 'ريزو فاير', 'أرز مبهر مع قطع استربس وصوص التشيلي الحار.', '', 75, 'rice', 'https://images.unsplash.com/photo-1775039983749-aa6003c8ecf9?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لطبق أرز بالدجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 17),
('rizzo-zaatar', 'ريزو زعتر', 'أرز مبهر مع قطع استربس وصوص زعتر وصوص الشيدر.', '', 75, 'rice', 'https://images.unsplash.com/photo-1775039983749-aa6003c8ecf9?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لطبق أرز بالدجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 18),
('twister', 'تشيكن تويستر', 'عيش التورتيلا مع قطع الاستربس والخس والمايونيز وصوص الشيدر وصوص زعتر.', '', 85, 'rice', 'https://images.unsplash.com/photo-1760888548893-bc2f7e09e972?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لراب دجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 19),
('twister-fire', 'تشيكن تويستر فاير', 'عيش التورتيلا مع قطع الاستربس الحار والخس والمايونيز وصوص الشيدر وصوص زعتر.', '', 85, 'rice', 'https://images.unsplash.com/photo-1760888548893-bc2f7e09e972?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لراب دجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 20),
('family-7', 'وجبة ٧ قطع', 'وجبة عائلية — ٧ قطع بروست.', '', 310, 'family', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة دجاج عائلية — ليست صورة طبق زعتر الأصلي', true, true, true, 21),
('family-9', 'فاميلي ميل', 'وجبة عائلية — ٩ قطع بروست.', '', 370, 'family', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة دجاج عائلية — ليست صورة طبق زعتر الأصلي', true, true, true, 22),
('family-12', 'جمعة الأخوات', 'وجبة عائلية — ١٢ قطعة بروست.', '', 510, 'family', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة بروست — ليست صورة طبق زعتر الأصلي', true, true, true, 23),
('family-15', 'عزومة الحبايب', 'وجبة عائلية — ١٥ قطعة بروست.', '', 620, 'family', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة عائلية — ليست صورة طبق زعتر الأصلي', true, true, true, 24),
('family-20', 'لمة زعتر', 'أكبر لمة — ٢٠ قطعة بروست.', '', 800, 'family', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لتشكيلة دجاج — ليست صورة طبق زعتر الأصلي', true, true, true, 25),
('kids-nono', 'النونو', 'وجبة أطفال — ١ قطعة دجاج مع البطاطس والإضافات الموضحة في المنيو.', '', 60, 'kids', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة دجاج أطفال — ليست صورة طبق زعتر الأصلي', true, true, true, 26),
('kids-superman', 'سوبر مان', 'وجبة أطفال — ٢ قطعة دجاج مع البطاطس والإضافات الموضحة في المنيو.', '', 80, 'kids', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة أطفال — ليست صورة طبق زعتر الأصلي', true, true, true, 27),
('kids-hero', 'هيرو بوكس', 'وجبة أطفال — ٣ قطع دجاج مع البطاطس والإضافات الموضحة في المنيو.', '', 95, 'kids', 'https://images.unsplash.com/photo-1762631884776-e1a2e5cd6d8d?auto=format&fit=crop&w=1200&q=82', 'صورة توضيحية لوجبة أطفال — ليست صورة طبق زعتر الأصلي', true, true, true, 28)
on conflict (id) do nothing;
