begin;

-- Finish in-flight publications before re-scoring their comments with the new rule.
lock table foodback_private.offering_comments in share row exclusive mode;

create or replace function foodback_private.rate_comment_note(
  body text, dish_name text, out usefulness smallint, out evidence text
) returns record language plpgsql immutable set search_path = ''
as $$
declare
  menu_name_pattern text;
  masked text := coalesce(body, '');
  sentence text;
  clause text;
  hit text[];
  -- Only words describing the food (or the catalog title itself) can be subjects.
  subject constant text := '(?:#dish#|\m(?:it|they|these|those|food|dish|meal|crust|chips?|pita|fries|pizza|pasta|noodles?|rice|chicken|meat|fish|tofu|veggies|vegetables?|soup|broth|sandwich|bread|sauce|dressing|cheese|eggs?|potatoes|fruit|salad|beans|portions?|servings?|scoops?|pieces?)\M)';
  -- Some -ly words signal hearsay, uncertainty or a different occasion.
  -- Exclude them only inside the matched description so other observations still count.
  indirect_adverb constant text := '(?:allegedly|apparently|formerly|historically|hopefully|likely|normally|possibly|potentially|presumably|previously|probably|reportedly|supposedly|theoretically|typically|unlikely|usually)\M';
  modifier constant text := '(?:(?!' || indirect_adverb || ')'
    || '(?:[[:alpha:]]+ly|not|never|no longer|too|so|very|quite|a bit|a little|pretty|still|much|as|even|super|kind of|sort of)[[:space:]]+)*';
  -- Predicate words apply to both favorable and unfavorable observations.
  quality constant text := '(?:crispy|crisp|crunchy|soggy|dry|moist|juicy|tender|tough|chewy|rubbery|mushy|stale|soft|hard|greasy|oily|creamy|watery|thick|thin|salty|sweet|sour|bitter|bland|spicy|tangy|smoky|seasoned|hot|cold|warm|lukewarm|undercooked|overcooked|burnt|burned|charred|large|small|tiny|generous|huge)\M';
  predicate constant text := '(?:was|were|is|are|wasn''t|weren''t|isn''t|aren''t|wasn’t|weren’t|isn’t|aren’t|felt|tasted|stayed|arrived|came out|seemed)';
  preparation constant text := '(?:(?:was|were|is|are)[[:space:]]+(?:(?:made|grilled|cooked)[[:space:]]+to[[:space:]]+order|served[[:space:]]+(?:separately|on[[:space:]]+the[[:space:]]+side))|came[[:space:]]+on[[:space:]]+the[[:space:]]+side)\M';
  availability constant text := '(?:(?:was|were|is|are|had|already)[[:space:]]+)?(?:sold[[:space:]]+out|ran[[:space:]]+out|restocked)\M';
begin
  -- Build a literal-word title pattern: punctuation in a menu name is never regex syntax.
  select string_agg(part, '[^[:alnum:]]+' order by n) into menu_name_pattern
  from regexp_split_to_table(coalesce(dish_name, ''), '[^[:alnum:]]+') with ordinality as t(part, n)
  where part <> '';
  if menu_name_pattern is not null then
    masked := regexp_replace(masked, '\m' || menu_name_pattern || '\M[])}]*', '#dish#', 'gi');
  end if;
  -- Also cover common shorter forms of longer catalog titles, such as "BBQ Dry Rub".
  masked := regexp_replace(masked, '\m(?:dry[ -]+rub|hot[ -]+dogs?|sweet[ -]+potato(?:es)?)\M', '#dish#', 'gi');

  -- A broad opinion tied to a dish, time or comparison is an impression (1).
  -- A reaction alone, a timestamp alone, or an unrecognized description gets 0.
  usefulness := 0;
  evidence := null;
  if (masked ~* '\m(?:good|bad|great|awful|delicious|tasty|amazing|terrible|excellent|better|worse|improved|loved|liked|disliked|hated)\M'
      and masked ~* '(?:#dish#|\m(?:it|they|today|tonight|yesterday|usual|last time|this time|before)\M)') then
    usefulness := 1;
  end if;

  for sentence in select m[1] from regexp_matches(masked, '([^.!?;[:cntrl:]]+[.!?;]*)', 'g') as m loop
    if strpos(sentence, '?') > 0 then continue; end if;
    for clause in select regexp_split_to_table(sentence, '(?:,|\mbut\M|\mhowever\M)', 'i') loop
      -- Wishes, predictions and recollections alone do not describe this serving.
      if clause ~* '\m(?:wish|wished|hope|hoping|if|might|maybe|could|would|should|used to|supposed to|not sure|wonder|wondering)\M' then
        continue;
      end if;
      -- Capture only the unmodified assertion. The masked subject never enters evidence.
      hit := regexp_match(clause, subject || '[[:space:]]+(' || predicate || '[[:space:]]+' || modifier || quality || ')', 'i');
      if hit is null then
        hit := regexp_match(clause, subject || '[[:space:]]+(' || preparation || ')', 'i');
      end if;
      if hit is null then
        hit := regexp_match(clause, '(?:' || subject || '[[:space:]]+|^[[:space:]]*)(' || availability || ')', 'i');
      end if;
      -- Concise fragments still need grounding in a food part, serving amount or texture location.
      if hit is null then
        hit := regexp_match(clause, '^[[:space:]]*(' || modifier || quality ||
          '[[:space:]]+(?:crust|skin|center|edges?|broth|sauce|portion|serving|on the outside|on the inside|in the middle)\M)', 'i');
      end if;
      if hit is null then
        hit := regexp_match(clause, '\m((?:portion|serving)[[:space:]]+(?:was|is)[[:space:]]+(?:(?:only|about)[[:space:]]+)?(?:[0-9]+(?:/[0-9]+)?|one|two|three|half a)[[:space:]]+(?:scoops?|pieces?|cups?|ounces?|oz|slices?))\M', 'i');
      end if;
      if hit is not null then
        usefulness := 2;
        evidence := hit[1];
        return;
      end if;
    end loop;
  end loop;
end;
$$;

-- Reuse the publication trigger to capture exact evidence. Keep original posting times.
update foodback_private.offering_comments
set review_status = 'published'
where review_status = 'published';

commit;
