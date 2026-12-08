# Foodback

## Problem Statement
W&M Dining offers students the ability to text 'WMDINING' to 78779 if they have any questions, concerns, or feedback on anything dining-related, However, students don't really have a place to share comments about the general quality of the food they eat. W&M Dining takes foreign object reports and accomodating for allergies seriously, but can you imagine a student submitting a comment on how "soggy" the fries are and expecting a genuine response back? In other words, W&M Dining concerns itself mainly with the logistical/operations side of the dining experience more than fielding feedback from students about what they actually eat. This is not necessarily a "flaw" per se as much as it is a function of the dining department, but there is largely a gap in how students and the dining department interface.

## Solution
Foodback seeks to be a casual, low-stakes, upvote/downvote oriented app that students can provide recommendations on what is actually good food and what should be avoided that day. The dining experience at W&M seems to be something that students bond over not because it is world-class, but because it is questionable. With Westwoods set to open in Spring 2027, and especially because students are expecting an improvement in quality, Foodback can be the middleman that connects students on the dining experience.

## What Foodback Automates
Foodback automates data collection in an area that W&M Dining currently, to our awareness, does not collect data on. This automation can be used to provide feedback to the dining service department on what items students enjoy or dislike, and in turn improve menus going forward. We believe that since Foodback is an app developed by students, they will feel more comfortable expressing their feedback.

## Proposed Features
- Menu tab: Contains today's menu with user interactions and comments tagged underneath. Organized by breakfast, lunch and dinner.
- Dashboard: Contains most popular items and least popular items for that day/week
- Meal planning: Workflow that recommends items based on your proposed intake that week
- ...

## Daily dining hall menu import

The import is scheduled once a day at 4:15 p.m. Eastern for the next campus date. It covers breakfast, brunch, lunch, dinner, and all-day menus for Commons and breakfast, lunch, and dinner for Marketplace. If one meal fails, the other meals are still attempted. [Import workflow](.github/workflows/daily-commons-menu.yml)

GitHub can delay scheduled jobs. A job that starts after midnight and before the next scheduled time imports the current campus date. If GitHub drops a run, use the manual retry below. [GitHub scheduling behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

To enable the schedule, add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as repository secrets under **Settings → Secrets and variables → Actions** and put the workflow on the default branch. To retry a date, open **Actions → Import dining hall menus → Run workflow**, enter the service date, and select a hall or both halls. The loader uses the existing offering IDs when rerun.

For a local check, run `uv run --locked python import_day.py --date 2026-12-03 --location market-place --dry-run` from `python/`. This fetches and validates the meals without uploading them. Use `--location all` to check both halls. Omitting the flag preserves the Commons-only CLI behavior.

Verified users can browse published menus in advance. Votes open at the hall's regular service start in Williamsburg and remain open after the meal. Commons breakfast opens at 7 a.m., lunch at 10 a.m., and dinner at 3:30 p.m. Commons brunch and all-day stay locked. Marketplace weekday breakfast opens at 7 a.m. and lunch at 10:30 a.m. Its two published weekend morning menus open at 10 a.m. Marketplace dinner opens daily at 4 p.m. [Commons hours](https://williamandmary.mydininghub.com/en/location/commons-dining-hall) · [Marketplace hours](https://williamandmary.mydininghub.com/en/location/market-place)

Each dish shows its net score, vote count, and the signed-in student's current vote. Once service starts, a verified student can upvote or downvote it. Changing direction replaces the previous vote; clicking the selected direction again removes it. The database checks eligibility when setting or changing votes and allows verified students to withdraw their own votes. It shares only aggregates and the student's own vote. Popular for this meal and Most liked include only positive scores; Least liked includes only negative scores. Zero-score items appear in neither ranking.

## Concerns
- Content moderation is important here, we should be cautious about users commenting anything about food items. Prioritize reactions will be limited to upvotes, downvotes, and tags (thumbs up emoji, thumbs down emoji, fire emoji, vomit emoji, etc.); comments still available.
- Authentication and authorization limited to W&M students only: one student, one vote.
