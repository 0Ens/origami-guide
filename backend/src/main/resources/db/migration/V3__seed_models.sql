-- First content: three models that only need simple valley and mountain folds.
-- Fold geometry uses the unit-square coordinates of the client-side fold engine;
-- frontend/src/fold-engine/seed.test.ts replays every sequence in this file.

INSERT INTO origami_models (slug, difficulty, sort_order, paper_size_cm, paper_type, front_color, back_color)
VALUES ('dog-face',       'BEGINNER', 1, 15.0, 'KAMI',    '#c68642', '#fdf6ec'),
       ('cup',            'BEGINNER', 2, 18.0, 'KAMI',    '#2a9d8f', '#fdf6ec'),
       ('paper-airplane', 'BEGINNER', 3, 21.0, 'PRINTER', '#457b9d', '#f1faee');

INSERT INTO origami_model_translations (model_id, locale, title, summary, paper_note)
SELECT m.id, t.locale, t.title, t.summary, t.paper_note
FROM (VALUES
    ('dog-face', 'en', 'Dog Face',
     'A friendly puppy face with floppy ears. A perfect first model.',
     'Thin 15 × 15 cm kami with one coloured side shows the face best.'),
    ('dog-face', 'tr', 'Köpek Yüzü',
     'Sarkık kulaklı sevimli bir yavru köpek yüzü. İlk model için birebir.',
     'Bir yüzü renkli, ince 15 × 15 cm kami kağıdı yüzü en iyi gösterir.'),
    ('cup', 'en', 'Paper Cup',
     'A cup folded from one square, with a pocket you can really open.',
     'An 18 × 18 cm sheet gives a cup you can hold. Waxed paper keeps water longer.'),
    ('cup', 'tr', 'Kağıt Bardak',
     'Tek kare kağıttan, ağzı gerçekten açılan bir bardak.',
     '18 × 18 cm kağıttan elde tutulabilir bir bardak çıkar. Yağlı kağıt suyu daha uzun tutar.'),
    ('paper-airplane', 'en', 'Paper Airplane',
     'The classic dart: narrow, fast and easy to fold.',
     'Square printer paper (21 × 21 cm, cut from A4) is stiff enough to fly.'),
    ('paper-airplane', 'tr', 'Kağıt Uçak',
     'Klasik ok uçak: dar, hızlı ve katlaması kolay.',
     'Kare yazıcı kağıdı (A4''ten kesilmiş 21 × 21 cm) uçacak kadar serttir.')
) AS t (slug, locale, title, summary, paper_note)
JOIN origami_models m ON m.slug = t.slug;

-- model: dog-face
WITH data (step_number, fold, en, tr) AS (VALUES
    (1, '{"kind":"rotate","angle":45}',
     'Place the paper coloured side up and turn it so a corner points at you.',
     'Kağıdı renkli yüzü üste gelecek şekilde koy ve bir köşesi sana bakacak şekilde çevir.'),
    (2, '{"kind":"fold","line":[[0,0.5],[1,0.5]],"direction":"mountain","moving":[0.5,1.1]}',
     'Fold the top corner behind to the bottom corner to make a triangle.',
     'Üst köşeyi arkadan alt köşeye doğru katlayıp bir üçgen yap.'),
    (3, '{"kind":"fold","line":[[0.18,0.5],[-0.037,0.33]],"direction":"valley","moving":[-0.18,0.49]}',
     'Fold the left corner down at a slant to make the first ear.',
     'Sol köşeyi eğik şekilde aşağı katlayarak ilk kulağı yap.'),
    (4, '{"kind":"fold","line":[[0.82,0.5],[1.037,0.33]],"direction":"valley","moving":[1.18,0.49]}',
     'Do the same with the right corner for the second ear.',
     'İkinci kulak için aynısını sağ köşeye yap.'),
    (5, '{"kind":"fold","line":[[0,-0.06],[1,-0.06]],"direction":"mountain","moving":[0.5,-0.18]}',
     'Fold the bottom tip behind to shape the chin. Then draw eyes and a nose!',
     'Çeneyi oluşturmak için alt ucu arkaya katla. Sonra gözlerini ve burnunu çiz!')
), inserted AS (
    INSERT INTO fold_steps (model_id, step_number, fold)
    SELECT m.id, data.step_number, data.fold::jsonb
    FROM data CROSS JOIN origami_models m
    WHERE m.slug = 'dog-face'
    RETURNING id, step_number
)
INSERT INTO fold_step_translations (step_id, locale, instruction)
SELECT inserted.id, t.locale, t.instruction
FROM inserted
JOIN data USING (step_number)
CROSS JOIN LATERAL (VALUES ('en', data.en), ('tr', data.tr)) AS t (locale, instruction);

-- model: cup
WITH data (step_number, fold, en, tr) AS (VALUES
    (1, '{"kind":"rotate","angle":45}',
     'Place the paper coloured side up and turn it so a corner points at you.',
     'Kağıdı renkli yüzü üste gelecek şekilde koy ve bir köşesi sana bakacak şekilde çevir.'),
    (2, '{"kind":"fold","line":[[0,0.5],[1,0.5]],"direction":"mountain","moving":[0.5,-0.1]}',
     'Fold the bottom corner behind to the top corner to make a triangle.',
     'Alt köşeyi arkadan üst köşeye doğru katlayıp bir üçgen yap.'),
    (3, '{"kind":"fold","line":[[0.6213203436,0.5],[0.7928932188,0.9142135624]],"direction":"valley","moving":[1.15,0.52]}',
     'Fold the right corner across to the left edge, keeping its upper edge level.',
     'Sağ köşeyi, üst kenarı yatay kalacak şekilde sol kenara katla.'),
    (4, '{"kind":"fold","line":[[0.3786796564,0.5],[0.2071067812,0.9142135624]],"direction":"valley","moving":[-0.15,0.52]}',
     'Fold the left corner across to the right edge in the same way.',
     'Sol köşeyi de aynı şekilde sağ kenara katla.'),
    (5, '{"kind":"fold","line":[[0,0.9142135624],[1,0.9142135624]],"direction":"valley","moving":[0.5,1.15],"layers":"top"}',
     'Fold only the front flap at the top down over the folded corners.',
     'Üstteki yalnızca ön kanadı, katladığın köşelerin üzerine indir.'),
    (6, '{"kind":"fold","line":[[0,0.9142135624],[1,0.9142135624]],"direction":"mountain","moving":[0.5,1.15]}',
     'Fold the other flap down behind.',
     'Diğer kanadı arkaya doğru indir.'),
    (7, '{"kind":"shape","opens":[],"pocket":{"between":2,"closed":[3,4],"depth":0.12},"turn":{"about":2,"angle":90}}',
     'Gently push the front and back apart to open the mouth, then stand the cup up. It is ready!',
     'Ön ve arka yüzü hafifçe birbirinden ayırarak ağzını aç, sonra bardağı dik tut. Bardağın hazır!')
), inserted AS (
    INSERT INTO fold_steps (model_id, step_number, fold)
    SELECT m.id, data.step_number, data.fold::jsonb
    FROM data CROSS JOIN origami_models m
    WHERE m.slug = 'cup'
    RETURNING id, step_number
)
INSERT INTO fold_step_translations (step_id, locale, instruction)
SELECT inserted.id, t.locale, t.instruction
FROM inserted
JOIN data USING (step_number)
CROSS JOIN LATERAL (VALUES ('en', data.en), ('tr', data.tr)) AS t (locale, instruction);

-- model: paper-airplane
WITH data (step_number, fold, en, tr) AS (VALUES
    (1, '{"kind":"crease","line":[[0.5,0],[0.5,1]],"direction":"valley","moving":[0.9,0.5]}',
     'Fold the paper in half lengthwise, then open it again.',
     'Kağıdı boydan ikiye katla, sonra geri aç.'),
    (2, '{"kind":"fold","line":[[0.5,1],[0,0.5]],"direction":"valley","moving":[0.05,0.95]}',
     'Fold the top left corner to the centre crease.',
     'Sol üst köşeyi orta ize doğru katla.'),
    (3, '{"kind":"fold","line":[[0.5,1],[1,0.5]],"direction":"valley","moving":[0.95,0.95]}',
     'Fold the top right corner to the centre crease.',
     'Sağ üst köşeyi orta ize doğru katla.'),
    (4, '{"kind":"fold","line":[[0.5,1],[0.0857864376,0]],"direction":"valley","moving":[0.03,0.3]}',
     'Fold the left slanted edge to the centre crease.',
     'Sol eğik kenarı orta ize doğru katla.'),
    (5, '{"kind":"fold","line":[[0.5,1],[0.9142135624,0]],"direction":"valley","moving":[0.97,0.3]}',
     'Fold the right slanted edge to the centre crease.',
     'Sağ eğik kenarı orta ize doğru katla.'),
    (6, '{"kind":"fold","line":[[0.5,0],[0.5,1]],"direction":"mountain","moving":[0.6,0.3]}',
     'Fold the right half behind along the centre crease.',
     'Sağ yarıyı orta izden arkaya doğru katla.'),
    (7, '{"kind":"fold","line":[[0.5,1],[0.38,0]],"direction":"valley","moving":[0.32,0.2],"layers":"top"}',
     'Fold the front wing over, along a line close to the middle fold.',
     'Ön kanadı, orta kata yakın bir çizgiden katla.'),
    (8, '{"kind":"flip"}',
     'Turn the plane over.',
     'Uçağı ters çevir.'),
    (9, '{"kind":"fold","line":[[0.2516469336,1],[0.3716469336,0]],"direction":"valley","moving":[0.4316469336,0.2],"layers":"top"}',
     'Fold the second wing to match.',
     'İkinci kanadı da aynı şekilde katla.'),
    (10, '{"kind":"shape","opens":[{"step":9,"angle":90},{"step":7,"angle":90}],"turn":{"about":9,"angle":90}}',
     'Spread the wings level and let it fly!',
     'Kanatları yatay olacak şekilde aç ve uçur!')
), inserted AS (
    INSERT INTO fold_steps (model_id, step_number, fold)
    SELECT m.id, data.step_number, data.fold::jsonb
    FROM data CROSS JOIN origami_models m
    WHERE m.slug = 'paper-airplane'
    RETURNING id, step_number
)
INSERT INTO fold_step_translations (step_id, locale, instruction)
SELECT inserted.id, t.locale, t.instruction
FROM inserted
JOIN data USING (step_number)
CROSS JOIN LATERAL (VALUES ('en', data.en), ('tr', data.tr)) AS t (locale, instruction);
