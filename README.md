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

## Daily Commons menu import

The [GitHub Actions workflow](.github/workflows/daily-commons-menu.yml) runs at 6:15 p.m. Eastern each day. It fetches breakfast, brunch, lunch, dinner, and all-day offerings for the next campus date and loads published meals into Supabase. If one meal fails, the batch attempts the remaining meals and reports which ones need a retry.

To enable the schedule, add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as repository secrets under **Settings → Secrets and variables → Actions** and put the workflow on the default branch. To retry a date, open **Actions → Import Commons menu → Run workflow** and enter the service date. The loader uses the existing offering IDs when rerun.

For a local check, run `uv run --locked python import_day.py --date 2026-11-10 --dry-run` from `python/`. This fetches and validates the meals without uploading them.

Verified users can browse published menus in advance. Each offering has a computed `can_vote` flag. For its service date in Williamsburg, breakfast unlocks at 7 a.m., lunch at 10 a.m., and dinner at 3:30 p.m. Votes remain eligible after the meal. Brunch is listed for weekends only, and both brunch and all-day stay locked because Commons publishes no start time for them. These rules use the regular [Commons hours](https://williamandmary.mydininghub.com/en/location/commons-dining-hall).

Each dish shows its net score, vote count, and the signed-in student's current vote. Once service starts, a verified student can upvote or downvote it. Changing direction replaces the previous vote; clicking the selected direction again removes it. The database checks eligibility when setting or changing votes and allows verified students to withdraw their own votes. It shares only aggregates and the student's own vote. Popular Today and Most liked include only positive scores; Least liked includes only negative scores. Zero-score items appear in neither ranking.

## Concerns
- Content moderation is important here, we should be cautious about users commenting anything about food items. Prioritize reactions will be limited to upvotes, downvotes, and tags (thumbs up emoji, thumbs down emoji, fire emoji, vomit emoji, etc.); comments still available.
- Authentication and authorization limited to W&M students only: one student, one vote.
