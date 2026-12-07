begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(35);

-- Compare the score and its exact source evidence in the same assertion.
select is(
  to_jsonb(result),
  jsonb_build_object('usefulness', expected_score, 'evidence', expected_evidence),
  description
)
from (values
  ('Pizza', 'Pizza was really great today, not sure what changed in their recipe but very delicious!',
    1, null, 'Nonspecific praise and an inferred change stay on the dish page'),
  ('Pita Chips', 'Pita chips were incredibly dry; I ate at 10pm so take it with a grain of salt',
    2, 'were incredibly dry', 'A reported texture qualifies with the exact supporting phrase'),
  ('Grilled Tofu', 'The tofu was extremely dry. Tasted awful.',
    2, 'was extremely dry', 'A concrete observation survives an unfamiliar modifier and a broad reaction'),
  ('Soup', 'The broth was honestly alarmingly salty.',
    2, 'was honestly alarmingly salty', 'Stacked modifiers stay intact in the supporting phrase'),
  ('Tofu', 'The tofu wasn’t particularly dry.',
    2, 'wasn’t particularly dry', 'Negation with an unfamiliar modifier remains part of the observation'),
  ('Pizza', 'Unusually crispy on the outside.',
    2, 'Unusually crispy on the outside', 'A texture fragment keeps its modifier and original case'),
  ('Tofu', 'The tofu was exceptionally good.', 1, null,
    'An emphatic general opinion still falls below the dashboard threshold'),
  ('Tofu', 'The tofu was good. My mouth felt extremely dry afterward.', 1, null,
    'A description of the diner cannot make general praise about the dish specific'),
  ('Tofu', 'The tofu was on a dry plate.', 0, null,
    'An intervening prepositional phrase does not attach the plate texture to the food'),
  ('Tofu', 'I hope the tofu isn’t extremely dry again.', 0, null,
    'A hypothetical texture remains ineligible with an unfamiliar modifier'),
  ('Tofu', 'The tofu was supposedly dry.', 0, null,
    'A secondhand description alone does not qualify'),
  ('Tofu', 'The tofu was probably dry, but the rice was unusually tender.',
    2, 'was unusually tender', 'A later direct observation qualifies after an uncertain one'),
  ('Pizza', 'The pizza crust stayed crisp under the sauce.',
    2, 'stayed crisp', 'Specific positive and negative descriptions are equally eligible'),
  ('Soup', '10/10!', 0, null, 'A reaction is scored zero'),
  ('Soup', 'I ate at 10pm.', 0, null, 'Time alone does not qualify'),
  ('Pita Chips', 'Pita chips.', 0, null, 'A dish name alone does not imply a sentiment'),
  ('BBQ Dry Rub', 'Dry rub was on the menu.', 0, null, 'Names including dry are not texture reports'),
  ('Classic Hot Dog', 'It was a hot dog.', 0, null, 'A shorter catalog name is not a temperature report'),
  ('Sweet Potato (GF)', 'It was sweet potato.', 0, null, 'Sweet potato is not a flavor report'),
  ('Sweet Potato (GF)', 'Sweet Potato (GF) was served on the side.', 2, 'was served on the side',
    'Punctuation in the catalog name does not break neutral preparation notes'),
  ('Ramen', 'The broth was barely warm.', 2, 'was barely warm', 'Temperature with an intensity modifier'),
  ('Pizza', 'Was the crust soggy?', 0, null, 'Questions about texture are not observations'),
  ('Pizza', 'I hope it is crispy.', 0, null, 'A hoped-for texture is not an observation'),
  ('Pizza', 'It used to be crispy.', 0, null, 'A recollection without a current observation does not qualify'),
  ('Pizza', 'It used to be crispy, but today it was soggy.', 2, 'was soggy',
    'A concrete current observation can follow a recollection'),
  ('Soup', 'It wasn''t very salty.', 2, 'wasn''t very salty',
    'Negation is retained in the evidence'),
  ('Soup', 'I was cold while eating dinner.', 0, null, 'A report about the diner is not a food temperature'),
  ('Chicken', 'The portion was only two scoops.', 2, 'portion was only two scoops',
    'A neutral observation about portion size qualifies'),
  ('Omelet', 'They were made to order.', 2, 'were made to order', 'A preparation detail qualifies'),
  ('Pita Chips', 'Sold out by 8pm.', 2, 'Sold out', 'A report of availability qualifies'),
  ('Pizza', 'Crispy on the outside, soft in the middle.', 2, 'Crispy on the outside',
    'A specific texture fragment preserves the original case'),
  ('Cheeseburger', 'The meat felt rubbery.', 2, 'felt rubbery', 'Dish components can be the subject'),
  ('Rice', 'It was better than usual.', 1, null, 'A comparison without a concrete quality is an impression'),
  ('Pasta', 'SO GOOD!!!!', 0, null, 'Emphasis alone does not establish detail'),
  ('Soup', 'Nice to see sunlight today.', 0, null, 'No observation means there is no evidence to store')
) as sample(dish, body, expected_score, expected_evidence, description)
cross join lateral foodback_private.rate_comment_note(sample.body, sample.dish) result;

select * from finish();
rollback;
